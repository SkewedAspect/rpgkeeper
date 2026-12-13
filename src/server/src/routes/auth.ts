//----------------------------------------------------------------------------------------------------------------------
// Auth Router
//
// Our own routes under `/auth`. Anything not matched here falls through to better-auth's handler, which is mounted on
// the same path.
//----------------------------------------------------------------------------------------------------------------------

import express from 'express';
import { fromNodeHeaders } from 'better-auth/node';

// Auth
import { AUTH_BASE_PATH, getAuth } from '../auth/betterAuth.ts';
import { forwardCookies } from '../auth/session.ts';

//----------------------------------------------------------------------------------------------------------------------

const router = express.Router();

//----------------------------------------------------------------------------------------------------------------------

// Get Current User
router.get('/user', (req, resp) =>
{
    resp.json(req.user);
});

// Logout endpoint
router.post('/logout', async (req, resp) =>
{
    // Signing out with no session is not an error worth reporting to someone who wanted to be signed out anyway.
    if(req.headers.cookie)
    {
        const response = await getAuth().api.signOut({ headers: fromNodeHeaders(req.headers), asResponse: true });
        forwardCookies(response, resp);
    }

    resp.end();
});

// Start a Google sign-in
router.get('/google', async (req, resp) =>
{
    const response = await getAuth().api.signInSocial({
        body: { provider: 'google', callbackURL: '/' },
        headers: fromNodeHeaders(req.headers),
        asResponse: true,
    });

    if(!response.ok)
    {
        resp.status(response.status).json(await response.json());
        return;
    }

    // The response carries the state cookie that the callback checks, so it has to reach the browser.
    forwardCookies(response, resp);

    const { url } = await response.json() as { url : string };
    resp.redirect(url);
});

// Google sends the browser back here, the redirect URI existing OAuth clients have registered.
router.get('/google/redirect', (req, resp) =>
{
    const query = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
    resp.redirect(`${ AUTH_BASE_PATH }/callback/google${ query }`);
});

//----------------------------------------------------------------------------------------------------------------------

export default router;

//----------------------------------------------------------------------------------------------------------------------
