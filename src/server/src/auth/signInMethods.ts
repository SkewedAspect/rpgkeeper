//----------------------------------------------------------------------------------------------------------------------
// Sign-in Methods
//
// Which providers the signed-in user's account is linked to. A user can link each provider once.
//----------------------------------------------------------------------------------------------------------------------

// Models
import type { SignInMethod } from '@rpgk/core/models/user';

// Auth
import { ACCOUNT_PAGE_PATH, getAuth, getEnabledProviders, getKnownProviders } from './betterAuth.ts';

//----------------------------------------------------------------------------------------------------------------------

interface LinkedAccount
{
    id : string;
    providerId : string;
    createdAt : Date;
}

//----------------------------------------------------------------------------------------------------------------------

async function getLinkedAccounts(headers : Headers) : Promise<LinkedAccount[]>
{
    return getAuth().api.listUserAccounts({ headers });
}

function isEnabled(providerID : string) : boolean
{
    return getEnabledProviders().some(({ id }) => id === providerID);
}

// A linked provider that's switched off can't sign anyone in, so it doesn't count as another way in.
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

    return getKnownProviders()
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

//----------------------------------------------------------------------------------------------------------------------
