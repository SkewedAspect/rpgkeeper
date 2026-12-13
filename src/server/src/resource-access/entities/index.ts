//----------------------------------------------------------------------------------------------------------------------
// Entity Resource Access - Facade
//----------------------------------------------------------------------------------------------------------------------

import type { Knex } from 'knex';

// Individual Resource Access classes
import { UserResourceAccess } from './user.ts';
import { AlertResourceAccess } from './alert.ts';
import { CampaignResourceAccess } from './campaign.ts';
import { CharacterResourceAccess } from './character.ts';
import { NotebookResourceAccess } from './notebook.ts';
import { ReferenceResourceAccess } from './reference.ts';
import { RoleResourceAccess } from './role.ts';
import { SupplementResourceAccess } from './supplement.ts';
import { SystemResourceAccess } from './system.ts';

// Re-export individual classes for direct use if needed
export {
    UserResourceAccess,
    AlertResourceAccess,
    CampaignResourceAccess,
    CharacterResourceAccess,
    NotebookResourceAccess,
    ReferenceResourceAccess,
    RoleResourceAccess,
    SupplementResourceAccess,
    SystemResourceAccess,
};

// Re-export filter types
export type { UserFilters } from './user.ts';
export type { NotebookFilters } from './notebook.ts';
export type { SupplementRecord, NewSupplement } from './supplement.ts';

//----------------------------------------------------------------------------------------------------------------------
// Entity Resource Access Facade
//----------------------------------------------------------------------------------------------------------------------

/**
 * Central access point for all entity resource access classes.
 *
 * @example
 * ```typescript
 * const entities = new EntityResourceAccess(db);
 *
 * // Users
 * const user = await entities.user.get('abc123');
 * const users = await entities.user.list({ email: 'user@example.com' });
 *
 * // Characters
 * const character = await entities.character.get('char123');
 * const characters = await entities.character.list({ user_id: 'abc123' });
 *
 * // Campaigns
 * const campaign = await entities.campaign.get('camp123');
 * await entities.campaign.addCharacter(campaignID, characterID, 'pc');
 *
 * // Systems (no db required)
 * const systems = entities.system.list();
 * ```
 */
export class EntityResourceAccess
{
    readonly user : UserResourceAccess;
    readonly alert : AlertResourceAccess;
    readonly campaign : CampaignResourceAccess;
    readonly character : CharacterResourceAccess;
    readonly notebook : NotebookResourceAccess;
    readonly reference : ReferenceResourceAccess;
    readonly role : RoleResourceAccess;
    readonly supplement : SupplementResourceAccess;
    readonly system : SystemResourceAccess;

    constructor(db : Knex)
    {
        this.user = new UserResourceAccess(db);
        this.alert = new AlertResourceAccess(db);
        this.campaign = new CampaignResourceAccess(db);
        this.character = new CharacterResourceAccess(db);
        this.notebook = new NotebookResourceAccess(db);
        this.reference = new ReferenceResourceAccess(db);
        this.role = new RoleResourceAccess(db);
        this.supplement = new SupplementResourceAccess(db);
        this.system = new SystemResourceAccess();
    }
}

//----------------------------------------------------------------------------------------------------------------------
