//----------------------------------------------------------------------------------------------------------------------
// Tests for the better-auth Instance
//----------------------------------------------------------------------------------------------------------------------

/* eslint-disable @typescript-eslint/no-unused-expressions, camelcase */

import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect } from 'chai';
import Knex from 'knex';
import configUtil from '@strata-js/util-config';

import { type Auth, getEnabledProviders, getSignInOptions, initAuth } from '../../../src/server/src/auth/betterAuth.ts';
import { listSignInMethods, savePassword, startLink, unlink } from '../../../src/server/src/auth/signInMethods.ts';
import type { ServerConfig } from '../../../src/server/src/interfaces/config.ts';
import { type MailMessage, MailResourceAccess } from '../../../src/server/src/resource-access/mail.ts';
import type { HTTPSettings } from '../../../src/server/src/utils/httpSettings.ts';

//----------------------------------------------------------------------------------------------------------------------

const BASE_URL = 'http://localhost:5678';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_KEYS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const DISCORD_TOKEN_URL = 'https://discord.com/api/oauth2/token';
const DISCORD_PROFILE_URL = 'https://discord.com/api/users/@me';
const SHORT_ID_PATTERN = /^[a-zA-Z0-9]{10}$/;

interface GoogleProfile
{
    sub : string;
    email : string;
    name : string;
    picture ?: string;
}

interface DiscordProfile
{
    id : string;
    email : string;
    verified : boolean;
    username : string;
}

interface ProviderSetup
{
    google ?: boolean;
    discord ?: boolean;

    // Email and password accounts, and whether the server can send mail.
    local ?: 'mail' | 'noMail';
}

// Keeps what it's given. Pretends to be a working server or a missing one.
class MockMail extends MailResourceAccess
{
    readonly sent : MailMessage[] = [];
    readonly #enabled : boolean;

    constructor(enabled : boolean)
    {
        super();
        this.#enabled = enabled;
    }

