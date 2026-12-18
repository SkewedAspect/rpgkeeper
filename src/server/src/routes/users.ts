//----------------------------------------------------------------------------------------------------------------------
// Routes for Users
//----------------------------------------------------------------------------------------------------------------------

import express from 'express';
import logging from '@strata-js/util-logging';

// Managers
import { getManagers } from '../managers/index.ts';
import * as permsMan from '../utils/permissions.ts';

// Models
import type { User } from '@rpgk/core/models/user';

// Validation
import * as UserValidators from '../engines/validation/models/user.ts';
import { processRequest, validationErrorHandler } from '../engines/validation/express.ts';

// Utils
import { ensureAuthenticated, errorHandler, getParam } from './utils/index.ts';

//----------------------------------------------------------------------------------------------------------------------

const router = express.Router();
const logger = logging.getLogger('users router');

//----------------------------------------------------------------------------------------------------------------------

// What anyone may know about a user.
function toPublic({ id, name, avatar } : User) : Pick<User, 'id' | 'name' | 'avatar'>
{
    return { id, name, avatar };
}

//----------------------------------------------------------------------------------------------------------------------

router.get(
    '/',
    ensureAuthenticated,
    processRequest({ query: UserValidators.UserFilter }),
    async (req, resp) =>
    {
        if(!permsMan.hasPerm(req.user, 'Users/canViewDetails'))
        {
            resp.status(403)
                .json({
                    type: 'NotAuthorized',
                    message: `You are not authorized to list users.`,
                });
            return;
        }

        const managers = await getManagers();
        resp.json((await managers.identity.user.list(req.query)).map((userObj) =>
        {
            const {
                permissions,
                settings,
                groups,
                ...restUser
            } = userObj;
            return restUser;
        }));
    }
);

router.get(
    '/:userID',
    processRequest({ params: UserValidators.UpdateParams }),
    async (req, resp) =>
    {
        const managers = await getManagers();
        const user = await managers.identity.user.get(getParam(req, 'userID'));

        resp.json(permsMan.canViewDetails(req.user, user) ? user : toPublic(user));
    }
);

router.patch(
    '/:userID',
    ensureAuthenticated,
    processRequest({
        params: UserValidators.UpdateParams,
        body: UserValidators.User.partial({ id: true }),
    }),
    async (req, resp) =>
    {
        if(!req.user)
        {
            throw new Error('User not authenticated');
        }

        const managers = await getManagers();
        const user = req.user;
        const targetID = getParam(req, 'userID');

        // Ensure the user is modifying their own user, or has the right perm
        if(user.id !== targetID && !permsMan.hasPerm(user, 'Users/canModify'))
        {
            resp.status(403)
                .json({
                    type: 'NotAuthorized',
                    message: `You are not authorized to update user '${ targetID }'.`,
                });
            return;
        }

        // Update the user
        const newUser = await managers.identity.user.update(targetID, req.body);
        resp.json(permsMan.canViewDetails(user, newUser) ? newUser : toPublic(newUser));
    }
);

//----------------------------------------------------------------------------------------------------------------------
// Error Handling
//----------------------------------------------------------------------------------------------------------------------

router.use(validationErrorHandler);
router.use(errorHandler(logger));

//----------------------------------------------------------------------------------------------------------------------

export default router;

//----------------------------------------------------------------------------------------------------------------------
