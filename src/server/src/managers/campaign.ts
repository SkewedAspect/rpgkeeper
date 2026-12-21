//----------------------------------------------------------------------------------------------------------------------
// Campaign Manager
//----------------------------------------------------------------------------------------------------------------------

// Models
import type {
    Campaign,
    CampaignCharacter,
    CampaignNote,
    CampaignParticipant,
    CampaignRole,
    CharacterRole,
} from '@rpgk/core';

// Engines
import type { NotebookEngine } from '../engines/notebook.ts';

// Resource Access
import type { EntityResourceAccess } from '../resource-access/index.ts';

// Utils
import type { FilterToken } from '../routes/utils/index.ts';
import { broadcast } from '../utils/sio.ts';

// Sub-Managers (for cross-manager calls)
import type { UserSubManager } from './identity/index.ts';

//----------------------------------------------------------------------------------------------------------------------

export class CampaignManager
{
    private entities : EntityResourceAccess;
    private userManager : UserSubManager;
    private notebookEngine : NotebookEngine;

    constructor(entities : EntityResourceAccess, userManager : UserSubManager, notebookEngine : NotebookEngine)
    {
        this.entities = entities;
        this.userManager = userManager;
        this.notebookEngine = notebookEngine;
    }

    //------------------------------------------------------------------------------------------------------------------
    // Private Helpers
    //------------------------------------------------------------------------------------------------------------------

    private async getUserIDFromEmailOrID(maybeEmail ?: string) : Promise<string | undefined>
    {
        if(maybeEmail?.includes('@'))
        {
            // Look up the user ID by email
            const user = await this.userManager.getByEmail(maybeEmail);
            return user.id;
        }

        // It's already a user ID, probably
        return maybeEmail;
    }

    //------------------------------------------------------------------------------------------------------------------
    // Public API
    //------------------------------------------------------------------------------------------------------------------

    async get(id : string) : Promise<Campaign>
    {
        return this.entities.campaign.get(id);
    }

    async getCharacters(campID : string) : Promise<CampaignCharacter[]>
    {
        return this.entities.campaign.getCharacters(campID);
    }

    async getNotes(campID : string) : Promise<CampaignNote[]>
    {
        return this.entities.campaign.getNotes(campID);
    }

    async getParticipants(campID : string) : Promise<CampaignParticipant[]>
    {
        return this.entities.campaign.getParticipants(campID);
    }

    async list(filters : Record<string, FilterToken> = {}, userID ?: string) : Promise<Campaign[]>
    {
        userID = await this.getUserIDFromEmailOrID(userID);
        return this.entities.campaign.list(filters, userID);
    }

    async add(userID : string, newCampaign : Omit<Campaign, 'id'>) : Promise<Campaign>
    {
        const newCamp = await this.entities.campaign.add(userID, newCampaign);

        // Broadcast the update
        broadcast('/campaign', {
            type: 'add',
            resource: newCamp.id,
            payload: newCamp,
        });

        return newCamp;
    }

    async addUser(campID : string, userID : string, role : CampaignRole) : Promise<void>
    {
        const resolvedID = await this.getUserIDFromEmailOrID(userID);
        if(!resolvedID)
        {
            throw new Error('User ID is required');
        }
        await this.entities.campaign.addUser(campID, resolvedID, role);
    }

    async removeUser(campID : string, userID : string) : Promise<void>
    {
        const resolvedID = await this.getUserIDFromEmailOrID(userID);
        if(!resolvedID)
        {
            throw new Error('User ID is required');
        }
        await this.entities.campaign.removeUser(campID, resolvedID);
    }

    async addCharacter(campID : string, charID : string, role : CharacterRole) : Promise<void>
    {
        await this.entities.campaign.addCharacter(campID, charID, role);
    }

    async removeCharacter(campID : string, charID : string) : Promise<void>
    {
        await this.entities.campaign.removeCharacter(campID, charID);
    }

    async addNote(
        campID : string,
        viewers : CampaignRole[],
        editors : CampaignRole[]
    ) : Promise<CampaignNote>
    {
        const notebook = await this.notebookEngine.add();
        await this.entities.campaign.addNote(campID, notebook.id, viewers, editors);

        const notes = await this.entities.campaign.getNotes(campID);
        const added = notes.find((note) => note.notebookID === notebook.id);
        if(!added)
        {
            throw new Error(`Note '${ notebook.id }' was not added to campaign '${ campID }'.`);
        }

        return added;
    }

    async updateNote(
        campID : string,
        noteID : string,
        viewers : CampaignRole[],
        editors : CampaignRole[]
    ) : Promise<void>
    {
        await this.entities.campaign.addNote(campID, noteID, viewers, editors);
    }

    async removeNote(campID : string, noteID : string) : Promise<void>
    {
        await this.entities.campaign.removeNote(campID, noteID);
        await this.notebookEngine.remove(noteID);
    }

    async update(campID : string, updateCamp : Partial<Campaign>) : Promise<Campaign>
    {
        const newCamp = await this.entities.campaign.update(campID, updateCamp);

        // Broadcast the update
        broadcast('/campaign', {
            type: 'update',
            resource: campID,
            payload: newCamp,
        });

        return newCamp;
    }

    async remove(campID : string) : Promise<{ status : 'ok' }>
    {
        await this.entities.campaign.remove(campID);

        // Broadcast the update
        broadcast('/campaign', {
            type: 'remove',
            resource: campID,
        });

        return { status: 'ok' };
    }
}

//----------------------------------------------------------------------------------------------------------------------
