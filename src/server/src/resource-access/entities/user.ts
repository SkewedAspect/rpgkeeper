//----------------------------------------------------------------------------------------------------------------------
// User Resource Access
//----------------------------------------------------------------------------------------------------------------------

import type { Knex } from 'knex';

// Models
import type { NewUser, User } from '@rpgk/core/models/user';

// Transforms
import * as UserTransforms from '../transforms/user.ts';

// Utils
import { shortID } from '../../utils/misc.ts';

// Errors
import { MultipleResultsError, NotFoundError } from '../../errors.ts';

//----------------------------------------------------------------------------------------------------------------------

export interface UserFilters
{
    id ?: string | string[];
    email ?: string | string[];
    name ?: string | string[];
}

//----------------------------------------------------------------------------------------------------------------------

// Addresses are stored lower-case, so one address is always one user.
function normalizeEmail(email : string) : string
{
    return email.trim().toLowerCase();
}

//----------------------------------------------------------------------------------------------------------------------

export class UserResourceAccess
{
    private db : Knex;

    constructor(db : Knex)
    {
        this.db = db;
    }

    //------------------------------------------------------------------------------------------------------------------

    async list(filters : UserFilters = {}) : Promise<User[]>
    {
        const query = this.db('user')
            .select(
                'id',
                'email',
                'name',
                'avatar',
                'permissions',
                'settings'
            );

        if(filters.id)
        {
            if(Array.isArray(filters.id))
            {
                query.whereIn('id', filters.id);
            }
            else
            {
                query.where({ id: filters.id });
            }
        }

        if(filters.email)
        {
            if(Array.isArray(filters.email))
            {
                query.whereIn('email', filters.email.map(normalizeEmail));
            }
            else
            {
                query.where({ email: normalizeEmail(filters.email) });
            }
        }

        if(filters.name)
        {
            if(Array.isArray(filters.name))
            {
                query.whereIn('name', filters.name);
            }
            else
            {
                query.where({ name: filters.name });
            }
        }

        return (await query).map(UserTransforms.fromDB);
    }

    async get(userID : string) : Promise<User>
    {
        const users = await this.db('user')
            .select(
                'id',
                'email',
                'name',
                'avatar',
                'permissions',
                'settings'
            )
            .where({ id: userID });

        if(users.length > 1)
        {
            throw new MultipleResultsError('user');
        }
        else if(users.length === 0)
        {
            throw new NotFoundError(`No user record found for user '${ userID }'.`);
        }
        else
        {
            return UserTransforms.fromDB(users[0]);
        }
    }

    async getByEmail(email : string) : Promise<User>
    {
        const users = await this.db('user')
            .select(
                'id',
                'email',
                'name',
                'avatar',
                'permissions',
                'settings'
            )
            .where({ email: normalizeEmail(email) });

        if(users.length > 1)
        {
            throw new MultipleResultsError('user');
        }
        else if(users.length === 0)
        {
            throw new NotFoundError(`No user record found with email '${ email }'.`);
        }
        else
        {
            return UserTransforms.fromDB(users[0]);
        }
    }

    async add(newUser : NewUser) : Promise<string>
    {
        const email = normalizeEmail(newUser.email);
        const user = UserTransforms.toDB({
            ...newUser,
            id: shortID(),
            email,
            name: newUser.name || email.split('@')[0],
        });

        // Every way of creating a user today is a provider that has verified the address, or a dev login.
        const now = new Date().toISOString();
        await this.db('user')
            .insert({ ...user, email_verified: true, created: now, updated: now });

        return user.id;
    }

    async update(userID : string, userUpdate : Partial<User>) : Promise<void>
    {
        // Get the current user
        const user = await this.get(userID);

        // Mix the current user with the allowed updates.
        const allowedUpdate = {
            ...user,
            name: userUpdate.name ?? user.name,
            avatar: userUpdate.avatar ?? user.avatar,
            settings: userUpdate.settings ?? user.settings ?? { colorMode: 'auto' },
        };

        // Update the database
        await this.db('user')
            .update({ ...UserTransforms.toDB(allowedUpdate), updated: new Date().toISOString() })
            .where({ id: userID });
    }

    async remove(userID : string) : Promise<{ status : 'ok' }>
    {
        await this.db('user')
            .where({ id: userID })
            .delete();

        return { status: 'ok' };
    }
}

//----------------------------------------------------------------------------------------------------------------------
