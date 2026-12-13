//----------------------------------------------------------------------------------------------------------------------
// Role Resource Access
//----------------------------------------------------------------------------------------------------------------------

import type { Knex } from 'knex';

// Models
import type { Role } from '@rpgk/core/models/role';

// Transforms
import * as RoleTransforms from '../transforms/role.ts';

//----------------------------------------------------------------------------------------------------------------------

export class RoleResourceAccess
{
    private db : Knex;

    constructor(db : Knex)
    {
        this.db = db;
    }

    //------------------------------------------------------------------------------------------------------------------

    async list() : Promise<Role[]>
    {
        return (await this.db('role as r').select('r.role_id as id', 'r.name', 'r.permissions'))
            .map(RoleTransforms.fromDB);
    }

    async getForUser(userID : string) : Promise<string[]>
    {
        const roles = await this.db('user as ac')
            .select('r.name as name', 'r.role_id as id')
            .join('user_role as ar', 'ac.user_id', '=', 'ar.user_id')
            .join('role as r', 'ar.role_id', '=', 'r.role_id')
            .where({
                'ac.user_id': userID,
            });

        return roles.map((role) => role.name);
    }

    async getByName(name : string) : Promise<Role | undefined>
    {
        const role = await this.db('role')
            .select('role_id', 'name', 'permissions')
            .where({ name })
            .first();

        return role ? RoleTransforms.fromDB(role) : undefined;
    }

    async addRoleToUser(userID : string, roleID : number) : Promise<void>
    {
        // Use INSERT OR IGNORE to handle duplicates gracefully
        await this.db('user_role')
            .insert({ user_id: userID, role_id: roleID })
            .onConflict([ 'user_id', 'role_id' ])
            .ignore();
    }
}

//----------------------------------------------------------------------------------------------------------------------