    override get enabled() : boolean { return this.#enabled; }

    override async send(message : MailMessage) : Promise<void> { this.sent.push(message); }
}

interface SignInResult
{
    status : number;
    location : string | null;
    cookie : string;
}

//----------------------------------------------------------------------------------------------------------------------

describe('better-auth Instance', () =>
{
    const realFetch = globalThis.fetch;
    const realAdminEmails = process.env['ADMIN_EMAILS'];

    let directory : string;
    let db : Knex.Knex;
    let auth : Auth;
    let mail : MockMail;
    let googleProfile : GoogleProfile;
    let discordProfile : DiscordProfile;

    // A provider left off gets the placeholders the config loader leaves behind when its environment is unset.
    function buildConfig(filename : string, providers : ProviderSetup) : ServerConfig
    {
        return {
            auth: {
                session: { secret: 'test-secret-that-is-long-enough-for-better-auth' },
                google: providers.google
                    ? { clientID: 'test-client-id', clientSecret: 'test-client-secret' }
                    : { clientID: '$GOOGLE_CLIENT_ID', clientSecret: '$GOOGLE_CLIENT_SECRET' },
                discord: providers.discord
                    ? { clientID: 'test-discord-id', clientSecret: 'test-discord-secret' }
                    : { clientID: '$DISCORD_CLIENT_ID', clientSecret: '$DISCORD_CLIENT_SECRET' },
            },
            http: { port: 5678 },
            database: { client: 'better-sqlite3', connection: { filename }, useNullAsDefault: true },
        };
    }

    // The `user` table as the Knex migrations leave it, plus the role tables the create hook writes to.
    async function createSchema() : Promise<void>
    {
        await db.schema.createTable('user', (table) =>
        {
            table.string('id').primary();
            table.text('email').notNullable()
                .unique();
            table.text('name');
            table.text('avatar');
            table.json('permissions').notNullable()
                .defaultTo('[]');
            table.json('settings').notNullable()
                .defaultTo('{}');
            table.datetime('created').notNullable();
            table.integer('email_verified').notNullable()
                .defaultTo(0);
            table.datetime('updated').notNullable();
        });

        await db.schema.createTable('role', (table) =>
        {
            table.integer('role_id').primary();
            table.string('name').notNullable();
        });

        await db.schema.createTable('user_role', (table) =>
        {
            table.string('user_id').notNullable()
                .references('id')
                .inTable('user')
                .onDelete('CASCADE');
            table.integer('role_id').notNullable()
                .references('role_id')
                .inTable('role');
            table.unique([ 'user_id', 'role_id' ]);
        });

        await db('role').insert([ { role_id: 1, name: 'Admins' }, { role_id: 2, name: 'Global Mods' } ]);
    }

    function encodeSegment(value : object) : string
    {
        return Buffer.from(JSON.stringify(value)).toString('base64url');
    }

    // Google's token endpoint is the only outside call a sign-in makes; the profile rides in its ID token.
    function mockGoogle() : void
    {
        const next = globalThis.fetch;
        globalThis.fetch = async (input, init) =>
        {
            const url = input instanceof Request ? input.url : String(input);
            if(url !== GOOGLE_TOKEN_URL) { return next(input, init); }

            const idToken = [
                encodeSegment({ alg: 'none', typ: 'JWT' }),
                encodeSegment({ ...googleProfile, email_verified: true, iss: 'https://accounts.google.com' }),
                'signature',
            ].join('.');

            return Response.json({
                access_token: 'test-access-token',
                id_token: idToken,
                token_type: 'Bearer',
                expires_in: 3600,
            });
        };
    }

    // Discord hands back a bare access token, and the profile is a second call.
    function mockDiscord() : void
    {
        const next = globalThis.fetch;
        globalThis.fetch = async (input, init) =>
        {
            const url = input instanceof Request ? input.url : String(input);
            if(url === DISCORD_TOKEN_URL)
            {
                return Response.json({ access_token: 'test-access-token', token_type: 'Bearer', expires_in: 3600 });
            }

            // The `@` arrives percent-encoded.
            if(decodeURIComponent(url) === DISCORD_PROFILE_URL)
            {
                return Response.json({ ...discordProfile, discriminator: '0', avatar: null, global_name: null });
            }

            return next(input, init);
        };
    }

    // A cookie sent with no lifetime left is an instruction to delete it, so a browser wouldn't send it back.
    function toCookieHeader(response : Response) : string
    {
        return response.headers.getSetCookie()
            .filter((cookie) => !/;\s*max-age=0(;|$)/i.test(cookie))
            .map((cookie) => cookie.split(';')[0])
            .join('; ');
    }

    // Comes back from the provider with a code, the way the browser does.
    async function returnFrom(provider : string, url : string, cookie : string) : Promise<SignInResult>
    {
        const state = new URL(url).searchParams.get('state');
        const callback = await auth.handler(new Request(
            `${ BASE_URL }/auth/callback/${ provider }?code=test-code&state=${ state }`,
            { headers: { cookie } }
        ));

        return {
            status: callback.status,
            location: callback.headers.get('location'),
            cookie: toCookieHeader(callback),
        };
    }

    async function signIn(provider : string) : Promise<SignInResult>
    {
        const start = await auth.handler(new Request(`${ BASE_URL }/auth/sign-in/social`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'origin': BASE_URL },
            body: JSON.stringify({ provider, callbackURL: '/', errorCallbackURL: '/login' }),
        }));
        const { url } = await start.json() as { url : string };

        return returnFrom(provider, url, toCookieHeader(start));
    }

    async function link(provider : string, sessionCookie : string) : Promise<SignInResult>
    {
        const start = await startLink(new Headers({ cookie: sessionCookie }), provider);
        const { url } = await start.json() as { url : string };

        return returnFrom(provider, url, `${ sessionCookie }; ${ toCookieHeader(start) }`);
    }

    async function signInWithGoogle(profile : GoogleProfile) : Promise<SignInResult>
    {
        googleProfile = profile;
        return signIn('google');
    }

    async function signInWithDiscord(profile : DiscordProfile) : Promise<SignInResult>
    {
        discordProfile = profile;
        return signIn('discord');
    }

    async function getSessionUserID(cookie : string) : Promise<string | undefined>
    {
        const session = await auth.api.getSession({ headers: new Headers({ cookie }) });
        return session?.user.id;
    }

    // Starts auth on the current database, as a restart with different providers switched on would.
    async function startAuth(providers : ProviderSetup, settings : Partial<HTTPSettings> = {}) : Promise<void>
    {
        mail = new MockMail(providers.local === 'mail');
        auth = await initAuth({
            config: buildConfig(join(directory, 'test.db'), providers),
            db,
            httpSettings: { trustProxy: 0, useSecureCookie: 'auto', useSecureHeaders: true, ...settings },
            baseURL: BASE_URL,
            devMode: false,
            mail,
            localAccounts: providers.local !== undefined,
        });
    }

