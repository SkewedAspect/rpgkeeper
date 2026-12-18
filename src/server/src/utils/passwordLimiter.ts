//----------------------------------------------------------------------------------------------------------------------
// Password Rate Limiter
//
// Counts by account as well as by address. Behind a proxy the server hasn't been told about, every visitor has the
// same address, and one person's typos would otherwise lock everyone out.
//----------------------------------------------------------------------------------------------------------------------

import express, { type Request, type RequestHandler } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import logging from '@strata-js/util-logging';

//----------------------------------------------------------------------------------------------------------------------

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

// Everything that checks a password or sends mail to an address the caller names.
export const LIMITED_PATHS = [
    '/sign-in/email',
    '/sign-up/email',
    '/request-password-reset',
    '/send-verification-email',
    '/change-password',
    '/password',
];

const logger = logging.getLogger('rate-limit');

//----------------------------------------------------------------------------------------------------------------------

function getAccount(req : Request) : string
{
    const email : unknown = req.body?.email;
    return typeof email === 'string' ? email.trim().toLowerCase() : req.user?.id ?? '';
}

//----------------------------------------------------------------------------------------------------------------------

/** Parses the body, so whatever handles the request next has to accept one that's already parsed. */
export function passwordLimiter() : RequestHandler[]
{
    const limiter = rateLimit({
        windowMs: WINDOW_MS,
        limit: MAX_ATTEMPTS,
        standardHeaders: true,
        legacyHeaders: false,
        keyGenerator: (req) => `${ ipKeyGenerator(req.ip ?? '') }|${ req.baseUrl }|${ getAccount(req) }`,
        handler: (req, resp, _next, options) =>
        {
            logger.warn(`[PASSWORD] LIMIT EXCEEDED: ${ req.method } ${ req.baseUrl }`);
            resp.status(options.statusCode).json({
                code: 'TOO_MANY_ATTEMPTS',
                message: 'Too many attempts. Please try again later.',
            });
        },
    });

    return [ express.json(), limiter ];
}

//----------------------------------------------------------------------------------------------------------------------
