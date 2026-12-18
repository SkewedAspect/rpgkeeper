//----------------------------------------------------------------------------------------------------------------------
// AuthResourceAccess
//----------------------------------------------------------------------------------------------------------------------

import axios from 'axios';

// Models
import type { SignInMethod, SignInOptions, User } from '@rpgk/core';

//----------------------------------------------------------------------------------------------------------------------

class AuthResourceAccess
{
    _buildModel(user : User) : User
    {
        return {
            ...user,
            name: (user.name || user.email) ?? 'Unknown',
        };
    }

    async getCurrentUser() : Promise<User | null>
    {
        try
        {
            // Nobody being signed in isn't an error: the response is just empty.
            const { data } = await axios.get('/auth/user', { withCredentials: true });
            return data ? this._buildModel(data) : null;
        }
        catch (_error)
        {
            return null;
        }
    }

    async getSignInOptions() : Promise<SignInOptions>
    {
        const { data } = await axios.get('/auth/options');
        return data;
    }

    async signIn(email : string, password : string) : Promise<void>
    {
        await axios.post('/auth/sign-in/email', { email, password });
    }

    /** Makes an account, and returns whether that also signed in to it. */
    async signUp(name : string, email : string, password : string) : Promise<boolean>
    {
        const { data } = await axios.post('/auth/sign-up/email', { name, email, password });
        return !!data.token;
    }

    async requestPasswordReset(email : string) : Promise<void>
    {
        await axios.post('/auth/request-password-reset', { email });
    }

    async resetPassword(token : string, newPassword : string) : Promise<void>
    {
        await axios.post('/auth/reset-password', { token, newPassword });
    }

    async savePassword(newPassword : string, currentPassword ?: string) : Promise<void>
    {
        await axios.put('/auth/password', { newPassword, currentPassword });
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
