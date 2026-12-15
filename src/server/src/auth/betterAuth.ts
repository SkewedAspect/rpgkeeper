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

// Interfaces
import type { ServerConfig } from '../interfaces/config.ts';

// Utils
import { getRoleIDsForEmail } from '../utils/autoRoles.ts';
import type { HTTPSettings } from '../utils/httpSettings.ts';
import { shortID } from '../utils/misc.ts';

//----------------------------------------------------------------------------------------------------------------------

export type Auth = ReturnType<typeof betterAuth>;

export interface AuthSetup
{
    config : ServerConfig;
    db : Knex;
    httpSettings : HTTPSettings;
    baseURL : string;
    devMode : boolean;
}

//----------------------------------------------------------------------------------------------------------------------

// Every route better-auth serves lives under this path, next to our own `/auth/*` routes.
export const AUTH_BASE_PATH = '/auth';

// Where Google sends the browser back to. It predates better-auth and is what existing OAuth clients have registered,
// so it stays, and the route behind it hands off to better-auth's own callback.
export const GOOGLE_REDIRECT_PATH = '/auth/google/redirect';

const SESSION_DAYS = 7;
const BUSY_TIMEOUT_MS = 5000;

const logger = logging.getLogger('auth');

let authInst : Auth | undefined;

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

// The config loader leaves `$NAME` in place when that environment variable isn't set.
function getConfigValue(value : string | undefined) : string | undefined
{
    return value && !value.startsWith('$') ? value : undefined;
}

// A secret everyone can read out of the config file is worse than one that doesn't survive a restart.
function getSecret(config : ServerConfig) : string
{
    const secret = getConfigValue(config.auth.session.secret);
    if(secret) { return secret; }

    logger.warn('auth.session.secret is not set (env: SESSION_SECRET). Using a random one: every restart signs '
        + 'everyone out.');
    return randomBytes(32).toString('base64url');
}

// Runs after better-auth has committed the new user, so writing through Knex here can't deadlock with it.
async function grantAutoRoles(db : Knex, user : { id : string, email : string }) : Promise<void>
{
    const roleIDs = getRoleIDsForEmail(user.email);
    if(roleIDs.length === 0) { return; }

    await db('user_role')
        // eslint-disable-next-line camelcase
        .insert(roleIDs.map((roleID) => ({ user_id: user.id, role_id: roleID })))
        .onConflict([ 'user_id', 'role_id' ])
        .ignore();

    logger.info(`Auto-assigned roles ${ roleIDs.join(', ') } to new user: ${ user.id }`);
}

function buildOptions(setup : AuthSetup, database : Database.Database) : BetterAuthOptions
{
    const { config, db, httpSettings, baseURL, devMode } = setup;
    const googleClientID = getConfigValue(config.auth.google?.clientID);
    const googleClientSecret = getConfigValue(config.auth.google?.clientSecret);

    const socialProviders : BetterAuthOptions['socialProviders'] = {};
    if(googleClientID && googleClientSecret)
    {
        socialProviders.google = {
            clientId: googleClientID,
            clientSecret: googleClientSecret,
            redirectURI: `${ baseURL }${ GOOGLE_REDIRECT_PATH }`,
        };
    }
    else
    {
        logger.warn('Google sign-in is disabled: auth.google.clientID and auth.google.clientSecret are not set.');
    }

    return {
        database,
        baseURL,
        basePath: AUTH_BASE_PATH,
        secret: getSecret(config),
        socialProviders,

        // Column names follow our conventions; better-auth is told where each of its fields lives. The one name it
        // won't map is `id`.
        user: {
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

    authInst = betterAuth(options);
    return authInst;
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
