//----------------------------------------------------------------------------------------------------------------------
// Auth Messages
//
// Anyone can make these arrive in a stranger's inbox, so nothing the requester typed goes in them. That includes the
// account's name.
//----------------------------------------------------------------------------------------------------------------------

// Resource Access
import type { MailMessage } from '../resource-access/mail.ts';

//----------------------------------------------------------------------------------------------------------------------

export function buildVerificationMessage(to : string, url : string) : MailMessage
{
    return {
        to,
        subject: 'Verify your email address for RPGKeeper',
        text: [
            'Someone made an RPGKeeper account with this email address. If it was you, open this link to verify it:',
            url,
            'The link works for one hour. If it wasn\'t you, ignore this message: the account can\'t be used until the '
                + 'address is verified.',
        ].join('\n\n'),
    };
}

export function buildPasswordResetMessage(to : string, url : string) : MailMessage
{
    return {
        to,
        subject: 'Reset your RPGKeeper password',
        text: [
            'Someone asked to reset the password for your RPGKeeper account. If it was you, open this link to choose '
                + 'a new one:',
            url,
            'The link works for one hour. If it wasn\'t you, ignore this message and nothing will change.',
        ].join('\n\n'),
    };
}

export function buildExistingAccountMessage(to : string, loginURL : string, resetURL : string) : MailMessage
{
    return {
        to,
        subject: 'You already have an RPGKeeper account',
        text: [
            'Someone tried to make an RPGKeeper account with this email address, but it already has one. If it was '
                + 'you, sign in here:',
            loginURL,
            'If you don\'t have a password or don\'t remember it, you can set a new one:',
            resetURL,
            'If it wasn\'t you, ignore this message.',
        ].join('\n\n'),
    };
}

//----------------------------------------------------------------------------------------------------------------------
