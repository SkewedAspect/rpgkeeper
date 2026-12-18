//----------------------------------------------------------------------------------------------------------------------
// Settings
//
// Environment variables win over the config file, so a Docker deployment can change these without mounting its own
// config. A value that can't be parsed throws, whichever source it came from: a typo must not silently fall back to
// a weaker setting.
//----------------------------------------------------------------------------------------------------------------------

export type Environment = Record<string, string | undefined>;

type SettingParser<T> = (name : string, value : unknown) => T;

//----------------------------------------------------------------------------------------------------------------------

export function parseBoolean(name : string, value : unknown) : boolean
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

export function parseText(name : string, value : unknown) : string
{
    if(typeof value === 'string') { return value.trim(); }

    throw new Error(`Invalid value for ${ name }: it was read as a ${ typeof value }, not text. Quote it.`);
}

// An empty environment variable counts as unset: compose files pass one through whenever the host hasn't defined it.
export function getSetting<T>(
    parse : SettingParser<T>,
    envName : string,
    env : Environment,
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
