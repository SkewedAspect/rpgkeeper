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

// Everything that checks a password or sends mail to an address the caller names, as paths under the auth base path.
const LIMITED_PATHS = [
    '/sign-in/email',
    '/sign-up/email',
    '/request-password-reset',
    '/send-verification-email',
    '/change-password',
    '/verify-password',
    '/delete-user',
    '/password',
];

const logger = logging.getLogger('rate-limit');

//----------------------------------------------------------------------------------------------------------------------

function getAccount(req : Request) : string
{
    const email : unknown = req.body?.email;
    return typeof email === 'string' ? email.trim().toLowerCase() : req.user?.id ?? '';
}

function decode(path : string) : string
{
    try { return decodeURIComponent(path); }
    catch (_error) { return path; }
}

//----------------------------------------------------------------------------------------------------------------------

/**
 * Finds which limited path a request is for, given the path the auth routes sit under and the request's whole URL.
 *
 * Express matches routes against the URL as it was sent, but better-auth resolves it first, so `/x/../sign-in/email`
 * reaches its sign-in while matching no Express route for it. This resolves the URL the same way, and then errs
 * towards limiting: case, doubled slashes, escapes and anything after the path are all ignored.
 */
export function findLimitedPath(basePath : string, url : string) : string | undefined
{
    // The extra slashes keep a URL that opens with two of its own from being read as naming a host.
    const { pathname } = new URL(`http://localhost///${ url }`);
    const path = decode(pathname).toLowerCase()
        .replace(/\/{2,}/g, '/');

    return LIMITED_PATHS.find((limited) =>
    {
        const full = `${ basePath }${ limited }`.toLowerCase();
        return path === full || path.startsWith(`${ full }/`);
    });
}

// The whole URL, because one that climbs out of the base path and back in still ends up at better-auth.
function findRequestPath(req : Request) : string | undefined
{
    return findLimitedPath(req.baseUrl, req.originalUrl);
}

/**
 * Limits the requests under the auth base path that check a password or send mail. Mount it on that base path.
 *
 * It parses the body of the requests it limits, so whatever handles them next has to accept one that's already parsed.
 */
export function passwordLimiter() : RequestHandler
{
    const parseBody = express.json();
    const limiter = rateLimit({
        windowMs: WINDOW_MS,
        limit: MAX_ATTEMPTS,
        standardHeaders: true,
        legacyHeaders: false,
        keyGenerator: (req) => `${ ipKeyGenerator(req.ip ?? '') }|${ findRequestPath(req) }|${ getAccount(req) }`,
        handler: (req, resp, _next, options) =>
        {
            logger.warn(`[PASSWORD] LIMIT EXCEEDED: ${ req.method } ${ findRequestPath(req) }`);
            resp.status(options.statusCode).json({
                code: 'TOO_MANY_ATTEMPTS',
                message: 'Too many attempts. Please try again later.',
            });
        },
    });

    return (req, resp, next) =>
    {
        if(!findRequestPath(req))
        {
            next();
            return;
        }

        parseBody(req, resp, (error ?: unknown) =>
        {
            if(error) { next(error); }
            else { limiter(req, resp, next); }
        });
    };
}

//----------------------------------------------------------------------------------------------------------------------
