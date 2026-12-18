//----------------------------------------------------------------------------------------------------------------------
// AuthManager
//----------------------------------------------------------------------------------------------------------------------

// Models
import type { SignInMethod, SignInOptions, User } from '@rpgk/core';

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

    async getSignInOptions() : Promise<SignInOptions>
    {
        return authRA.getSignInOptions();
    }

    async signIn(email : string, password : string) : Promise<void>
    {
        await authRA.signIn(email, password);

        // A full page load fills every store for the new user, as coming back from a provider does.
        window.location.assign('/');
    }

    /** Returns whether the account is ready to use. If it isn't, its email address has to be verified first. */
    async signUp(name : string, email : string, password : string) : Promise<boolean>
    {
        const isSignedIn = await authRA.signUp(name, email, password);
        if(isSignedIn)
        {
            window.location.assign('/');
        }

        return isSignedIn;
    }

    async requestPasswordReset(email : string) : Promise<void>
    {
        await authRA.requestPasswordReset(email);
    }

    async resetPassword(token : string, newPassword : string) : Promise<void>
    {
        await authRA.resetPassword(token, newPassword);
    }

    async savePassword(newPassword : string, currentPassword ?: string) : Promise<void>
    {
        await authRA.savePassword(newPassword, currentPassword);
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
