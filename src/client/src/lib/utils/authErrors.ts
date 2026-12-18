//----------------------------------------------------------------------------------------------------------------------
// Auth Errors
//----------------------------------------------------------------------------------------------------------------------

import axios from 'axios';

import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '@rpgk/core';

//----------------------------------------------------------------------------------------------------------------------

/** What to tell someone about a failed request: next to the field it concerns, or above the form. */
export interface AuthErrors
{
    form ?: string;
    email ?: string;
    currentPassword ?: string;
    newPassword ?: string;
}

const ERRORS = new Map<string, AuthErrors>([
    [ 'INVALID_EMAIL_OR_PASSWORD', { form: 'That email address and password don\'t match an account.' } ],
    [ 'EMAIL_NOT_VERIFIED', { form: 'Verify your email address first. We\'ve sent you a new link.' } ],
    [ 'INVALID_EMAIL', { email: 'That doesn\'t look like an email address.' } ],
    [
        'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
        { email: 'An account with that email address already exists. Sign in instead.' },
    ],
    [ 'PASSWORD_TOO_SHORT', { newPassword: `Your password needs at least ${ MIN_PASSWORD_LENGTH } characters.` } ],
    [ 'PASSWORD_TOO_LONG', { newPassword: `Your password can have at most ${ MAX_PASSWORD_LENGTH } characters.` } ],
    [ 'INVALID_PASSWORD', { currentPassword: 'Your current password isn\'t right.' } ],
    [ 'INVALID_TOKEN', { form: 'That link has expired or has already been used. Ask for a new one.' } ],
    [ 'TOO_MANY_ATTEMPTS', { form: 'Too many attempts. Wait 15 minutes, then try again.' } ],
]);

const DEFAULT_ERRORS : AuthErrors = { form: 'Something went wrong. Please try again.' };

//----------------------------------------------------------------------------------------------------------------------

/** Explains a failed sign-in, sign-up or password request. */
export function getAuthErrors(error : unknown) : AuthErrors
{
    if(!axios.isAxiosError(error)) { return DEFAULT_ERRORS; }
    if(!error.response) { return { form: 'The server can\'t be reached. Check your connection, then try again.' }; }

    return ERRORS.get(error.response.data?.code) ?? DEFAULT_ERRORS;
}

//----------------------------------------------------------------------------------------------------------------------
