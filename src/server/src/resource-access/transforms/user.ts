//----------------------------------------------------------------------------------------------------------------------
// User Database Transform
//----------------------------------------------------------------------------------------------------------------------

import type { NewUser, User } from '@rpgk/core/models/user';

//----------------------------------------------------------------------------------------------------------------------

export interface UserDBSchema
{
    user_id : string;
    email : string;
    name ?: string;
    avatar ?: string;
    permissions : string;
    settings : string;
}

//----------------------------------------------------------------------------------------------------------------------

export function toDB(user : NewUser | User) : UserDBSchema
{
    // Cast to User to handle `id` correctly
    const { id, groups, ...rest } = user as User;
    return {
        ...rest,
        user_id: id,
        permissions: JSON.stringify(user.permissions ?? []),
        settings: JSON.stringify(user.settings ?? {}),
    };
}

export function fromDB(user : UserDBSchema) : User
{
    return {
        id: user.user_id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        permissions: JSON.parse(user.permissions) ?? [],
        settings: JSON.parse(user.settings) ?? {},
    };
}

//----------------------------------------------------------------------------------------------------------------------
