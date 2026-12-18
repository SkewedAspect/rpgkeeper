//----------------------------------------------------------------------------------------------------------------------
// Mail Settings
//----------------------------------------------------------------------------------------------------------------------

// Interfaces
import type { MailConfig } from '../interfaces/config.ts';

// Utils
import { type Environment, getSetting, parseText } from './settings.ts';

//----------------------------------------------------------------------------------------------------------------------

export interface MailSettings
{
    host : string;
    port : number;
    from : string;
    auth ?: { user : string, pass : string };
}

// What a config file actually holds is only known at runtime.
type RawMailConfig = { [Key in keyof MailConfig] ?: unknown };

const DEFAULT_PORT = 587;
const MAX_PORT = 65535;

//----------------------------------------------------------------------------------------------------------------------

function parsePort(name : string, value : unknown) : number
{
    const port = typeof value === 'string' && value.trim() ? Number(value) : value;
    if(typeof port === 'number' && Number.isInteger(port) && port > 0 && port <= MAX_PORT) { return port; }

    throw new Error(`Invalid value for ${ name }: '${ value }'. Expected a port number.`);
}

//----------------------------------------------------------------------------------------------------------------------

/**
 * Works out how to send mail. Returns nothing when no server is set, which is a supported way to run. Settings that
 * are only half there throw instead: whoever wrote them expects mail to be sent.
 */
export function buildMailSettings(config : RawMailConfig = {}, env : Environment) : MailSettings | undefined
{
    const host = getSetting(parseText, 'SMTP_HOST', env, 'mail.host', config.host, '');
    if(!host) { return undefined; }

    const user = getSetting(parseText, 'SMTP_USER', env, 'mail.user', config.user, '');
    const pass = getSetting(parseText, 'SMTP_PASSWORD', env, 'mail.password', config.password, '');
    if(Boolean(user) !== Boolean(pass))
    {
        throw new Error('Mail needs both SMTP_USER and SMTP_PASSWORD, or neither.');
    }

    const from = getSetting(parseText, 'MAIL_FROM', env, 'mail.from', config.from, user);
    if(!from.includes('@'))
    {
        throw new Error('Mail needs an address to send from. Set MAIL_FROM.');
    }

    return {
        host,
        port: getSetting(parsePort, 'SMTP_PORT', env, 'mail.port', config.port, DEFAULT_PORT),
        from,
        auth: user ? { user, pass } : undefined,
    };
}

//----------------------------------------------------------------------------------------------------------------------
