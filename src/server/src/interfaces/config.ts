//----------------------------------------------------------------------------------------------------------------------
// Configuration Interfaces
//----------------------------------------------------------------------------------------------------------------------

import { type Knex } from 'knex';

//----------------------------------------------------------------------------------------------------------------------

export interface OAuthProviderConfig
{
    clientID : string;
    clientSecret : string;
}

export interface AuthConfig
{
    // `session.secret` signs better-auth's cookies. The name is from the express-session days and is kept so existing
    // deployments don't have to change their configuration.
    session : {
        secret : string;
    },

    // Auth Providers. Each is switched on by setting both of its values.
    google ?: OAuthProviderConfig;
    discord ?: OAuthProviderConfig;
}

export interface HTTPConfig
{
    host ?: string;
    port : number;
    trustProxy ?: number;
    useSecureCookie ?: boolean | 'auto';
    useSecureHeaders ?: boolean;
}

export interface DatabaseConfig extends Knex.Config
{
    traceQueries ?: boolean;
}

export interface ServerConfig
{
    auth : AuthConfig;
    http : HTTPConfig;
    database : DatabaseConfig
}

//----------------------------------------------------------------------------------------------------------------------
