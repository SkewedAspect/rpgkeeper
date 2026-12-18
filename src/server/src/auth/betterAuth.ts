//----------------------------------------------------------------------------------------------------------------------
// better-auth Instance
//
// better-auth owns the `session`, `account` and `verification` tables and shares the `user` table with the rest of
// the app. Its schema migrator only creates what's missing, so it must run after the Knex migrations, which are what
// put the `user` table into the shape mapped below.
//----------------------------------------------------------------------------------------------------------------------

import { randomBytes } from 'node:crypto';

import Database from 'better-sqlite3';
import type { Knex } from 'knex';
import { type BetterAuthOptions, betterAuth } from 'better-auth';
import { getMigrations } from 'better-auth/db/migration';
import { testUtils } from 'better-auth/plugins';
import logging from '@strata-js/util-logging';

// Models
import {
    type AuthProvider,
    MAX_PASSWORD_LENGTH,
    MIN_PASSWORD_LENGTH,
    type SignInOptions,
} from '@rpgk/core/models/user';

// Interfaces
import type { OAuthProviderConfig, ServerConfig } from '../interfaces/config.ts';

// Auth
import { buildExistingAccountMessage, buildPasswordResetMessage, buildVerificationMessage } from './messages.ts';

// Resource Access
import type { MailMessage, MailResourceAccess } from '../resource-access/mail.ts';

// Utils
import { getRoleIDsForEmail } from '../utils/autoRoles.ts';
import type { HTTPSettings } from '../utils/httpSettings.ts';
import { shortID } from '../utils/misc.ts';

//----------------------------------------------------------------------------------------------------------------------

export type Auth = ReturnType<typeof betterAuth>;

type SocialProviders = NonNullable<BetterAuthOptions['socialProviders']>;
type ValidateUserInfo = NonNullable<NonNullable<BetterAuthOptions['user']>['validateUserInfo']>;

export interface AuthSetup
{
    config : ServerConfig;
    db : Knex;
    httpSettings : HTTPSettings;
    baseURL : string;
    devMode : boolean;
    mail : MailResourceAccess;

    // Whether people can sign up and sign in with an email address and a password.
    localAccounts : boolean;
}

//----------------------------------------------------------------------------------------------------------------------

// Every route better-auth serves lives under this path, next to our own `/auth/*` routes.
export const AUTH_BASE_PATH = '/auth';

// Where Google sends the browser back to. It predates better-auth and is what existing OAuth clients have registered,
// so it stays, and the route behind it hands off to better-auth's own callback.
export const GOOGLE_REDIRECT_PATH = '/auth/google/redirect';

// Where the browser lands when a sign-in fails, with the reason in `?error=`.
export const LOGIN_PAGE_PATH = '/login';

// Where a password reset link leads, with its token in `?token=`. Without one, the page asks for an address to send to.
export const RESET_PASSWORD_PAGE_PATH = '/reset-password';

// Where the browser returns after linking a provider, with the reason in `?error=` when that fails.
export const ACCOUNT_PAGE_PATH = '/account';

// Every social provider we know how to offer, in the order the login page lists them.
const SOCIAL_PROVIDERS = [
    { id: 'google', name: 'Google', redirectPath: GOOGLE_REDIRECT_PATH },
    { id: 'discord', name: 'Discord', redirectPath: undefined },
] as const;

const SESSION_DAYS = 7;
const LINK_LIFETIME_SECONDS = 60 * 60;
const BUSY_TIMEOUT_MS = 5000;

const logger = logging.getLogger('auth');

let authInst : Auth | undefined;
let signInOptions : SignInOptions = { providers: [] };

//----------------------------------------------------------------------------------------------------------------------

function openDatabase(config : ServerConfig) : Database.Database
{
    const connection = config.database.connection;
    if(typeof connection !== 'object' || !('filename' in connection) || typeof connection.filename !== 'string')
    {
        throw new Error('better-auth needs a SQLite database: set database.connection.filename.');
    }

    // A second connection to the file Knex uses. WAL lets the two read and write side by side, and the busy timeout
    // covers the moments they do collide.
    const sqlite = new Database(connection.filename);
    sqlite.pragma('foreign_keys = ON');
    sqlite.pragma('journal_mode = WAL');
    sqlite.pragma(`busy_timeout = ${ BUSY_TIMEOUT_MS }`);

    return sqlite;
}

// The config loader leaves `$NAME` in place when that environment variable isn't set. Unquoted YAML can also turn a
// value into something other than text, and a long number has already lost digits by then, so it can't be used.
function getConfigValue(name : string, value : unknown) : string | undefined
{
    if(value === undefined || value === null) { return undefined; }
    if(typeof value !== 'string')
    {
        throw new Error(`${ name } was read as a ${ typeof value }, not text. Quote it in the config file.`);
    }

    return value && !value.startsWith('$') ? value : undefined;
}

// A secret everyone can read out of the config file is worse than one that doesn't survive a restart.
function getSecret(config : ServerConfig) : string
{
    const secret = getConfigValue('auth.session.secret', config.auth.session.secret);
    if(secret) { return secret; }

    logger.warn('auth.session.secret is not set (env: SESSION_SECRET). Using a random one: every restart signs '
        + 'everyone out.');
    return randomBytes(32).toString('base64url');
}

