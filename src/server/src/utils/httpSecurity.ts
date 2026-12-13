//----------------------------------------------------------------------------------------------------------------------
// HTTP Security
//----------------------------------------------------------------------------------------------------------------------

import helmet from 'helmet';
import type { Express } from 'express';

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

//----------------------------------------------------------------------------------------------------------------------
