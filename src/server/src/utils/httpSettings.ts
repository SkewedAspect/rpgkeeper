//----------------------------------------------------------------------------------------------------------------------
// HTTP Settings
//
// Environment variables win over the config file, so a Docker deployment can change these without mounting its own
// config. A value that can't be parsed throws, whichever source it came from: a typo must not silently fall back to
// a weaker setting.
//----------------------------------------------------------------------------------------------------------------------

// Interfaces
import type { HTTPConfig } from '../interfaces/config.ts';

//----------------------------------------------------------------------------------------------------------------------

export interface HTTPSettings
{
    trustProxy : number;
    useSecureCookie : boolean | 'auto';
    useSecureHeaders : boolean;
}

// What a config file actually holds is only known at runtime, and `secure` is the key `useSecureCookie` replaced.
type RawHTTPConfig = { [Key in keyof HTTPConfig] ?: unknown } & { secure ?: unknown };

type HTTPEnvironment = Record<string, string | undefined>;

type SettingParser<T> = (name : string, value : unknown) => T;

const HOP_COUNT_PATTERN = /^\d+$/;

//----------------------------------------------------------------------------------------------------------------------

function parseBoolean(name : string, value : unknown) : boolean
{
    if(typeof value === 'boolean') { return value; }

    if(typeof value === 'string')
    {
        const normalized = value.trim().toLowerCase();
        if(normalized === 'true') { return true; }
        if(normalized === 'false') { return false; }
    }

    throw new Error(`Invalid value for ${ name }: '${ value }'. Expected 'true' or 'false'.`);
}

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

// An empty environment variable counts as unset: compose files pass one through whenever the host hasn't defined it.
function getSetting<T>(
    parse : SettingParser<T>,
    envName : string,
    env : HTTPEnvironment,
    configName : string,
    configValue : unknown,
    fallback : T
) : T
{
    const envValue = env[envName]?.trim();
    if(envValue) { return parse(envName, envValue); }

    if(configValue !== undefined && configValue !== null) { return parse(configName, configValue); }

    return fallback;
}

//----------------------------------------------------------------------------------------------------------------------

export function buildHTTPSettings(config : RawHTTPConfig, env : HTTPEnvironment) : HTTPSettings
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