function getCredentials(
    id : string,
    provider ?: OAuthProviderConfig
) : { clientId : string, clientSecret : string } | undefined
{
    const clientId = getConfigValue(`auth.${ id }.clientID`, provider?.clientID);
    const clientSecret = getConfigValue(`auth.${ id }.clientSecret`, provider?.clientSecret);

    return clientId && clientSecret ? { clientId, clientSecret } : undefined;
}

function buildSocialProviders(config : ServerConfig, baseURL : string) : SocialProviders
{
    const socialProviders : SocialProviders = {};

    for(const { id, redirectPath } of SOCIAL_PROVIDERS)
    {
        const credentials = getCredentials(id, config.auth[id]);
        if(credentials)
        {
            socialProviders[id] = {
                ...credentials,
                ...(redirectPath ? { redirectURI: `${ baseURL }${ redirectPath }` } : {}),
            };
        }
    }

    return socialProviders;
}

// A provider that hasn't confirmed the address can't be allowed to claim it: the account it made would block the
// address's real owner from signing in with anything else. better-auth asks this on every route that can create a user,
// so it doesn't depend on how the sign-in reached us.
const refuseUnverifiedSocialSignUp : ValidateUserInfo = ({ user, source }) =>
{
    if(source.method === 'oauth' && source.action === 'create-user' && !user.emailVerified)
    {
        return {
            error: 'email_not_verified',
            errorDescription: 'The email address on that account has not been verified.',
        };
    }

    return undefined;
};

// Runs after better-auth has committed its own change to the user, so writing through Knex here can't deadlock with it.
async function grantAutoRoles(
    db : Knex,
    user : { id : string, email : string, emailVerified : boolean }
) : Promise<void>
{
    // Anyone can type in an admin's address. Only someone who has proved it's theirs gets the role.
    if(!user.emailVerified) { return; }

    const roleIDs = getRoleIDsForEmail(user.email);
    if(roleIDs.length === 0) { return; }

    await db('user_role')
        // eslint-disable-next-line camelcase
        .insert(roleIDs.map((roleID) => ({ user_id: user.id, role_id: roleID })))
        .onConflict([ 'user_id', 'role_id' ])
        .ignore();

    logger.info(`Auto-assigned roles ${ roleIDs.join(', ') } to user: ${ user.id }`);
}

// Sending isn't waited for: how long it takes would tell whoever asked whether the address has an account.
function sendInBackground(mail : MailResourceAccess, message : MailMessage) : void
{
    mail.send(message).catch((error) =>
    {
        logger.error(`Failed to send '${ message.subject }':`, error);
    });
}

type LocalAccountOptions = Pick<BetterAuthOptions, 'emailAndPassword' | 'emailVerification'>;

function buildLocalAccountOptions({ db, baseURL, mail, localAccounts } : AuthSetup) : LocalAccountOptions
{
    if(!localAccounts) { return {}; }

    return {
        emailAndPassword: {
            enabled: true,
            minPasswordLength: MIN_PASSWORD_LENGTH,
            maxPasswordLength: MAX_PASSWORD_LENGTH,

            // Without mail there is no way to ask someone to prove an address is theirs, so nobody is made to.
            requireEmailVerification: mail.enabled,

            resetPasswordTokenExpiresIn: LINK_LIFETIME_SECONDS,
            revokeSessionsOnPasswordReset: true,
            sendResetPassword: async ({ user, token }) =>
            {
                const url = `${ baseURL }${ RESET_PASSWORD_PAGE_PATH }?token=${ token }`;
                sendInBackground(mail, buildPasswordResetMessage(user.email, url));
            },

            // The link only went to that address, so using it proves as much as the verification link does.
            onPasswordReset: async ({ user }) =>
            {
                await db('user').where({ id: user.id })
                    // eslint-disable-next-line camelcase
                    .update({ email_verified: true });
                await grantAutoRoles(db, { ...user, emailVerified: true });
            },
            onExistingUserSignUp: async ({ user }) =>
            {
                sendInBackground(mail, buildExistingAccountMessage(
                    user.email,
                    `${ baseURL }${ LOGIN_PAGE_PATH }`,
                    `${ baseURL }${ RESET_PASSWORD_PAGE_PATH }`
                ));
            },
        },
        emailVerification: {
            sendOnSignUp: true,
            sendOnSignIn: true,
            expiresIn: LINK_LIFETIME_SECONDS,

            // The link doesn't sign anyone in: whoever opens it may not be who chose the account's password. And it
            // always returns to our login page, whatever the request asked for.
            autoSignInAfterVerification: false,
            sendVerificationEmail: async ({ user, token }) =>
            {
                const query = new URLSearchParams({ token, callbackURL: `${ LOGIN_PAGE_PATH }?verified=true` });
                const url = `${ baseURL }${ AUTH_BASE_PATH }/verify-email?${ query }`;
                sendInBackground(mail, buildVerificationMessage(user.email, url));
            },
            afterEmailVerification: async (user) => { await grantAutoRoles(db, user); },
        },
    };
}

