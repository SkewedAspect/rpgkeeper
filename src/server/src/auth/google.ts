//----------------------------------------------------------------------------------------------------------------------
// Google Authentication Support
//----------------------------------------------------------------------------------------------------------------------

import type { Express } from 'express';
import passport from 'passport';
import { Strategy as GoogleStrategy, type Profile, type VerifyCallback } from 'passport-google-oauth20';
import logging from '@strata-js/util-logging';

// We just need to import this somewhere; here makes sense.
import './serialization.ts';

// Interfaces
import type { ServerConfig } from '../interfaces/config.ts';

// Managers
import { getManagers } from '../managers/index.ts';

// Utils
import { getRoleIDsForEmail } from '../utils/autoRoles.ts';
import { getDB } from '../utils/database.ts';

//----------------------------------------------------------------------------------------------------------------------

const logger = logging.getLogger('googleAuth');

//----------------------------------------------------------------------------------------------------------------------

export default {
    initialize(serverConfig : ServerConfig, app : Express, devMode = false) : void
    {
        const config = serverConfig.auth.google;
        if(!config)
        {
            throw new Error('Google auth configuration is missing');
        }

        const domain = devMode ? `http://localhost:${ serverConfig.http.port }` : process.env['DOMAIN'];
        const callbackURL = `${ domain }/auth/google/redirect`;

        // Build Strategy
        passport.use(new GoogleStrategy(
            {
                clientID: config.clientID,
                clientSecret: config.clientSecret,
                callbackURL,
                scope: [ 'profile', 'email' ],
                state: true,
            },
            async (_accessToken : string, _refreshToken : string, profile : Profile, done : VerifyCallback) =>
            {
                try
                {
                    const managers = await getManagers();

                    // TODO: Maybe support more than the first email?
                    const email = profile.emails?.[0]?.value;
                    if(!email)
                    {
                        throw new Error('No email found in Google profile');
                    }
                    const photo = profile.photos?.[0]?.value;

                    let user;
                    try { user = await managers.identity.user.getByEmail(email); }
                    catch (error : unknown)
                    {
                        const err = error as Error & { code ?: string };
                        if(err.code === 'ERR_NOT_FOUND')
                        {
                            user = null;
                        }
                        else
                        {
                            logger.error(`Encountered error during authentication:\n${ err.stack }`, err);
                            done(err);
                        }
                    }

                    if(user)
                    {
                        user = await managers.identity.user.update(user.id, {
                            name: user.name ?? profile.displayName ?? email.split('@')[0],
                            avatar: photo,
                        });
                    }
                    else
                    {
                        user = await managers.identity.user.add({
                            name: profile.displayName ?? email.split('@')[0],
                            avatar: photo,
                            email,
                        });

                        // Auto-assign admin/mod role if email matches environment variable
                        const roleIDs = getRoleIDsForEmail(email);
                        if(roleIDs.length > 0)
                        {
                            const db = await getDB();
                            for(const roleID of roleIDs)
                            {
                                // eslint-disable-next-line no-await-in-loop, camelcase
                                await db('user_role').insert({ user_id: user.id, role_id: roleID });
                            }
                            logger.info(`Auto-assigned roles ${ roleIDs.join(', ') } to new user: ${ email }`);

                            // Refresh user to include new roles
                            user = await managers.identity.user.get(user.id);
                        }
                    }

                    done(null, user);
                }
                catch (error : unknown)
                {
                    const err = error as Error;
                    logger.error(`Encountered error during authentication:\n${ err.stack }`, err);
                    done(err);
                }
            }
        ));

        // Authenticate
        app.get('/auth/google', passport.authenticate('google'));

        // Redirect
        app.get('/auth/google/redirect', passport.authenticate('google', {
            successReturnToOrRedirect: '/',
            failWithError: true,
        }));
    },
};

//----------------------------------------------------------------------------------------------------------------------