    async function setup(
        settings : Partial<HTTPSettings> = {},
        providers : ProviderSetup = { google: true }
    ) : Promise<void>
    {
        directory = mkdtempSync(join(tmpdir(), 'rpgk-auth-'));
        const filename = join(directory, 'test.db');

        db = Knex({ client: 'better-sqlite3', connection: { filename }, useNullAsDefault: true });
        await createSchema();

        await startAuth(providers, settings);
    }

    afterEach(async () =>
    {
        globalThis.fetch = realFetch;
        if(realAdminEmails === undefined) { delete process.env['ADMIN_EMAILS']; }
        else { process.env['ADMIN_EMAILS'] = realAdminEmails; }

        await db.destroy();
        rmSync(directory, { recursive: true, force: true });
    });

    //------------------------------------------------------------------------------------------------------------------

    describe('schema', () =>
    {
        it('adds its own tables with our column names and leaves the user table alone', async () =>
        {
            await setup();

            const sessionColumns = Object.keys(await db('session').columnInfo());
            const accountColumns = Object.keys(await db('account').columnInfo());
            const userColumns = Object.keys(await db('user').columnInfo());

            expect(sessionColumns).to.include.members([ 'id', 'user_id', 'token', 'expires', 'created', 'updated' ]);
            expect(accountColumns).to.include.members([ 'user_id', 'account_id', 'provider_id', 'created' ]);
            expect(await db.schema.hasTable('verification')).to.be.true;
            expect(userColumns).to.have.members([
                'id', 'email', 'name', 'avatar', 'permissions', 'settings', 'created', 'email_verified', 'updated',
            ]);
        });
    });

    describe('Google sign-in', () =>
    {
        beforeEach(() => { mockGoogle(); });

        it('signs an existing user in under the same id, without changing their name', async () =>
        {
            await setup();
            await db('user').insert({
                id: 'abc123WXYZ',
                email: 'existing@example.com',
                name: 'Chosen Name',
                created: '2021-02-25T21:53:59.000Z',
                updated: '2021-02-25T21:53:59.000Z',
                email_verified: 1,
            });

            const result = await signInWithGoogle({
                sub: 'google-1',
                email: 'Existing@Example.com',
                name: 'Google Name',
            });

            expect(result.status).to.equal(302);
            expect(result.location).to.equal('/');
            expect(await getSessionUserID(result.cookie)).to.equal('abc123WXYZ');

            const users = await db('user').select();
            expect(users).to.have.lengthOf(1);
            expect(users[0].name).to.equal('Chosen Name');

            const accounts = await db('account').select();
            expect(accounts).to.have.lengthOf(1);
            expect(accounts[0]).to.include({ user_id: 'abc123WXYZ', provider_id: 'google', account_id: 'google-1' });
        });

        it('creates a new user with a short id, a lower-case email and the column defaults', async () =>
        {
            await setup();

            const result = await signInWithGoogle({
                sub: 'google-2',
                email: 'New.Person@Example.com',
                name: 'New Person',
                picture: 'https://example.com/avatar.png',
            });

            const user = await db('user').first();
            expect(user.id).to.match(SHORT_ID_PATTERN);
            expect(await getSessionUserID(result.cookie)).to.equal(user.id);
            expect(user).to.include({
                email: 'new.person@example.com',
                name: 'New Person',
                avatar: 'https://example.com/avatar.png',
                email_verified: 1,
                permissions: '[]',
                settings: '{}',
            });
        });

        it('grants the admin role to a new user listed in ADMIN_EMAILS', async () =>
        {
            process.env['ADMIN_EMAILS'] = 'someone@example.com, Boss@Example.com';
            await setup();

            await signInWithGoogle({ sub: 'google-3', email: 'boss@example.com', name: 'The Boss' });
            await signInWithGoogle({ sub: 'google-4', email: 'nobody@example.com', name: 'Nobody' });

            const boss = await db('user').where({ email: 'boss@example.com' })
                .first();
            const roles = await db('user_role').select();
            expect(roles).to.deep.equal([ { user_id: boss.id, role_id: 1 } ]);
        });

        it('is switched off when the client id and secret are not set', async () =>
        {
            await setup({}, {});

            const start = await auth.handler(new Request(`${ BASE_URL }/auth/sign-in/social`, {
                method: 'POST',
                headers: { 'content-type': 'application/json', 'origin': BASE_URL },
                body: JSON.stringify({ provider: 'google', callbackURL: '/' }),
            }));

            expect(start.ok).to.be.false;
        });
    });

