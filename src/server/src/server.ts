//----------------------------------------------------------------------------------------------------------------------
// Main server module for RPGKeeper.
//----------------------------------------------------------------------------------------------------------------------

import 'dotenv/config';

import { resolve } from 'node:path';
import http from 'node:http';
import type { AddressInfo } from 'node:net';

import express, { type Request, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { toNodeHandler } from 'better-auth/node';
import configUtil from '@strata-js/util-config';
import logging from '@strata-js/util-logging';
import { Server as SIOServer } from 'socket.io';

// Managers
import { getManagers } from './managers/index.ts';
import * as permsUtil from './utils/permissions.ts';

// Auth
import { AUTH_BASE_PATH, initAuth } from './auth/betterAuth.ts';
import DevAuth from './auth/dev.ts';
import SingleUserAuth from './auth/singleUser.ts';
import { authHelpers, userSession } from './auth/session.ts';

// Interfaces
import type { ServerConfig } from './interfaces/config.ts';

// Resource Access
import { MailResourceAccess } from './resource-access/mail.ts';

// Routes
import authRouter from './routes/auth.ts';
import noteRouter from './routes/notebook.ts';
import campRouter from './routes/campaign.ts';
import charRouter from './routes/characters.ts';
import sysRouter from './routes/systems.ts';
import usersRouter from './routes/users.ts';
import rolesRouter from './routes/roles.ts';
import versionRouter from './routes/version.ts';
import newsRouter from './routes/news.ts';
import adminNewsRouter from './routes/admin/news.ts';
import adminStatsRouter from './routes/admin/stats.ts';

// Utils
import { errorLogger, requestLogger, serveIndex } from './routes/utils/index.ts';
import { setSIOInstance } from './utils/sio.ts';
import program from './utils/args.ts';
import { getVersion } from './utils/version.ts';
import { getDB, runMigrations } from './utils/database.ts';
import { mapDeprecatedEnv } from './utils/deprecatedEnv.ts';
import { buildHTTPSettings } from './utils/httpSettings.ts';
import { applyHTTPSecurity } from './utils/httpSecurity.ts';
import { buildMailSettings } from './utils/mailSettings.ts';
import { LIMITED_PATHS, passwordLimiter } from './utils/passwordLimiter.ts';
import { getSetting, parseBoolean } from './utils/settings.ts';

//----------------------------------------------------------------------------------------------------------------------
// Server Configuration
//----------------------------------------------------------------------------------------------------------------------

const deprecationWarnings = mapDeprecatedEnv(process.env);

const env = (process.env.ENVIRONMENT ?? 'local').toLowerCase();
configUtil.load(`./config/${ env }.yml`);

const config = configUtil.get<ServerConfig>();
const httpSettings = buildHTTPSettings(config.http, process.env);
const mailSettings = buildMailSettings(config.mail, process.env);
const localAccounts = getSetting(
    parseBoolean,
    'LOCAL_ACCOUNTS',
    process.env,
    'auth.local.enabled',
    config.auth.local?.enabled,
    true
);

//----------------------------------------------------------------------------------------------------------------------

const logger = logging.getLogger('server');

deprecationWarnings.forEach((warning) => { logger.warn(warning); });

//----------------------------------------------------------------------------------------------------------------------
// Error Handler
//----------------------------------------------------------------------------------------------------------------------

process.on('uncaughtException', (err) =>
{
    logger.error(`Uncaught exception: ${ err.stack }`);
});

//----------------------------------------------------------------------------------------------------------------------
// Main Function
//----------------------------------------------------------------------------------------------------------------------

async function main() : Promise<void>
{
    let devMode = false;
    if(program.args.includes('--dev'))
    {
        devMode = true;
    }

    const singleUserMode = process.env.SINGLE_USER_MODE === 'true';

    //------------------------------------------------------------------------------------------------------------------
    // Database
    //------------------------------------------------------------------------------------------------------------------

    logger.info('Running database migrations...');
    await runMigrations();

    //------------------------------------------------------------------------------------------------------------------
    // Initialize managers
    //------------------------------------------------------------------------------------------------------------------

    const managers = await getManagers();
    const roles = await managers.identity.role.list();
    await permsUtil.loadRoles(roles);

    //------------------------------------------------------------------------------------------------------------------
    // Auth
    //------------------------------------------------------------------------------------------------------------------

    // Dev mode is reached through Vite on the configured port; everywhere else the public address has to be given.
    const baseURL = devMode
        ? `http://localhost:${ config.http.port }`
        : (process.env['DOMAIN'] ?? `http://localhost:${ config.http.port }`);

    // Must follow the Knex migrations above: better-auth only adds its own tables to the schema they leave behind.
    const auth = await initAuth({
        config,
        db: await getDB(),
        httpSettings,
        baseURL,
        devMode,
        mail: new MailResourceAccess(mailSettings),
        localAccounts: localAccounts && !singleUserMode,
    });

    //------------------------------------------------------------------------------------------------------------------

    // Get version
    const appVersion = await getVersion();

    // Build the express app
    const app = express();

    // Middleware
    applyHTTPSecurity(app, httpSettings);

    // Basic request logging
    app.use(requestLogger(logger));

    // Work out who is making the request
    app.use(authHelpers);
    if(singleUserMode)
    {
        // Single-user mode: every request is the one user
        await SingleUserAuth.initialize(app);
    }
    else
    {
        app.use(userSession(auth));
    }

    //------------------------------------------------------------------------------------------------------------------
    // Rate Limiting
    //------------------------------------------------------------------------------------------------------------------

    const rateLimitLogger = logging.getLogger('rate-limit');

    // Strict rate limit for auth routes (1000 requests per 15 minutes)
    // Skip rate limiting for /auth/dev/* routes (used in e2e tests)
    const authLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 1000,
        standardHeaders: true,
        legacyHeaders: false,
        skip: (req) => req.path.startsWith('/dev/'),
        message: { type: 'RateLimitExceeded', message: 'Too many authentication attempts, please try again later.' },
        handler: (req, res, _next, options) =>
        {
            rateLimitLogger.warn(`[AUTH] LIMIT EXCEEDED: ${ req.method } ${ req.path }`);
            res.status(options.statusCode).json(options.message);
        },
    });

    // General rate limit for API routes (5000 requests per 15 minutes)
    const apiLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 5000,
        standardHeaders: true,
        legacyHeaders: false,
        message: { type: 'RateLimitExceeded', message: 'Too many requests, please try again later.' },
        handler: (req, res, _next, options) =>
        {
            rateLimitLogger.warn(`[API] LIMIT EXCEEDED: ${ req.method } ${ req.path }`);
            res.status(options.statusCode).json(options.message);
        },
    });

    //------------------------------------------------------------------------------------------------------------------
    // Routing
    //------------------------------------------------------------------------------------------------------------------

    // Setup static serving (production only - dev mode uses Vite)
    if(!devMode)
    {
        app.use(express.static(resolve(import.meta.dirname, '..', '..', '..', 'dist', 'client')));
    }

    // Auth Routes. Ours come first; whatever they don't match is better-auth's. Its handler reads the raw request
    // body, so all of this has to sit above `express.json()`.
    app.use(AUTH_BASE_PATH, authLimiter);
    app.use(LIMITED_PATHS.map((path) => `${ AUTH_BASE_PATH }${ path }`), passwordLimiter());
    if(devMode)
    {
        // Dev-only test authentication (for E2E tests)
        DevAuth.initialize(app);
    }
    app.use(AUTH_BASE_PATH, authRouter);
    app.all(`${ AUTH_BASE_PATH }/{*any}`, toNodeHandler(auth));

    app.use(express.json());

    // Core Application Routes
    app.use('/version', versionRouter);

    // Api Routes (rate limited)
    app.use('/api', apiLimiter);
    app.use('/api/campaign', campRouter);
    app.use('/api/characters', charRouter);
    app.use('/api/systems', sysRouter);
    app.use('/api/users', usersRouter);
    app.use('/api/roles', rolesRouter);
    app.use('/api/notebook', noteRouter);
    app.use('/api/news', newsRouter);

    // Admin Routes
    app.use('/api/admin/news', adminNewsRouter);
    app.use('/api/admin/stats', adminStatsRouter);

    // Serve index.html for any html requests, but 404 everything else.
    app.get(/(.*)/, (_request, response) =>
    {
        response.format({
            html: serveIndex,
            json: (_req : Request, resp : Response) =>
            {
                resp.status(404).end();
            },
        });
    });

    // Basic error logging
    app.use(errorLogger(logger));

    //------------------------------------------------------------------------------------------------------------------
    // Server
    //------------------------------------------------------------------------------------------------------------------

    const server = http.createServer(app);

    // Socket.IO
    const sio = new SIOServer(server);
    setSIOInstance(sio);

    let httpPort = config.http.port;
    if(devMode)
    {
        httpPort -= 1;
        logger.debug(`Starting real http server on port ${ httpPort }...`);
    }

    // Start the server
    server.listen(httpPort, config.http.host, () =>
    {
        const { address, port } = server.address() as AddressInfo;
        const host = [ '::', '0.0.0.0' ].includes(address) ? 'localhost' : address;
        let actualPort = port;

        if(devMode)
        {
            logger.debug('Launching vite...');
            actualPort += 1;

            // Start Vite Dev Server
            (async() =>
            {
                const { createServer } = await import('vite');
                const viteServer = await createServer();
                await viteServer.listen();
            })();
        }

        const url = `http://${ host }:${ actualPort }`;
        logger.info(`RPGKeeper v${ appVersion.version.full } listening at ${ url }.`);
    });
}

//----------------------------------------------------------------------------------------------------------------------

main()
    .catch((error) =>
    {
        logger.error('Unexpected error, exiting. Error was:', error.stack);
    });

//----------------------------------------------------------------------------------------------------------------------
