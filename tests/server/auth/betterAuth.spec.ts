//----------------------------------------------------------------------------------------------------------------------
// Tests for the better-auth Instance
//----------------------------------------------------------------------------------------------------------------------

/* eslint-disable @typescript-eslint/no-unused-expressions, camelcase */

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect } from 'chai';
import Knex from 'knex';

import { type Auth, initAuth } from '../../../src/server/src/auth/betterAuth.ts';
import type { ServerConfig } from '../../../src/server/src/interfaces/config.ts';
import type { HTTPSettings } from '../../../src/server/src/utils/httpSettings.ts';

//----------------------------------------------------------------------------------------------------------------------

const BASE_URL = 'http://localhost:5678';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SHORT_ID_PATTERN = /^[a-zA-Z0-9]{10}$/;

interface GoogleProfile
{
    sub : string;
    email : string;
    name : string;
    picture ?: string;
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
    let googleProfile : GoogleProfile;

    function buildConfig(filename : string, google ?: { clientID : string, clientSecret : string }) : ServerConfig
    {
        return {
            auth: { session: { secret: 'test-secret-that-is-long-enough-for-better-auth' }, google },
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
        globalThis.fetch = async (input, init) =>
        {
            const url = input instanceof Request ? input.url : String(input);
            if(url !== GOOGLE_TOKEN_URL) { return realFetch(input, init); }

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

    function toCookieHeader(response : Response) : string
    {
        return response.headers.getSetCookie()
            .map((cookie) => cookie.split(';')[0])
            .join('; ');
    }

    async function signInWithGoogle(profile : GoogleProfile) : Promise<SignInResult>
    {
        googleProfile = profile;

        const start = await auth.handler(new Request(`${ BASE_URL }/auth/sign-in/social`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'origin': BASE_URL },
            body: JSON.stringify({ provider: 'google', callbackURL: '/' }),
        }));
        const { url } = await start.json() as { url : string };
        const state = new URL(url).searchParams.get('state');

        const callback = await auth.handler(new Request(
            `${ BASE_URL }/auth/callback/google?code=test-code&state=${ state }`,
            { headers: { cookie: toCookieHeader(start) } }
        ));

        return {
            status: callback.status,
            location: callback.headers.get('location'),
            cookie: toCookieHeader(callback),
        };
    }

    async function getSessionUserID(cookie : string) : Promise<string | undefined>
    {
        const session = await auth.api.getSession({ headers: new Headers({ cookie }) });
        return session?.user.id;
    }

    async function setup(settings : Partial<HTTPSettings> = {}, useGoogle = true) : Promise<void>
    {
        directory = mkdtempSync(join(tmpdir(), 'rpgk-auth-'));
        const filename = join(directory, 'test.db');

        db = Knex({ client: 'better-sqlite3', connection: { filename }, useNullAsDefault: true });
        await createSchema();

        const google = useGoogle
            ? { clientID: 'test-client-id', clientSecret: 'test-client-secret' }
            : { clientID: '$CLIENT_ID', clientSecret: '$CLIENT_SECRET' };

        auth = await initAuth({
            config: buildConfig(filename, google),
            db,
            httpSettings: { trustProxy: 0, useSecureCookie: 'auto', useSecureHeaders: true, ...settings },
            baseURL: BASE_URL,
            devMode: false,
        });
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
            await setup({}, false);

            const start = await auth.handler(new Request(`${ BASE_URL }/auth/sign-in/social`, {
                method: 'POST',
                headers: { 'content-type': 'application/json', 'origin': BASE_URL },
                body: JSON.stringify({ provider: 'google', callbackURL: '/' }),
            }));

            expect(start.ok).to.be.false;
        });
    });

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
