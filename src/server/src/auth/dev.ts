//----------------------------------------------------------------------------------------------------------------------
// Dev Authentication Support - FOR TESTING ONLY
//----------------------------------------------------------------------------------------------------------------------
//
// This module provides a simple authentication endpoint for E2E testing.
// It should NEVER be enabled in production.
//
//----------------------------------------------------------------------------------------------------------------------

import type { Express, Response } from 'express';
import type { TestHelpers } from 'better-auth/plugins';
import logging from '@strata-js/util-logging';

// Managers
import { type ManagerAccess, getManagers } from '../managers/index.ts';

// Auth
import { getAuth } from './betterAuth.ts';

// Models
import type { User } from '@rpgk/core';

//----------------------------------------------------------------------------------------------------------------------

const logger = logging.getLogger('devAuth');

const TEST_USER_EMAIL = 'e2e-test@rpgkeeper.local';
const ADMIN_USER_EMAIL = 'e2e-admin@rpgkeeper.local';

const SAME_SITE = { Lax: 'lax', Strict: 'strict', None: 'none' } as const;

//----------------------------------------------------------------------------------------------------------------------
// Helpers
//----------------------------------------------------------------------------------------------------------------------

function isNotFoundError(error : unknown) : boolean
{
    return (error as Error & { code ?: string }).code === 'ERR_NOT_FOUND';
}

async function getOrCreateUser(
    managers : ManagerAccess,
    email : string,
    name : string
) : Promise<User>
{
    try
    {
        return await managers.identity.user.getByEmail(email);
    }
    catch (error : unknown)
    {
        if(!isNotFoundError(error))
        {
            throw error;
        }
    }

    const user = await managers.identity.user.add({ name, email, avatar: '' });
    logger.info(`Created test user: ${ user.id }`);
    return user;
}

// The test-utils plugin is only loaded in dev mode, so its helpers aren't on the context's type.
async function getTestHelpers() : Promise<TestHelpers>
{
    const context = await getAuth().$context as { test ?: TestHelpers };
    if(!context.test)
    {
        throw new Error('Dev logins need the better-auth test-utils plugin, which is only loaded in dev mode.');
    }

    return context.test;
}

async function loginAndRespond(res : Response, user : User, label : string) : Promise<void>
{
    const test = await getTestHelpers();
    const { cookies } = await test.login({ userId: user.id });

    for(const cookie of cookies)
    {
        res.cookie(cookie.name, cookie.value, {
            path: cookie.path,
            httpOnly: cookie.httpOnly,
            secure: cookie.secure,
            sameSite: cookie.sameSite === undefined ? undefined : SAME_SITE[cookie.sameSite],
            expires: cookie.expires === undefined ? undefined : new Date(cookie.expires * 1000),
        });
    }

    logger.info(`${ label } logged in: ${ user.id }`);
    res.json(user);
}

//----------------------------------------------------------------------------------------------------------------------

export default {
    initialize(app : Express) : void
    {
        logger.warn('DEV AUTH ENABLED - This should never be used in production!');

        // Dev login endpoint - creates or retrieves a test user and logs them in
        app.post('/auth/dev/login', async(_req, res) =>
        {
            try
            {
                const managers = await getManagers();
                const user = await getOrCreateUser(managers, TEST_USER_EMAIL, 'E2E Test User');
                await loginAndRespond(res, user, 'test user');
            }
            catch (error)
            {
                logger.error('Dev auth error:', error);
                res.status(500).json({ error: 'Authentication failed' });
            }
        });

        // Dev admin login endpoint - creates or retrieves a test admin user
        app.post('/auth/dev/admin-login', async(_req, res) =>
        {
            try
            {
                const managers = await getManagers();
                let user = await getOrCreateUser(managers, ADMIN_USER_EMAIL, 'E2E Admin User');

                // Ensure user has admin permissions
                const groups = user.groups ?? [];
                if(!groups.includes('Admins'))
                {
                    user = await managers.identity.user.grantRole(user.id, 'Admins');
                    logger.info(`Granted admin permissions to: ${ user.id }`);
                }

                await loginAndRespond(res, user, 'admin test user');
            }
            catch (error)
            {
                logger.error('Dev admin auth error:', error);
                res.status(500).json({ error: 'Admin authentication failed' });
            }
        });
    },
};

//----------------------------------------------------------------------------------------------------------------------
