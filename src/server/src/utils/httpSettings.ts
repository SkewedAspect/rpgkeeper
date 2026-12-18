//----------------------------------------------------------------------------------------------------------------------
// HTTP Settings
//----------------------------------------------------------------------------------------------------------------------

// Interfaces
import type { HTTPConfig } from '../interfaces/config.ts';

// Utils
import { type Environment, getSetting, parseBoolean } from './settings.ts';

//----------------------------------------------------------------------------------------------------------------------

export interface HTTPSettings
{
    trustProxy : number;
    useSecureCookie : boolean | 'auto';
    useSecureHeaders : boolean;
}

// What a config file actually holds is only known at runtime, and `secure` is the key `useSecureCookie` replaced.
type RawHTTPConfig = { [Key in keyof HTTPConfig] ?: unknown } & { secure ?: unknown };

const HOP_COUNT_PATTERN = /^\d+$/;

//----------------------------------------------------------------------------------------------------------------------

function parseSecureCookie(name : string, value : unknown) : boolean | 'auto'
{
    if(typeof value === 'string' && value.trim().toLowerCase() === 'auto') { return 'auto'; }

    try
    {
        return parseBoolean(name, value);
    }
    catch
    {
        throw new Error(`Invalid value for ${ name }: '${ value }'. Expected 'true', 'false' or 'auto'.`);
    }
}

function parseHopCount(name : string, value : unknown) : number
{
    if(typeof value === 'number' && Number.isInteger(value) && value >= 0) { return value; }
    if(typeof value === 'string' && HOP_COUNT_PATTERN.test(value.trim())) { return Number(value.trim()); }

    throw new Error(`Invalid value for ${ name }: '${ value }'. Expected a whole number of proxies, 0 or more.`);
}

//----------------------------------------------------------------------------------------------------------------------

export function buildHTTPSettings(config : RawHTTPConfig, env : Environment) : HTTPSettings
{
    if(config.secure !== undefined)
    {
        throw new Error('The http.secure setting has been replaced by http.useSecureCookie. Remove http.secure.');
    }

    return {
        trustProxy: getSetting(parseHopCount, 'TRUST_PROXY', env, 'http.trustProxy', config.trustProxy, 0),
        useSecureCookie: getSetting(
            parseSecureCookie,
            'USE_SECURE_COOKIE',
            env,
            'http.useSecureCookie',
            config.useSecureCookie,
            'auto'
        ),
        useSecureHeaders: getSetting(
            parseBoolean,
            'USE_SECURE_HEADERS',
            env,
            'http.useSecureHeaders',
            config.useSecureHeaders,
            true
        ),
    };
}

//----------------------------------------------------------------------------------------------------------------------
