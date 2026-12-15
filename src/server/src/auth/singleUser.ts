//----------------------------------------------------------------------------------------------------------------------
// Single User Authentication Support
//----------------------------------------------------------------------------------------------------------------------
//
// This module provides automatic authentication for single-user Docker deployments.
// It creates a default user and automatically authenticates all requests.
//
// WARNING: This mode has NO authentication security and should ONLY be used for
// personal, single-user deployments where the container is not exposed to the internet.
//
//----------------------------------------------------------------------------------------------------------------------

import type { Express, NextFunction, Request, Response } from 'express';
import logging from '@strata-js/util-logging';

// Managers
import { getManagers } from '../managers/index.ts';

//----------------------------------------------------------------------------------------------------------------------

const logger = logging.getLogger('singleUserAuth');

// Single user email
const SINGLE_USER_EMAIL = 'user@rpgkeeper.local';
const SINGLE_USER_NAME = 'RPGKeeper User';

//----------------------------------------------------------------------------------------------------------------------

let singleUser : { id : string; email : string; name ?: string; avatar ?: string } | null = null;
let isInitializing = false;

//----------------------------------------------------------------------------------------------------------------------

async function ensureSingleUser() : Promise<void>
{
    if(singleUser)
    {
        return;
    }

    // Prevent concurrent initialization
    if(isInitializing)
    {
        // Wait for initialization to complete
        while(isInitializing)
        {
            // eslint-disable-next-line no-await-in-loop
            await new Promise((resolve) => setTimeout(resolve, 10));
        }
        return;
    }

    isInitializing = true;

    try
    {
        const managers = await getManagers();

        // Try to get existing user
        try
        {
            singleUser = await managers.identity.user.getByEmail(SINGLE_USER_EMAIL);
            logger.info(`Using existing single user: ${ singleUser.id }`);
        }
        catch (error : unknown)
        {
            const err = error as Error & { code ?: string };
            if(err.code !== 'ERR_NOT_FOUND')
            {
                throw err;
            }

            // Create user if it doesn't exist
            singleUser = await managers.identity.user.add({
                name: SINGLE_USER_NAME,
                email: SINGLE_USER_EMAIL,
                avatar: '',
            });
            logger.info(`Created single user: ${ singleUser.id }`);
        }
    }
    finally
    {
        isInitializing = false;
    }
}

//----------------------------------------------------------------------------------------------------------------------

// Every request is the single user. There is no session to create or look up, which is the point of this mode.
async function singleUserMiddleware(req : Request, _res : Response, next : NextFunction) : Promise<void>
{
    try
    {
        await ensureSingleUser();

        if(singleUser)
        {
            // Read fresh each time, so changes to settings and roles show up without a restart.
            const managers = await getManagers();
            req.user = await managers.identity.user.get(singleUser.id);
        }

        next();
    }
    catch (error)
    {
        logger.error('Failed to load the single user:', error);
        next(error);
    }
}

//----------------------------------------------------------------------------------------------------------------------

export default {
    async initialize(app : Express) : Promise<void>
    {
        logger.warn('SINGLE USER MODE ENABLED - No authentication security!');
        logger.warn('This mode should ONLY be used for personal deployments.');

        // Create the single user
        await ensureSingleUser();

        app.use(singleUserMiddleware);
    },
};

//----------------------------------------------------------------------------------------------------------------------
