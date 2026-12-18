//----------------------------------------------------------------------------------------------------------------------
// Sign-in Methods
//
// Which providers the signed-in user's account is linked to, and whether it has a password. A user can link each
// provider once.
//----------------------------------------------------------------------------------------------------------------------

// Models
import { type AuthProvider, PASSWORD_METHOD_ID, type SignInMethod } from '@rpgk/core/models/user';

// Auth
import {
    ACCOUNT_PAGE_PATH,
    getAuth,
    getEnabledProviders,
    getKnownProviders,
    getSignInOptions,
} from './betterAuth.ts';

//----------------------------------------------------------------------------------------------------------------------

interface LinkedAccount
{
    id : string;
    providerId : string;
    createdAt : Date;
}

const PASSWORD_METHOD : AuthProvider = { id: PASSWORD_METHOD_ID, name: 'Password' };

//----------------------------------------------------------------------------------------------------------------------

async function getLinkedAccounts(headers : Headers) : Promise<LinkedAccount[]>
{
    return getAuth().api.listUserAccounts({ headers });
}

function isEnabled(providerID : string) : boolean
{
    if(providerID === PASSWORD_METHOD_ID) { return getSignInOptions().local !== undefined; }

    return getEnabledProviders().some(({ id }) => id === providerID);
}

// A method that's switched off can't sign anyone in, so it doesn't count as another way in.
function hasOtherWayIn(accounts : LinkedAccount[], providerID : string) : boolean
{
    return accounts.some(({ providerId }) => providerId !== providerID && isEnabled(providerId));
}

function buildFailure(status : number, code : string, message : string) : Response
{
    return Response.json({ code, message }, { status });
}

//----------------------------------------------------------------------------------------------------------------------

export async function listSignInMethods(headers : Headers) : Promise<SignInMethod[]>
{
    const accounts = await getLinkedAccounts(headers);

    return [ ...getKnownProviders(), PASSWORD_METHOD ]
        .map((provider) => ({ provider, account: accounts.find(({ providerId }) => providerId === provider.id) }))
        .filter(({ provider, account }) => account !== undefined || isEnabled(provider.id))
        .map(({ provider, account }) => ({
            ...provider,
            linkedOn: account?.createdAt.toISOString(),
            canUnlink: account !== undefined && hasOtherWayIn(accounts, provider.id),
        }));
}

/**
 * Starts linking a provider. The response holds the provider's address to send the browser to, and the cookies it
 * needs to have when it comes back.
 */
export async function startLink(headers : Headers, providerID : string) : Promise<Response>
{
    const provider = getEnabledProviders().find(({ id }) => id === providerID);
    if(!provider)
    {
        return buildFailure(404, 'PROVIDER_NOT_FOUND', `'${ providerID }' is not available.`);
    }

    const accounts = await getLinkedAccounts(headers);
    if(accounts.some(({ providerId }) => providerId === providerID))
    {
        return buildFailure(409, 'ALREADY_LINKED', `${ provider.name } is already linked.`);
    }

    return getAuth().api.linkSocialAccount({
        body: {
            provider: provider.id,
            callbackURL: ACCOUNT_PAGE_PATH,
            errorCallbackURL: ACCOUNT_PAGE_PATH,
            disableRedirect: true,
        },
        headers,
        asResponse: true,
    });
}

export async function unlink(headers : Headers, providerID : string) : Promise<Response>
{
    const accounts = await getLinkedAccounts(headers);
    const account = accounts.find(({ providerId }) => providerId === providerID);
    if(!account)
    {
        return buildFailure(404, 'NOT_LINKED', `'${ providerID }' is not linked.`);
    }

    if(!hasOtherWayIn(accounts, providerID))
    {
        return buildFailure(409, 'LAST_SIGN_IN_METHOD', 'The only way to sign in can\'t be unlinked.');
    }

    return getAuth().api.unlinkAccount({ body: { accountId: account.id }, headers, asResponse: true });
}

/**
 * Sets a password, or changes the one that's there, which takes the current one. Changing it signs out every other
 * session.
 */
export async function savePassword(
    headers : Headers,
    newPassword : string,
    currentPassword ?: string
) : Promise<Response>
{
    if(!isEnabled(PASSWORD_METHOD_ID))
    {
        return buildFailure(404, 'PASSWORDS_DISABLED', 'Passwords are not available.');
    }

    const accounts = await getLinkedAccounts(headers);
    if(!accounts.some(({ providerId }) => providerId === PASSWORD_METHOD_ID))
    {
        return getAuth().api.setPassword({ body: { newPassword }, headers, asResponse: true });
    }

    if(!currentPassword)
    {
        return buildFailure(400, 'INVALID_PASSWORD', 'The current password is needed to change it.');
    }

    return getAuth().api.changePassword({
        body: { newPassword, currentPassword, revokeOtherSessions: true },
        headers,
        asResponse: true,
    });
}

//----------------------------------------------------------------------------------------------------------------------
