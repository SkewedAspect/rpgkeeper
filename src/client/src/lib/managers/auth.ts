//----------------------------------------------------------------------------------------------------------------------
// AuthManager
//----------------------------------------------------------------------------------------------------------------------

// Models
import type { AuthProvider, SignInMethod, User } from '@rpgk/core';

// Stores
import { useUserStore } from '../resource-access/stores/user';

// Resource Access
import authRA from '../resource-access/auth';
import permRA from '../resource-access/permissions';

//----------------------------------------------------------------------------------------------------------------------

class AuthManager
{
    //------------------------------------------------------------------------------------------------------------------
    // Properties
    //------------------------------------------------------------------------------------------------------------------

    get user() : User | null
    {
        const userStore = useUserStore();
        return userStore.user;
    }

    //------------------------------------------------------------------------------------------------------------------

    async load() : Promise<void>
    {
        const userStore = useUserStore();

        // Attempt to get the current user
        const user = await authRA.getCurrentUser();

        // Update the store
        userStore.$patch({ user, redirectToDashboard: !!user });

        // Load Roles
        await permRA.load();
    }

    //------------------------------------------------------------------------------------------------------------------
    // Public
    //------------------------------------------------------------------------------------------------------------------

    async getProviders() : Promise<AuthProvider[]>
    {
        return authRA.getProviders();
    }

    async getSignInMethods() : Promise<SignInMethod[]>
    {
        return authRA.getSignInMethods();
    }

    /** Leaves the site for the provider, which sends the browser back to the account page. */
    async linkProvider(providerID : string) : Promise<void>
    {
        window.location.assign(await authRA.startLink(providerID));
    }

    async unlinkProvider(providerID : string) : Promise<void>
    {
        await authRA.unlink(providerID);
    }

    async signOut() : Promise<void>
    {
        await authRA.signOut();

        // A full page load clears every store. It goes home because the current page may need a user.
        window.location.assign('/');
    }

    //------------------------------------------------------------------------------------------------------------------
    // API
    //------------------------------------------------------------------------------------------------------------------

    hasPerm(perm : string) : boolean
    {
        const userStore = useUserStore();

        if(userStore.user)
        {
            return permRA.hasPerm(userStore.user, perm);
        }

        return false;
    }

    async saveUser(user : User) : Promise<void>
    {
        const userStore = useUserStore();

        // Attempt to save the user
        const newUser = await authRA.save(user);

        // Update the store
        userStore.$patch({ user: newUser });
    }
}

//----------------------------------------------------------------------------------------------------------------------

export default new AuthManager();

//----------------------------------------------------------------------------------------------------------------------
