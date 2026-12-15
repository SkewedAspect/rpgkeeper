//----------------------------------------------------------------------------------------------------------------------
// AuthResourceAccess
//----------------------------------------------------------------------------------------------------------------------

import axios from 'axios';

// Models
import type { AuthProvider, SignInMethod, User } from '@rpgk/core';

//----------------------------------------------------------------------------------------------------------------------

class AuthResourceAccess
{
    _buildModel(user : User) : User
    {
        return {
            ...user,
            name: (user.name || user.email) ?? 'Unknown',
            avatar: user.avatar || `https://identicons.github.com/${ user.id.replace(/-/g, '') }.png`,
        };
    }

    async getCurrentUser() : Promise<User | null>
    {
        try
        {
            const { data } = await axios.get('/auth/user', { withCredentials: true });
            return this._buildModel(data);
        }
        catch (_error)
        {
            return null;
        }
    }

    async getProviders() : Promise<AuthProvider[]>
    {
        const { data } = await axios.get('/auth/providers');
        return data;
    }

    async getSignInMethods() : Promise<SignInMethod[]>
    {
        const { data } = await axios.get('/auth/methods');
        return data;
    }

    /** Starts linking a provider, and returns its address to send the browser to. */
    async startLink(providerID : string) : Promise<string>
    {
        const { data } = await axios.post(`/auth/methods/${ providerID }`);
        return data.url;
    }

    async unlink(providerID : string) : Promise<void>
    {
        await axios.delete(`/auth/methods/${ providerID }`);
    }

    async signOut() : Promise<void>
    {
        await axios.post('/auth/logout');
    }

    async save(user : User) : Promise<User>
    {
        const { data } = await axios.patch(`/api/users/${ user.id }`, user);
        return this._buildModel(data);
    }
}

//----------------------------------------------------------------------------------------------------------------------

export default new AuthResourceAccess();

//----------------------------------------------------------------------------------------------------------------------
