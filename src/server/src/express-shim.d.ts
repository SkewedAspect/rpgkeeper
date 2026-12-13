//----------------------------------------------------------------------------------------------------------------------
// Custom type extensions
//----------------------------------------------------------------------------------------------------------------------

// Models
import type { User as UserModel } from '@rpgk/core/models/user';

//----------------------------------------------------------------------------------------------------------------------

declare global
{
    export namespace Express
    {
        // eslint-disable-next-line @typescript-eslint/no-empty-object-type
        export interface User extends UserModel {}

        export interface Request
        {
            user ?: User;

            // Set by the `authHelpers` middleware.
            isAuthenticated() : this is AuthenticatedRequest;
        }

        export interface AuthenticatedRequest extends Request
        {
            user : User;
        }
    }
}

//----------------------------------------------------------------------------------------------------------------------