    // A client can also hand over an ID token it got from Google itself, skipping the redirect and the callback.
    describe('Google ID token sign-in', () =>
    {
        const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });

        function mockGoogleKeys() : void
        {
            const next = globalThis.fetch;
            globalThis.fetch = async (input, init) =>
            {
                const url = input instanceof Request ? input.url : String(input);
                if(url !== GOOGLE_KEYS_URL) { return next(input, init); }

                const key = { ...publicKey.export({ format: 'jwk' }), kid: 'test-key', alg: 'RS256', use: 'sig' };
                return Response.json({ keys: [ key ] });
            };
        }

        async function signInWithToken(email : string, isVerified : boolean) : Promise<Response>
        {
            const now = Math.floor(Date.now() / 1000);
            const content = [
                encodeSegment({ alg: 'RS256', typ: 'JWT', kid: 'test-key' }),
                encodeSegment({
                    iss: 'https://accounts.google.com',
                    aud: 'test-client-id',
                    sub: `google-${ email }`,
                    iat: now,
                    exp: now + 600,
                    email,
                    email_verified: isVerified,
                    name: 'Token User',
                }),
            ].join('.');
            const token = `${ content }.${ sign('sha256', Buffer.from(content), privateKey).toString('base64url') }`;

            return auth.handler(new Request(`${ BASE_URL }/auth/sign-in/social`, {
                method: 'POST',
                headers: { 'content-type': 'application/json', 'origin': BASE_URL },
                body: JSON.stringify({ provider: 'google', idToken: { token } }),
            }));
        }

        beforeEach(() => { mockGoogleKeys(); });

        it('accepts a verified email', async () =>
        {
            await setup();
            const response = await signInWithToken('token@example.com', true);

            expect(response.status).to.equal(200);
            expect(await db('user').select()).to.have.lengthOf(1);
        });

