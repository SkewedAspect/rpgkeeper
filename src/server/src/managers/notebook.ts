//----------------------------------------------------------------------------------------------------------------------
// Notebook Manager
//----------------------------------------------------------------------------------------------------------------------
// Thin wrapper around NotebookEngine for route compatibility.
// Internal managers (Character, Campaign) use NotebookEngine directly.
//----------------------------------------------------------------------------------------------------------------------

// Models
import type { Notebook, NotebookPage } from '@rpgk/core/models/notebook';

// Engines
import type { NotebookEngine } from '../engines/notebook.ts';

// Resource Access (for type re-export)
import type { NotebookFilters } from '../resource-access/index.ts';

//----------------------------------------------------------------------------------------------------------------------

export class NotebookManager
{
    private engine : NotebookEngine;

    constructor(engine : NotebookEngine)
    {
        this.engine = engine;
    }

    //------------------------------------------------------------------------------------------------------------------

    async get(notebookID : string) : Promise<Notebook>
    {
        return this.engine.get(notebookID);
    }

    async list(filters : NotebookFilters) : Promise<Notebook[]>
    {
        return this.engine.list(filters);
    }

    async isOwner(notebookID : string, userID : string) : Promise<boolean>
    {
        return this.engine.isOwner(notebookID, userID);
    }

    async getPage(pageID : string) : Promise<NotebookPage>
    {
        return this.engine.getPage(pageID);
    }

    async add(pages : NotebookPage[] = []) : Promise<Notebook>
    {
        return this.engine.add(pages);
    }

    async addPage(notebookID : string, page : NotebookPage) : Promise<NotebookPage>
    {
        return this.engine.addPage(notebookID, page);
    }

    async updatePage(
        notebookID : string,
        pageID : string,
        pageUpdate : Partial<NotebookPage>
    ) : Promise<NotebookPage>
    {
        return this.engine.updatePage(notebookID, pageID, pageUpdate);
    }

    async remove(notebookID : string) : Promise<{ status : 'ok' }>
    {
        return this.engine.remove(notebookID);
    }

    async removePage(notebookID : string, pageID : string) : Promise<{ status : 'ok' }>
    {
        return this.engine.removePage(notebookID, pageID);
    }
}

//----------------------------------------------------------------------------------------------------------------------
