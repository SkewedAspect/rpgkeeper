//----------------------------------------------------------------------------------------------------------------------
// Tests for Campaign Note Routes
//----------------------------------------------------------------------------------------------------------------------

/* eslint-disable camelcase */

import { expect } from 'chai';
import Knex from 'knex';
import configUtil from '@strata-js/util-config';

// Engines
import { NotebookEngine } from '../../../src/server/src/engines/notebook.ts';

// Managers
import { CampaignManager, type ManagerAccess, getManagers } from '../../../src/server/src/managers/index.ts';

// Models
import type { CampaignNote } from '../../../src/core/src/models/campaign.ts';
import type { User } from '../../../src/core/src/models/user.ts';

// Resource Access
import { EntityResourceAccess } from '../../../src/server/src/resource-access/index.ts';

// Routes
import campaignRouter from '../../../src/server/src/routes/campaign.ts';

// Helpers
import { RouteServer } from '../helpers/routeServer.ts';

// Utils
import { loadRoles } from '../../../src/server/src/utils/permissions.ts';

//----------------------------------------------------------------------------------------------------------------------

describe('Campaign Note Routes', () =>
{
    const CAMPAIGN = 'aliceCamp1';
    const OTHER_CAMPAIGN = 'bobCamp123';
    const CAMPAIGN_NOTES = 'campNotes1';

    // Belongs to Bob's character, not to any campaign.
    const BOB_NOTES = 'bobNotes12';

    const alice : User = { id: 'alice12345', email: 'alice@example.com', permissions: [], groups: [] };
    const bob : User = { id: 'bob1234567', email: 'bob@example.com', permissions: [], groups: [] };
    const admin : User = { id: 'admin12345', email: 'admin@example.com', permissions: [], groups: [ 'Admins' ] };

    const PLAYERS_CAN_READ = { viewers: [ 'owner', 'player' ], editors: [ 'owner' ] };

    const server = new RouteServer();

    let db : Knex.Knex;
    let managers : ManagerAccess;
    let realCampaign : CampaignManager;

    before(async () =>
    {
        configUtil.load('./config/local.yml');
        await loadRoles([ { id: 1, name: 'Admins', permissions: [ '*/*' ] } ]);

        managers = await getManagers();
        realCampaign = managers.campaign;

        await server.start({ '/campaign': campaignRouter });
    });

    after(() =>
    {
        server.stop();
        Object.assign(managers, { campaign: realCampaign });
    });

    beforeEach(async () =>
    {
        db = Knex({ client: 'better-sqlite3', connection: { filename: ':memory:' }, useNullAsDefault: true });
        await db.schema.createTable('note', (table) => { table.string('note_id').primary(); });
        await db.schema.createTable('note_page', (table) =>
        {
            table.increments('page_id');
            table.text('title');
            table.text('content');
            table.string('note_id');
        });
        await db.schema.createTable('campaign', (table) =>
        {
            table.string('campaign_id').primary();
            table.string('name');
            table.text('description');
            table.timestamp('created').defaultTo(db.fn.now());
            table.timestamp('updated').defaultTo(db.fn.now());
        });
        await db.schema.createTable('campaign_character', (table) =>
        {
            table.string('campaign_id');
            table.string('character_id');
            table.string('role');
        });
        await db.schema.createTable('campaign_role', (table) =>
        {
            table.string('campaign_id');
            table.string('user_id');
            table.string('role');
            table.primary([ 'campaign_id', 'user_id' ]);
        });

        // Same columns as the real table: the code and the table once disagreed on what the notebook column is called.
        await db.schema.createTable('campaign_note', (table) =>
        {
            table.string('campaign_id');
            table.string('note_id');
            table.boolean('public_view').defaultTo(false);
            table.boolean('public_edit').defaultTo(false);
            table.timestamp('created').defaultTo(db.fn.now());
            table.timestamp('updated').defaultTo(db.fn.now());
            table.primary([ 'campaign_id', 'note_id' ]);
        });

        await db('note').insert([ CAMPAIGN_NOTES, BOB_NOTES ].map((note_id) => ({ note_id })));
        await db('campaign').insert([
            { campaign_id: CAMPAIGN, name: 'Hers' },
            { campaign_id: OTHER_CAMPAIGN, name: 'His' },
        ]);
        await db('campaign_role').insert([
            { campaign_id: CAMPAIGN, user_id: alice.id, role: 'owner' },
            { campaign_id: CAMPAIGN, user_id: bob.id, role: 'player' },
            { campaign_id: OTHER_CAMPAIGN, user_id: bob.id, role: 'owner' },
        ]);
        await db('campaign_note').insert({ campaign_id: CAMPAIGN, note_id: CAMPAIGN_NOTES });

        const entities = new EntityResourceAccess(db);
        Object.assign(managers, {
            campaign: new CampaignManager(entities, managers.identity.user, new NotebookEngine(entities)),
        });
    });

    afterEach(async () => { await db.destroy(); });

    async function listNotes(campID : string) : Promise<CampaignNote[]>
    {
        return JSON.parse((await server.request(undefined, 'GET', `/campaign/${ campID }/note`)).text);
    }

    async function countNotebooks() : Promise<number>
    {
        return (await db('note').select()).length;
    }

    //------------------------------------------------------------------------------------------------------------------

    it('lists a campaign\'s notes', async () =>
    {
        const notes = await listNotes(CAMPAIGN);

        expect(notes.map((note) => note.notebookID)).to.deep.equal([ CAMPAIGN_NOTES ]);
        expect(notes[0].viewers).to.deep.equal([ 'owner' ]);
    });

    it('lets the owner add a note, and gives it back', async () =>
    {
        const response = await server.request(alice, 'POST', `/campaign/${ CAMPAIGN }/note`, PLAYERS_CAN_READ);
        const added : CampaignNote = JSON.parse(response.text);

        expect(response.status).to.equal(200);
        expect(added.viewers).to.deep.equal([ 'owner', 'player' ]);
        expect((await listNotes(CAMPAIGN)).map((note) => note.notebookID)).to.include(added.notebookID);
    });

    it('lets an admin add a note', async () =>
    {
        const response = await server.request(admin, 'POST', `/campaign/${ CAMPAIGN }/note`, PLAYERS_CAN_READ);

        expect(response.status).to.equal(200);
        expect(await listNotes(CAMPAIGN)).to.have.length(2);
    });

    it('refuses a note from anyone else, and makes no notebook', async () =>
    {
        const asPlayer = await server.request(bob, 'POST', `/campaign/${ CAMPAIGN }/note`, PLAYERS_CAN_READ);
        const signedOut = await server.request(undefined, 'POST', `/campaign/${ CAMPAIGN }/note`, PLAYERS_CAN_READ);

        expect(asPlayer.status).to.equal(403);
        expect(signedOut.status).to.equal(401);
        expect(await listNotes(CAMPAIGN)).to.have.length(1);
        expect(await countNotebooks()).to.equal(2);
    });

    it('lets the owner change who can read a note', async () =>
    {
        const path = `/campaign/${ CAMPAIGN }/note/${ CAMPAIGN_NOTES }`;

        expect((await server.request(alice, 'PATCH', path, PLAYERS_CAN_READ)).status).to.equal(204);
        expect((await listNotes(CAMPAIGN))[0].viewers).to.deep.equal([ 'owner', 'player' ]);
    });

    it('lets the owner remove a note, along with its notebook', async () =>
    {
        const path = `/campaign/${ CAMPAIGN }/note/${ CAMPAIGN_NOTES }`;

        expect((await server.request(alice, 'DELETE', path)).status).to.equal(204);
        expect(await listNotes(CAMPAIGN)).to.have.length(0);
        expect(await countNotebooks()).to.equal(1);
    });

    it('refuses changes from a player', async () =>
    {
        const path = `/campaign/${ CAMPAIGN }/note/${ CAMPAIGN_NOTES }`;

        expect((await server.request(bob, 'PATCH', path, PLAYERS_CAN_READ)).status).to.equal(403);
        expect((await server.request(bob, 'DELETE', path)).status).to.equal(403);
        expect((await listNotes(CAMPAIGN))[0].viewers).to.deep.equal([ 'owner' ]);
    });

    it('does not let an owner reach a notebook outside their campaign', async () =>
    {
        const path = `/campaign/${ CAMPAIGN }/note/${ BOB_NOTES }`;

        expect((await server.request(alice, 'PATCH', path, PLAYERS_CAN_READ)).status).to.equal(404);
        expect((await server.request(alice, 'DELETE', path)).status).to.equal(404);
        expect(await listNotes(CAMPAIGN)).to.have.length(1);
        expect(await countNotebooks()).to.equal(2);
    });

    it('does not let an owner reach another campaign\'s note through their own', async () =>
    {
        const path = `/campaign/${ OTHER_CAMPAIGN }/note/${ CAMPAIGN_NOTES }`;

        expect((await server.request(bob, 'DELETE', path)).status).to.equal(404);
        expect(await listNotes(CAMPAIGN)).to.have.length(1);
    });
});

//----------------------------------------------------------------------------------------------------------------------
