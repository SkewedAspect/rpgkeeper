//----------------------------------------------------------------------------------------------------------------------
// Auth Router
//
// Our own routes under `/auth`. Anything not matched here falls through to better-auth's handler, which is mounted on
// the same path.
//----------------------------------------------------------------------------------------------------------------------

import express, { type RequestHandler, type Response } from 'express';
import { fromNodeHeaders } from 'better-auth/node';

// Auth
import { AUTH_BASE_PATH, LOGIN_PAGE_PATH, getAuth, getEnabledProviders } from '../auth/betterAuth.ts';
import { forwardCookies } from '../auth/session.ts';
import { listSignInMethods, startLink, unlink } from '../auth/signInMethods.ts';

//----------------------------------------------------------------------------------------------------------------------

const router = express.Router();

// Single-user mode has a user but no session, and nothing to link: it never signs in.
const requireSession : RequestHandler = async (req, resp, next) =>
{
    const session = req.headers.cookie
        ? await getAuth().api.getSession({ headers: fromNodeHeaders(req.headers) })
        : null;

    if(!session)
    {
        resp.status(401).json({ code: 'UNAUTHORIZED', message: 'You are not signed in.' });
        return;
    }

    next();
};

async function sendResponse(from : globalThis.Response, to : Response) : Promise<void>
{
    forwardCookies(from, to);
    to.status(from.status).json(await from.json());
}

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

// The sign-in options this server has switched on
router.get('/providers', (_req, resp) =>
{
    resp.json(getEnabledProviders());
});

// Start a sign-in with one of those providers
router.get('/login/:provider', async (req, resp) =>
{
    const provider = getEnabledProviders().find(({ id }) => id === req.params.provider);
    if(!provider)
    {
        resp.status(404).json({ message: `Sign-in with '${ req.params.provider }' is not available.` });
        return;
    }

    const response = await getAuth().api.signInSocial({
        body: { provider: provider.id, callbackURL: '/', errorCallbackURL: LOGIN_PAGE_PATH },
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

// The current user's sign-in methods
router.get('/methods', requireSession, async (req, resp) =>
{
    resp.json(await listSignInMethods(fromNodeHeaders(req.headers)));
});

// Start linking a provider. The client navigates to the `url` it gets back.
router.post('/methods/:provider', requireSession, async (req, resp) =>
{
    await sendResponse(await startLink(fromNodeHeaders(req.headers), String(req.params.provider)), resp);
});

// Unlink a provider
router.delete('/methods/:provider', requireSession, async (req, resp) =>
{
    await sendResponse(await unlink(fromNodeHeaders(req.headers), String(req.params.provider)), resp);
});

// The sign-in link from before there was more than one provider.
router.get('/google', (_req, resp) =>
{
    resp.redirect(`${ AUTH_BASE_PATH }/login/google`);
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
