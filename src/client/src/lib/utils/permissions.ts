//----------------------------------------------------------------------------------------------------------------------
// Permissions Utility
//----------------------------------------------------------------------------------------------------------------------

import type { User } from '@rpgk/core';

//----------------------------------------------------------------------------------------------------------------------

/**
 * Check if a user has a specific group membership.
 */
export function hasGroup(user : User | null | undefined, groupName : string) : boolean
{
    if(!user)
    {
        return false;
    }

    return user.groups?.includes(groupName) ?? false;
}

/**
 * Check if a user has a specific permission.
 */
export function hasPerm(user : User | null | undefined, permission : string) : boolean
{
    if(!user)
    {
        return false;
    }

    // Check for wildcard permission
    if(user.permissions?.includes('*/*'))
    {
        return true;
    }

    return user.permissions?.includes(permission) ?? false;
}

/**
 * Check if a user is an admin.
 */
export function isAdmin(user : User | null | undefined) : boolean
{
    return hasGroup(user, 'Admins');
}

//----------------------------------------------------------------------------------------------------------------------
