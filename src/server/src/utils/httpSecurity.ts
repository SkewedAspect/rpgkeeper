//----------------------------------------------------------------------------------------------------------------------
// HTTP Security
//----------------------------------------------------------------------------------------------------------------------

import helmet from 'helmet';
import type { BasicLogger } from '@strata-js/util-logging';
import type { Express, RequestHandler } from 'express';

// Utils
import type { HTTPSettings } from './httpSettings.ts';

//----------------------------------------------------------------------------------------------------------------------

export function applyHTTPSecurity(app : Express, settings : HTTPSettings) : void
{
    // Without this, a proxied request looks like plain HTTP from the proxy's own address: secure cookies are never
    // issued and every client shares one rate limit bucket.
    if(settings.trustProxy > 0)
    {
        app.set('trust proxy', settings.trustProxy);
    }

    // Helmet's defaults assume HTTPS: `upgrade-insecure-requests` makes the browser rewrite every asset request to
    // https://, which bricks the UI on a plain HTTP deployment.
    app.use(helmet({
        hsts: settings.useSecureHeaders,
        contentSecurityPolicy: {
            directives: {
                upgradeInsecureRequests: settings.useSecureHeaders ? [] : null,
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
}

// express-session silently withholds a secure cookie from a request it doesn't see as HTTPS, which shows up as logins
// that never stick and nothing in the logs. Only a request that leaves data in its session had a cookie to lose, so
// a health check hitting the server directly stays quiet. Mount after the session middleware.
export function withheldCookieLogger(logger : BasicLogger) : RequestHandler
{
    let warned = false;

    return (req, resp, next) =>
    {
        if(!warned)
        {
            resp.on('finish', () =>
            {
                const hasSessionData = Object.keys(req.session ?? {}).some((key) => key !== 'cookie');
                if(!warned && !req.secure && hasSessionData)
                {
                    warned = true;
                    logger.warn(
                        'useSecureCookie is on, but a request with session data was not seen as HTTPS, so its session '
                        + 'cookie was withheld. Behind a proxy, set trustProxy and make sure the proxy forwards '
                        + 'X-Forwarded-Proto.'
                    );
                }
            });
        }

        next();
    };
}

//----------------------------------------------------------------------------------------------------------------------