        it('refuses an unverified email, and gives it no account or role', async () =>
        {
            process.env['ADMIN_EMAILS'] = 'boss@example.com';
            await setup();
            const response = await signInWithToken('boss@example.com', false);

            const counts = {
                status: response.status,
                users: (await db('user').select()).length,
                roles: (await db('user_role').select()).length,
            };
            expect(counts).to.deep.equal({ status: 403, users: 0, roles: 0 });
        });
    });

    describe('enabled providers', () =>
    {
        it('lists only the providers with credentials, in a fixed order', async () =>
        {
            await setup({}, { discord: true });
            expect(getEnabledProviders()).to.deep.equal([ { id: 'discord', name: 'Discord' } ]);
            await db.destroy();
            rmSync(directory, { recursive: true, force: true });

            await setup({}, { google: true, discord: true });
            expect(getEnabledProviders()).to.deep.equal([
                { id: 'google', name: 'Google' },
                { id: 'discord', name: 'Discord' },
            ]);
        });

        it('lists nothing when no credentials are set', async () =>
        {
            await setup({}, {});
            expect(getEnabledProviders()).to.deep.equal([]);
        });
    });

    describe('provider credentials', () =>
    {
        // The shape of a real Discord ID: all digits, and too big for a number to hold exactly.
        const DISCORD_ID = '1234567890123456789';
        const realDiscordID = process.env['DISCORD_CLIENT_ID'];

        afterEach(() =>
        {
            if(realDiscordID === undefined) { delete process.env['DISCORD_CLIENT_ID']; }
            else { process.env['DISCORD_CLIENT_ID'] = realDiscordID; }
        });

        it('reads an all-digit client id from the shipped config unchanged', async () =>
        {
            await setup();
            process.env['DISCORD_CLIENT_ID'] = DISCORD_ID;
            configUtil.load('./config/local.yml', 'auth-test');

            expect(configUtil.get<ServerConfig>('auth-test').auth.discord?.clientID).to.equal(DISCORD_ID);
        });

        it('refuses a client id that was read as a number, and names the setting', async () =>
        {
            await setup();
            const config = buildConfig(join(directory, 'test.db'), { discord: true });
            const clientID = Number(DISCORD_ID) as unknown as string;
            config.auth.discord = { clientID, clientSecret: 'test-discord-secret' };

            let message = '';
            try
            {
                await initAuth({
                    config,
                    db,
                    httpSettings: { trustProxy: 0, useSecureCookie: 'auto', useSecureHeaders: true },
                    baseURL: BASE_URL,
                    devMode: false,
                });
            }
            catch (error) { message = (error as Error).message; }

            expect(message).to.include('auth.discord.clientID');
        });
    });

    describe('Discord sign-in', () =>
    {
        beforeEach(() => { mockDiscord(); });

        it('creates a new user from a verified Discord account', async () =>
        {
            await setup({}, { discord: true });

            const result = await signInWithDiscord({
                id: '80351110224678912',
                email: 'Gamer@Example.com',
                verified: true,
                username: 'gamer',
            });

            expect(result.location).to.equal('/');

            const user = await db('user').first();
            expect(user.id).to.match(SHORT_ID_PATTERN);
            expect(await getSessionUserID(result.cookie)).to.equal(user.id);
            expect(user).to.include({ email: 'gamer@example.com', name: 'gamer', email_verified: 1 });

            const account = await db('account').first();
            expect(account).to.include({ provider_id: 'discord', account_id: '80351110224678912' });
        });

        it('adds Discord to an existing user with the same verified email', async () =>
        {
            await setup({}, { discord: true });
            await db('user').insert({
                id: 'abc123WXYZ',
                email: 'existing@example.com',
                name: 'Chosen Name',
                created: '2021-02-25T21:53:59.000Z',
                updated: '2021-02-25T21:53:59.000Z',
                email_verified: 1,
            });

            const result = await signInWithDiscord({
                id: '80351110224678913',
                email: 'existing@example.com',
                verified: true,
                username: 'someoneelse',
            });

            expect(await getSessionUserID(result.cookie)).to.equal('abc123WXYZ');
            expect(await db('user').select()).to.have.lengthOf(1);
        });

        it('refuses to create a user from an unverified email, and says why', async () =>
        {
            await setup({}, { discord: true });

            const result = await signInWithDiscord({
                id: '80351110224678914',
                email: 'squatter@example.com',
                verified: false,
                username: 'squatter',
            });

            expect(result.location).to.match(/^\/login\?error=email_not_verified/);
            expect(result.cookie).to.not.include('session_token');
            expect(await db('user').select()).to.have.lengthOf(0);
            expect(await db('account').select()).to.have.lengthOf(0);
        });

        it('refuses to add an unverified Discord email to an existing user', async () =>
        {
            await setup({}, { discord: true });
            await db('user').insert({
                id: 'abc123WXYZ',
                email: 'existing@example.com',
                name: 'Chosen Name',
                created: '2021-02-25T21:53:59.000Z',
                updated: '2021-02-25T21:53:59.000Z',
                email_verified: 1,
            });

            const result = await signInWithDiscord({
                id: '80351110224678915',
                email: 'existing@example.com',
                verified: false,
                username: 'impostor',
            });

            expect(result.location).to.match(/^\/login\?error=account_not_linked/);
            expect(result.cookie).to.not.include('session_token');
            expect(await db('account').select()).to.have.lengthOf(0);
        });
    });

    describe('sign-in methods', () =>
    {
        const googleUser = { sub: 'google-9', email: 'player@example.com', name: 'Player' };
        const discordUser = { id: '80351110224678999', email: 'other@example.com', verified: true, username: 'plyr' };

        let cookie : string;

        function getHeaders() : Headers
        {
            return new Headers({ cookie });
        }

        async function getCode(response : Response) : Promise<string>
        {
            return (await response.json() as { code : string }).code;
        }

        beforeEach(async () =>
        {
            mockGoogle();
            mockDiscord();

            await setup({}, { google: true, discord: true });
            ({ cookie } = await signInWithGoogle(googleUser));
            discordProfile = discordUser;
        });

        it('lists linked and available providers', async () =>
        {
            const methods = await listSignInMethods(getHeaders());

            expect(methods.map(({ id }) => id)).to.deep.equal([ 'google', 'discord' ]);
            expect(methods[0].linkedOn).to.be.a('string');
            expect(methods[0].canUnlink).to.be.false;
            expect(methods[1].linkedOn).to.be.undefined;
        });

        it('links a provider whose email is different, and leaves the profile alone', async () =>
        {
            const result = await link('discord', cookie);
            expect(result.location).to.equal('/account');

            const users = await db('user').select();
            expect(users).to.have.lengthOf(1);
            expect(users[0]).to.include({ email: 'player@example.com', name: 'Player' });

            const methods = await listSignInMethods(getHeaders());
            expect(methods.every(({ linkedOn, canUnlink }) => linkedOn && canUnlink)).to.be.true;

            const discord = await signInWithDiscord(discordUser);
            expect(await getSessionUserID(discord.cookie)).to.equal(users[0].id);
        });

        it('refuses a login that belongs to another user', async () =>
        {
            await signInWithDiscord(discordUser);
            const other = await db('user').where({ email: 'other@example.com' })
                .first();

            const result = await link('discord', cookie);

            expect(result.location).to.match(/^\/account\?error=account_already_linked_to_different_user/);
            const account = await db('account').where({ provider_id: 'discord' })
                .first();
            expect(account.user_id).to.equal(other.id);
        });

        it('refuses a login with an unverified email', async () =>
        {
            discordProfile = { ...discordUser, verified: false };
            const result = await link('discord', cookie);

            expect(result.location).to.match(/^\/account\?error=unable_to_link_account/);
            expect(await db('account').where({ provider_id: 'discord' })).to.have.lengthOf(0);
        });

        it('refuses to link a provider twice, or one that is switched off', async () =>
        {
            const twice = await startLink(getHeaders(), 'google');
            expect(twice.status).to.equal(409);
            expect(await getCode(twice)).to.equal('ALREADY_LINKED');

            await startAuth({ google: true });
            const off = await startLink(getHeaders(), 'discord');
            expect(off.status).to.equal(404);
        });

        it('unlinks a provider when another is left', async () =>
        {
            await link('discord', cookie);

            const response = await unlink(getHeaders(), 'google');

            expect(response.status).to.equal(200);
            const accounts = await db('account').select();
            expect(accounts.map(({ provider_id }) => provider_id)).to.deep.equal([ 'discord' ]);
        });

        it('refuses to unlink the only provider', async () =>
        {
            const response = await unlink(getHeaders(), 'google');

            expect(response.status).to.equal(409);
            expect(await getCode(response)).to.equal('LAST_SIGN_IN_METHOD');
            expect(await db('account').select()).to.have.lengthOf(1);
        });

        it('does not count a switched-off provider as another way in', async () =>
        {
            await link('discord', cookie);
            await startAuth({ google: true });

            const methods = await listSignInMethods(getHeaders());
            expect(methods.map(({ id, canUnlink }) => [ id, canUnlink ])).to.deep.equal([
                [ 'google', false ],
                [ 'discord', true ],
            ]);

            const response = await unlink(getHeaders(), 'google');
            expect(await getCode(response)).to.equal('LAST_SIGN_IN_METHOD');
        });

        it('asks for a recent sign-in before unlinking', async () =>
        {
            await link('discord', cookie);
            const twoDaysAgo = new Date(Date.now() - (2 * 24 * 60 * 60 * 1000)).toISOString();
            await db('session').update({ created: twoDaysAgo });

            const response = await unlink(getHeaders(), 'discord');

            expect(response.status).to.equal(403);
            expect(await getCode(response)).to.equal('SESSION_NOT_FRESH');
            expect(await db('account').select()).to.have.lengthOf(2);
        });
    });

    describe('email and password', () =>
    {
        const EMAIL = 'local@example.com';
        const PASSWORD = 'correct-horse-battery';

        beforeEach(() => { mockGoogle(); });

        async function post(path : string, body : object) : Promise<Response>
        {
            return auth.handler(new Request(`${ BASE_URL }/auth${ path }`, {
                method: 'POST',
                headers: { 'content-type': 'application/json', 'origin': BASE_URL },
                body: JSON.stringify(body),
            }));
        }

        async function signUp(email = EMAIL, password = PASSWORD) : Promise<Response>
        {
            return post('/sign-up/email', { email, password, name: 'Local User' });
        }

        async function signInWithPassword(password = PASSWORD) : Promise<Response>
        {
            return post('/sign-in/email', { email: EMAIL, password });
        }

        async function getCode(response : Response) : Promise<string | undefined>
        {
            return (await response.json() as { code ?: string }).code;
        }

        // The link from the newest message.
        function getLink() : URL
        {
            const address = mail.sent.at(-1)?.text.match(/^http\S+$/m)?.[0];
            if(!address) { throw new Error('No message with a link was sent.'); }

            return new URL(address);
        }

        async function openLink() : Promise<string | null>
        {
            const response = await auth.handler(new Request(getLink()));
            return response.headers.get('location');
        }

        async function resetPassword(newPassword : string) : Promise<Response>
        {
            await post('/request-password-reset', { email: EMAIL });
            return post('/reset-password', { newPassword, token: getLink().searchParams.get('token') });
        }

        async function getUser() : Promise<{ id : string, email_verified : number }>
        {
            return db('user').where({ email: EMAIL })
                .first();
        }

        it('is off unless asked for', async () =>
        {
            await setup();

            expect((await signUp()).status).to.equal(400);
            expect(await db('user').select()).to.have.lengthOf(0);
            expect(getSignInOptions().local).to.be.undefined;
        });

        describe('with mail', () =>
        {
            beforeEach(async () =>
            {
                process.env['ADMIN_EMAILS'] = EMAIL;
                await setup({}, { google: true, local: 'mail' });
            });

            it('does not sign anyone in, or grant a role, until the address is verified', async () =>
            {
                const response = await signUp();

                expect(response.status).to.equal(200);
                expect(toCookieHeader(response)).to.equal('');
                expect(await getCode(await signInWithPassword())).to.equal('EMAIL_NOT_VERIFIED');
                expect(await db('user_role').select()).to.have.lengthOf(0);

                // One from signing up, and another from trying to sign in.
                expect(mail.sent.map(({ to }) => to)).to.deep.equal([ EMAIL, EMAIL ]);
            });

            it('signs in and grants the role once it is', async () =>
            {
                await signUp();

                expect(await openLink()).to.equal('/login?verified=true');

                const response = await signInWithPassword();
                const user = await getUser();
                expect(await getSessionUserID(toCookieHeader(response))).to.equal(user.id);
                expect(await db('user_role').select()).to.deep.equal([ { user_id: user.id, role_id: 1 } ]);
            });

            it('always returns from the link to the login page', async () =>
            {
                await post('/sign-up/email', {
                    email: EMAIL,
                    password: PASSWORD,
                    name: 'Local User',
                    callbackURL: '/somewhere-else',
                });

                expect(getLink().searchParams.get('callbackURL')).to.equal('/login?verified=true');
            });

            it('answers a taken address like a free one, and tells its owner', async () =>
            {
                await signUp();
                const response = await signUp(EMAIL, 'another-password');

                expect(response.status).to.equal(200);
                expect(await db('user').select()).to.have.lengthOf(1);
                expect(mail.sent.at(-1)?.subject).to.match(/already have/);
            });

            it('keeps what the requester typed out of the message', async () =>
            {
                await post('/sign-up/email', { email: EMAIL, password: PASSWORD, name: 'Buy at evil.example' });

                expect(JSON.stringify(mail.sent)).to.not.include('evil.example');
            });

            it('lets the owner of an address take back an account someone else made with it', async () =>
            {
                await signUp();
                const profile = { sub: 'google-local', email: EMAIL, name: 'Real Owner' };
                const blocked = await signInWithGoogle(profile);
                expect(blocked.location).to.match(/^\/login\?error=account_not_linked/);

                expect((await resetPassword('owners-own-password')).status).to.equal(200);

                expect((await signInWithPassword()).status).to.equal(401);
                expect((await signInWithPassword('owners-own-password')).status).to.equal(200);
                const user = await getUser();
                expect(await getSessionUserID((await signInWithGoogle(profile)).cookie)).to.equal(user.id);
                expect(await db('user_role').select()).to.have.lengthOf(1);
            });

            it('signs every session out when the password is reset, and takes a link only once', async () =>
            {
                await signUp();
                await openLink();
                const cookie = toCookieHeader(await signInWithPassword());

                await resetPassword('a-brand-new-password');
                const token = getLink().searchParams.get('token');
                const again = await post('/reset-password', { newPassword: 'yet-another-password', token });

                expect(await getSessionUserID(cookie)).to.be.undefined;
                expect(await getCode(again)).to.equal('INVALID_TOKEN');
            });

            it('answers a reset for an unknown address the same way, and sends nothing', async () =>
            {
                const response = await post('/request-password-reset', { email: 'nobody@example.com' });

                expect(response.status).to.equal(200);
                expect(mail.sent).to.have.lengthOf(0);
            });
        });

        describe('without mail', () =>
        {
            it('signs a new user straight in, unverified and without a role', async () =>
            {
                process.env['ADMIN_EMAILS'] = EMAIL;
                await setup({}, { local: 'noMail' });

                const response = await signUp();

                const user = await getUser();
                expect(await getSessionUserID(toCookieHeader(response))).to.equal(user.id);
                expect(user.email_verified).to.equal(0);
                expect(await db('user_role').select()).to.have.lengthOf(0);
            });

            it('grants the role once the link from the log is used', async () =>
            {
                process.env['ADMIN_EMAILS'] = EMAIL;
                await setup({}, { local: 'noMail' });
                await signUp();

                await openLink();

                expect(await db('user_role').select()).to.have.lengthOf(1);
            });

            it('says when an address is taken, and refuses a short password', async () =>
            {
                await setup({}, { local: 'noMail' });
                await signUp();

                expect(await getCode(await signUp())).to.equal('USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL');
                expect(await getCode(await signUp('other@example.com', 'short'))).to.equal('PASSWORD_TOO_SHORT');
            });
        });

        describe('on an account made with a provider', () =>
        {
            let headers : Headers;

            beforeEach(async () =>
            {
                await setup({}, { google: true, local: 'mail' });
                const { cookie } = await signInWithGoogle({ sub: 'google-local', email: EMAIL, name: 'Local User' });
                headers = new Headers({ cookie });
            });

            it('can be added, signs in, and counts as another way in', async () =>
            {
                expect((await savePassword(headers, PASSWORD)).status).to.equal(200);

                expect((await signInWithPassword()).status).to.equal(200);
                const methods = await listSignInMethods(headers);
                expect(methods.map(({ id, canUnlink }) => [ id, canUnlink ]))
                    .to.deep.equal([ [ 'google', true ], [ 'credential', true ] ]);
            });

            it('needs the current one to change, and signs other sessions out', async () =>
            {
                await savePassword(headers, PASSWORD);
                const other = toCookieHeader(await signInWithPassword());

                expect(await getCode(await savePassword(headers, 'new-password-1'))).to.equal('INVALID_PASSWORD');
                expect(await getCode(await savePassword(headers, 'new-password-1', 'wrong-password')))
                    .to.equal('INVALID_PASSWORD');

                const changed = await savePassword(headers, 'new-password-1', PASSWORD);
                expect(changed.status).to.equal(200);
                expect(await getSessionUserID(other)).to.be.undefined;
                expect(await getSessionUserID(toCookieHeader(changed))).to.equal((await getUser()).id);
            });

            it('can be removed again, but not when it is the only way in', async () =>
            {
                await savePassword(headers, PASSWORD);

                expect((await unlink(headers, 'google')).status).to.equal(200);
                expect(await getCode(await unlink(headers, 'credential'))).to.equal('LAST_SIGN_IN_METHOD');
            });
        });
    });

    //------------------------------------------------------------------------------------------------------------------

    describe('session cookie', () =>
    {
        beforeEach(() => { mockGoogle(); });

        const profile = { sub: 'google-5', email: 'cookie@example.com', name: 'Cookie' };

        async function getSessionCookie(settings : Partial<HTTPSettings>) : Promise<string>
        {
            await setup(settings);
            const result = await signInWithGoogle(profile);
            return result.cookie.split('; ').find((cookie) => cookie.includes('session_token')) ?? '';
        }

        it('follows the base URL when set to auto', async () =>
        {
            expect(await getSessionCookie({ useSecureCookie: 'auto' })).to.match(/^rpgk\.session_token=/);
        });

        it('is marked secure when told to be', async () =>
        {
            expect(await getSessionCookie({ useSecureCookie: true })).to.match(/^__Secure-rpgk\.session_token=/);
        });
    });
});

//----------------------------------------------------------------------------------------------------------------------
