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

//----------------------------------------------------------------------------------------------------------------------
