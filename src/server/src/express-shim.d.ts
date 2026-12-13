//----------------------------------------------------------------------------------------------------------------------
// Custom type extensions
//----------------------------------------------------------------------------------------------------------------------

// Models
import type { User as UserModel } from '@rpgk/core/models/user';

//----------------------------------------------------------------------------------------------------------------------

declare global
{
    namespace Express
    {
        interface User
        {
            email : string;
            id : string;
        }
    }
}

declare global
{
    export namespace Express
    {
        // eslint-disable-next-line @typescript-eslint/no-empty-object-type
        export interface User extends UserModel {}
        export interface Request
        {
            user ?: User;
        }
    }
}

//----------------------------------------------------------------------------------------------------------------------
