//----------------------------------------------------------------------------------------------------------------------
// AuthManager
//----------------------------------------------------------------------------------------------------------------------

// Models
import type { User } from '@rpgk/core';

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

    async signOut() : Promise<void>
    {
        await authRA.signOut();

        // Normally we'd have to update the store, but we just reload the whole page.
        window.location.reload();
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
