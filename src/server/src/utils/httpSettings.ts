//----------------------------------------------------------------------------------------------------------------------
// HTTP Settings
//
// Environment variables win over the config file, so a Docker deployment can change these without mounting its own
// config. A value that can't be parsed throws: a typo must not silently fall back to a weaker setting.
//----------------------------------------------------------------------------------------------------------------------

// Interfaces
import type { HTTPConfig } from '../interfaces/config.ts';

//----------------------------------------------------------------------------------------------------------------------

export interface HTTPSettings
{
    trustProxy : number;
    enableSecureCookie : boolean | 'auto';
    enableSecureHeaders : boolean;
}

type HTTPEnvironment = Record<string, string | undefined>;

//----------------------------------------------------------------------------------------------------------------------

function parseBoolean(name : string, value : string) : boolean
{
    const normalized = value.trim().toLowerCase();
    if(normalized === 'true') { return true; }
    if(normalized === 'false') { return false; }

    throw new Error(`Invalid value for ${ name }: '${ value }'. Expected 'true' or 'false'.`);
}

function parseSecureCookie(name : string, value : string) : boolean | 'auto'
{
    if(value.trim().toLowerCase() === 'auto') { return 'auto'; }

    try
    {
        return parseBoolean(name, value);
    }
    catch
    {
        throw new Error(`Invalid value for ${ name }: '${ value }'. Expected 'true', 'false' or 'auto'.`);
    }
}

function parseHopCount(name : string, value : string | number) : number
{
    const hops = typeof value === 'number' ? value : Number(value.trim() || NaN);
    if(!Number.isInteger(hops) || hops < 0)
    {
        throw new Error(`Invalid value for ${ name }: '${ value }'. Expected a whole number of proxies, 0 or more.`);
    }

    return hops;
}

//----------------------------------------------------------------------------------------------------------------------

export function buildHTTPSettings(config : HTTPConfig, env : HTTPEnvironment) : HTTPSettings
{
    const { TRUST_PROXY, ENABLE_SECURE_COOKIE, ENABLE_SECURE_HEADERS } = env;

    return {
        trustProxy: parseHopCount(
            TRUST_PROXY === undefined ? 'http.trustProxy' : 'TRUST_PROXY',
            TRUST_PROXY ?? config.trustProxy ?? 0
        ),
        enableSecureCookie: ENABLE_SECURE_COOKIE === undefined
            ? config.enableSecureCookie ?? 'auto'
            : parseSecureCookie('ENABLE_SECURE_COOKIE', ENABLE_SECURE_COOKIE),
        enableSecureHeaders: ENABLE_SECURE_HEADERS === undefined
            ? config.enableSecureHeaders ?? true
            : parseBoolean('ENABLE_SECURE_HEADERS', ENABLE_SECURE_HEADERS),
    };
}

//----------------------------------------------------------------------------------------------------------------------
