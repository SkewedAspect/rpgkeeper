//----------------------------------------------------------------------------------------------------------------------
// Main server module for RPGKeeper.
//----------------------------------------------------------------------------------------------------------------------

import 'dotenv/config';

import { resolve } from 'node:path';
import http from 'node:http';
import type { AddressInfo } from 'node:net';

import express, { type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import session from 'express-session';
import passport from 'passport';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import configUtil from '@strata-js/util-config';
import logging from '@strata-js/util-logging';
import { Server as SIOServer } from 'socket.io';

// Managers
import { getManagers } from './managers/index.ts';
import * as permsUtil from './utils/permissions.ts';

// Session Store
import { ConnectSessionKnexStore } from 'connect-session-knex';

// Auth
import GoogleAuth from './auth/google.ts';
import DevAuth from './auth/dev.ts';
import SingleUserAuth from './auth/singleUser.ts';

// Interfaces
import type { ServerConfig } from './interfaces/config.ts';

// Routes
import authRouter from './routes/auth.ts';
import noteRouter from './routes/notebook.ts';
import campRouter from './routes/campaign.ts';
import charRouter from './routes/characters.ts';
import sysRouter from './routes/systems.ts';
import accountsRouter from './routes/accounts.ts';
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
import { buildHTTPSettings } from './utils/httpSettings.ts';

//----------------------------------------------------------------------------------------------------------------------
// Server Configuration
//----------------------------------------------------------------------------------------------------------------------

const env = (process.env.ENVIRONMENT ?? 'local').toLowerCase();
configUtil.load(`./config/${ env }.yml`);

const config = configUtil.get<ServerConfig>();
const httpSettings = buildHTTPSettings(config.http, process.env);

//----------------------------------------------------------------------------------------------------------------------

const logger = logging.getLogger('server');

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

    const store = new ConnectSessionKnexStore({
        sidFieldName: config.auth.session.key,
        knex: await getDB(),
        createTable: true,

        // Clear expired sessions. (1 hour)
        cleanupInterval: 60 * 60 * 1000,
    });

    //------------------------------------------------------------------------------------------------------------------

    // Get version
    const appVersion = await getVersion();

    // Build the express app
    const app = express();

    // Without this, a proxied request looks like plain HTTP from the proxy's own address: secure cookies are never
    // issued and every client shares one rate limit bucket.
    if(httpSettings.trustProxy > 0)
    {
        app.set('trust proxy', httpSettings.trustProxy);
    }

    // Middleware
    // Helmet's defaults assume HTTPS: `upgrade-insecure-requests` makes the browser rewrite every asset request to
    // https://, which bricks the UI on a plain HTTP deployment.
    app.use(helmet({
        hsts: httpSettings.enableSecureHeaders,
        contentSecurityPolicy: {
            directives: {
                upgradeInsecureRequests: httpSettings.enableSecureHeaders ? [] : null,
                defaultSrc: [ "'self'" ],
                scriptSrc: [ "'self'", "'unsafe-inline'", "'unsafe-eval'" ],
                styleSrc: [ "'self'", "'unsafe-inline'" ],
                imgSrc: [ "'self'", 'data:', 'https:' ],
                connectSrc: [ "'self'", 'ws:', 'wss:' ],
                fontSrc: [ "'self'", 'https:', 'data:' ],
            },
        },
        crossOriginEmbedderPolicy: false,
    }));
    app.use(express.json());
    app.use(cookieParser());

    // Basic request logging
    app.use(requestLogger(logger));

    // Session support
    app.use(session({
        secret: config.auth.session.secret,
        name: config.auth.session.key,
        resave: false,
        store,

        // maxAge = 7 days
        cookie: { maxAge: 7 * 24 * 60 * 60 * 1000, secure: httpSettings.enableSecureCookie, sameSite: 'lax' },
        saveUninitialized: false,
    }));

    // express-session silently withholds a secure cookie from a request it doesn't see as HTTPS, which shows up as
    // logins that never stick and nothing in the logs. Say so, once.
    if(httpSettings.enableSecureCookie === true)
    {
        let warned = false;
        app.use((req, _resp, next) =>
        {
            if(!warned && !req.secure)
            {
                warned = true;
                logger.warn(
                    'enableSecureCookie is on, but a request arrived that is not HTTPS, so its session cookie was '
                    + 'withheld. Behind a proxy, set trustProxy and make sure the proxy forwards X-Forwarded-Proto.'
                );
            }

            next();
        });
    }

    // Passport support
    app.use(passport.initialize());
    app.use(passport.session());

    // Set up our authentication support
    if(singleUserMode)
    {
        // Single-user mode: auto-authenticate all requests
        await SingleUserAuth.initialize(app);
    }
    else
    {
        // Normal mode: use Google OAuth
        GoogleAuth.initialize(config, app, devMode);
    }

    // Dev-only test authentication (for E2E tests)
    if(devMode)
    {
        DevAuth.initialize(app);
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

    // Core Application Routes
    app.use('/auth', authLimiter, authRouter);
    app.use('/version', versionRouter);

    // Api Routes (rate limited)
    app.use('/api', apiLimiter);
    app.use('/api/campaign', campRouter);
    app.use('/api/characters', charRouter);
    app.use('/api/systems', sysRouter);
    app.use('/api/accounts', accountsRouter);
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
