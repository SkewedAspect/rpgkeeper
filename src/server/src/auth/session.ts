//----------------------------------------------------------------------------------------------------------------------
// Session Middleware
//
// Turns better-auth's session cookie into `req.user`, which is what every route checks.
//----------------------------------------------------------------------------------------------------------------------

import type { Request, RequestHandler, Response } from 'express';
import { fromNodeHeaders } from 'better-auth/node';

// Managers
import { getManagers } from '../managers/index.ts';

// Models
import type { User } from '@rpgk/core/models/user';

// Auth
import type { Auth } from './betterAuth.ts';

//----------------------------------------------------------------------------------------------------------------------

function isNotFoundError(error : unknown) : boolean
{
    return (error as Error & { code ?: string }).code === 'ERR_NOT_FOUND';
}

// A session can outlive its user for a moment if the user is deleted by another route.
async function getUser(userID : string) : Promise<User | undefined>
{
    const managers = await getManagers();

    try
    {
        return await managers.identity.user.get(userID);
    }
    catch (error : unknown)
    {
        if(isNotFoundError(error)) { return undefined; }
        throw error;
    }
}

//----------------------------------------------------------------------------------------------------------------------

// Mount before any middleware that sets `req.user`.
export const authHelpers : RequestHandler = (req, _resp, next) =>
{
    req.isAuthenticated = function isAuthenticated(this : Request)
    {
        return this.user !== undefined;
    } as Request['isAuthenticated'];

    next();
};

export function userSession(auth : Auth) : RequestHandler
{
    return async (req, _resp, next) =>
    {
        try
        {
            // No cookie, no session: skip the lookup for health checks and anonymous asset requests.
            if(req.headers.cookie)
            {
                const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
                if(session)
                {
                    req.user = await getUser(session.user.id);
                }
            }

            next();
        }
        catch (error)
        {
            next(error);
        }
    };
}

// Copies the cookies a better-auth response sets onto the Express response.
export function forwardCookies(from : globalThis.Response, to : Response) : void
{
    const cookies = from.headers.getSetCookie();
    if(cookies.length > 0)
    {
        to.append('Set-Cookie', cookies);
    }
}

//----------------------------------------------------------------------------------------------------------------------
