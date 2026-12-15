//----------------------------------------------------------------------------------------------------------------------
// User Sub-Manager
//----------------------------------------------------------------------------------------------------------------------

import pMap from 'p-map';

// Models
import type { NewUser, User } from '@rpgk/core/models/user';

// Resource Access
import { type EntityResourceAccess, type UserFilters } from '../../resource-access/index.ts';

// Re-export for convenience
export type { UserFilters };

//----------------------------------------------------------------------------------------------------------------------

export class UserSubManager
{
    private entities : EntityResourceAccess;

    constructor(entities : EntityResourceAccess)
    {
        this.entities = entities;
    }

    //------------------------------------------------------------------------------------------------------------------

    async list(filters : UserFilters) : Promise<User[]>
    {
        const users = await this.entities.user.list(filters);
        return pMap(users, async (user) =>
        {
            const roles = await this.entities.role.getForUser(user.id);
            return {
                ...user,
                groups: roles,
            };
        }, { concurrency: 10 });
    }

    async get(userID : string) : Promise<User>
    {
        const user = await this.entities.user.get(userID);
        const roles = await this.entities.role.getForUser(userID);

        return {
            ...user,
            groups: roles,
        };
    }

    async getByEmail(email : string) : Promise<User>
    {
        const user = await this.entities.user.getByEmail(email);
        const roles = await this.entities.role.getForUser(user.id);

        return {
            ...user,
            groups: roles,
        };
    }

    async add(newUser : NewUser) : Promise<User>
    {
        const userID = await this.entities.user.add(newUser);
        return this.get(userID);
    }

    async update(userID : string, userUpdate : Partial<User>) : Promise<User>
    {
        await this.entities.user.update(userID, userUpdate);
        return this.get(userID);
    }

    async remove(userID : string) : Promise<{ status : 'ok' }>
    {
        return this.entities.user.remove(userID);
    }

    async grantRole(userID : string, roleName : string) : Promise<User>
    {
        const role = await this.entities.role.getByName(roleName);
        if(!role)
        {
            throw new Error(`Role not found: ${ roleName }`);
        }

        await this.entities.role.addRoleToUser(userID, role.id);
        return this.get(userID);
    }
}

//----------------------------------------------------------------------------------------------------------------------
