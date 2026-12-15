//----------------------------------------------------------------------------------------------------------------------
// AuthResourceAccess
//----------------------------------------------------------------------------------------------------------------------

import axios from 'axios';

// Models
import type { User } from '@rpgk/core';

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
