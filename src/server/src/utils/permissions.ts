//----------------------------------------------------------------------------------------------------------------------
// Permissions Util
//----------------------------------------------------------------------------------------------------------------------

import tp from 'trivialperms';

// Interfaces
import type { Role } from '@rpgk/core/models/role';

// Models
import type { User } from '@rpgk/core/models/user';

//----------------------------------------------------------------------------------------------------------------------

export async function loadRoles(roles : Role[]) : Promise<void>
{
    tp.loadGroups(roles);
}

export function hasPerm(user : User | undefined, perm : string) : boolean
{
    if(!user)
    {
        return false;
    }

    return tp.hasPerm(user, perm);
}

export function hasGroup(user : User | undefined, groupName : string) : boolean
{
    if(!user)
    {
        return false;
    }

    return tp.hasGroup(user, groupName);
}

/**
 * Whether someone may see a user's private details, which includes finding out that an email address has an account.
 * Give whichever of the user's `id` and `email` is known.
 */
export function canViewDetails(viewer : User | undefined, target : { id ?: string, email ?: string }) : boolean
{
    if(!viewer)
    {
        return false;
    }

    const isSelf = target.id === viewer.id || target.email?.toLowerCase() === viewer.email.toLowerCase();
    return isSelf || hasPerm(viewer, 'Users/canViewDetails');
}

//----------------------------------------------------------------------------------------------------------------------
