//----------------------------------------------------------------------------------------------------------------------
// Identity Manager
//----------------------------------------------------------------------------------------------------------------------
// Consolidates user and role management under a single volatility boundary.
// Changes to auth/identity requirements affect this manager.
//----------------------------------------------------------------------------------------------------------------------

// Resource Access
import type { EntityResourceAccess } from '../../resource-access/index.ts';

// Sub-Managers
import { UserSubManager } from './user.ts';
import { RoleSubManager } from './role.ts';

// Re-export sub-managers and their types
export { UserSubManager, type UserFilters } from './user.ts';
export { RoleSubManager } from './role.ts';

//----------------------------------------------------------------------------------------------------------------------

export class IdentityManager
{
    readonly user : UserSubManager;
    readonly role : RoleSubManager;

    constructor(entities : EntityResourceAccess)
    {
        this.user = new UserSubManager(entities);
        this.role = new RoleSubManager(entities);
    }
}

//----------------------------------------------------------------------------------------------------------------------