function buildOptions(setup : AuthSetup, database : Database.Database) : BetterAuthOptions
{
    const { config, db, httpSettings, baseURL, devMode } = setup;

    return {
        database,
        baseURL,
        basePath: AUTH_BASE_PATH,
        secret: getSecret(config),
        socialProviders: buildSocialProviders(config, baseURL),
        ...buildLocalAccountOptions(setup),

        // Failures that happen before better-auth knows where the sign-in started end up here too.
        onAPIError: { errorURL: `${ baseURL }${ LOGIN_PAGE_PATH }` },

        // Column names follow our conventions; better-auth is told where each of its fields lives. The one name it
        // won't map is `id`.
        user: {
            validateUserInfo: refuseUnverifiedSocialSignUp,
            fields: {
                image: 'avatar',
                emailVerified: 'email_verified',
                createdAt: 'created',
                updatedAt: 'updated',
            },
        },
        session: {
            expiresIn: SESSION_DAYS * 24 * 60 * 60,
            fields: {
                userId: 'user_id',
                expiresAt: 'expires',
                ipAddress: 'ip_address',
                userAgent: 'user_agent',
                createdAt: 'created',
                updatedAt: 'updated',
            },
        },
        account: {
            // Someone linking a provider has signed in to both sides, so the addresses don't need to match.
            accountLinking: { allowDifferentEmails: true },
            fields: {
                userId: 'user_id',
                accountId: 'account_id',
                providerId: 'provider_id',
                accessToken: 'access_token',
                refreshToken: 'refresh_token',
                idToken: 'id_token',
                accessTokenExpiresAt: 'access_token_expires',
                refreshTokenExpiresAt: 'refresh_token_expires',
                createdAt: 'created',
                updatedAt: 'updated',
            },
        },
        verification: {
            fields: {
                expiresAt: 'expires',
                createdAt: 'created',
                updatedAt: 'updated',
            },
        },

        advanced: {
            cookiePrefix: 'rpgk',

            // 'auto' leaves it to better-auth, which marks cookies secure when the base URL is https.
            useSecureCookies: httpSettings.useSecureCookie === 'auto' ? undefined : httpSettings.useSecureCookie,

            database: {
                // User IDs stay in the short form the rest of the app validates and puts in URLs.
                generateId: ({ model }) =>
                {
                    return model === 'user' ? shortID() : randomBytes(16).toString('hex');
                },
            },
        },

        databaseHooks: {
            user: {
                create: {
                    after: async (user) => { await grantAutoRoles(db, user); },
                },
            },
        },

        // The Express limiter on `/auth` already covers these routes, and it knows about the proxy settings.
        rateLimit: { enabled: false },
        telemetry: { enabled: false },

        logger: {
            log: (level, message, ...args) =>
            {
                logger[level](message, ...args);
            },
        },

        // Lets the dev login routes mint a session for a test user. It adds no HTTP routes of its own.
        plugins: devMode ? [ testUtils() ] : [],
    };
}

//----------------------------------------------------------------------------------------------------------------------

export async function initAuth(setup : AuthSetup) : Promise<Auth>
{
    const options = buildOptions(setup, openDatabase(setup.config));

    const { toBeCreated, toBeAdded, runMigrations } = await getMigrations(options);
    if(toBeCreated.length > 0 || toBeAdded.length > 0)
    {
        const tables = [ ...toBeCreated, ...toBeAdded ].map((change) => change.table);
        logger.info(`Updating auth tables: ${ tables.join(', ') }`);
        await runMigrations();
    }

    const providers = SOCIAL_PROVIDERS
        .filter(({ id }) => options.socialProviders?.[id] !== undefined)
        .map(({ id, name }) => ({ id, name }));
    signInOptions = { providers, local: setup.localAccounts ? { sendsMail: setup.mail.enabled } : undefined };

    const names = [ ...providers.map(({ name }) => name), ...(setup.localAccounts ? [ 'email and password' ] : []) ];
    if(names.length > 0)
    {
        logger.info(`Sign-in options: ${ names.join(', ') }`);
    }
    else
    {
        logger.warn('Nobody can sign in. Turn on local accounts, or set the credentials for a provider under `auth`.');
    }

    if(setup.localAccounts && !setup.mail.enabled)
    {
        logger.warn('No mail server is set up (env: SMTP_HOST). New accounts are not asked to verify their email '
            + 'address, and password reset links are written to this log.');
    }

    authInst = betterAuth(options);
    return authInst;
}

export function getSignInOptions() : SignInOptions
{
    return signInOptions;
}

export function getEnabledProviders() : AuthProvider[]
{
    return signInOptions.providers;
}

// Every provider this version supports, including those this server has switched off.
export function getKnownProviders() : AuthProvider[]
{
    return SOCIAL_PROVIDERS.map(({ id, name }) => ({ id, name }));
}

export function getAuth() : Auth
{
    if(!authInst)
    {
        throw new Error('Auth has not been initialized yet.');
    }

    return authInst;
}

//----------------------------------------------------------------------------------------------------------------------
