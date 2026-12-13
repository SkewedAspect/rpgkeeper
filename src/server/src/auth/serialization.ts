//----------------------------------------------------------------------------------------------------------------------
// Handles user serialization/deserialization
//----------------------------------------------------------------------------------------------------------------------

import passport from 'passport';

// Managers
import { getManagers } from '../managers/index.ts';

// Models
import type { User } from '@rpgk/core/models/user';

//----------------------------------------------------------------------------------------------------------------------

passport.serializeUser(({ id } : User, done) =>
{
    done(null, id);
});

passport.deserializeUser(async(id : string, done) =>
{
    try
    {
        const managers = await getManagers();
        const user = await managers.identity.user.get(id);
        done(null, user);
    }
    catch (error)
    {
        done(error);
    }
});

//----------------------------------------------------------------------------------------------------------------------
