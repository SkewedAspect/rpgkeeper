//----------------------------------------------------------------------------------------------------------------------
// Tests for Notebook Routes
//----------------------------------------------------------------------------------------------------------------------

/* eslint-disable camelcase */

import { expect } from 'chai';
import Knex from 'knex';
import configUtil from '@strata-js/util-config';

// Engines
import { NotebookEngine } from '../../../src/server/src/engines/notebook.ts';

// Managers
import { type ManagerAccess, NotebookManager, getManagers } from '../../../src/server/src/managers/index.ts';

// Models
import type { User } from '../../../src/core/src/models/user.ts';

// Resource Access
import { EntityResourceAccess } from '../../../src/server/src/resource-access/index.ts';

// Routes
import notebookRouter from '../../../src/server/src/routes/notebook.ts';

// Helpers
import { RouteServer } from '../helpers/routeServer.ts';

// Utils
import { loadRoles } from '../../../src/server/src/utils/permissions.ts';
import { setSIOInstance } from '../../../src/server/src/utils/sio.ts';

//----------------------------------------------------------------------------------------------------------------------

describe('Notebook Routes', () =>
{
    const ALICE_NOTES = 'aliceNotes';
    const BOB_NOTES = 'bobNotes12';

    // No character uses this one.
    const LOOSE_NOTES = 'looseNotes';

    const alice : User = { id: 'alice12345', email: 'alice@example.com', permissions: [], groups: [] };
    const bob : User = { id: 'bob1234567', email: 'bob@example.com', permissions: [], groups: [] };
    const admin : User = { id: 'admin12345', email: 'admin@example.com', permissions: [], groups: [ 'Admins' ] };
    const mod : User = { id: 'mod1234567', email: 'mod@example.com', permissions: [], groups: [ 'Global Mods' ] };

    const server = new RouteServer();

    let db : Knex.Knex;
    let managers : ManagerAccess;
    let realNotebook : NotebookManager;

    before(async () =>
    {
        configUtil.load('./config/local.yml');
        await loadRoles([
            { id: 1, name: 'Admins', permissions: [ '*/*' ] },
            { id: 2, name: 'Global Mods', permissions: [ '*/canModifyContent', '*/canDeleteContent' ] },
        ]);

        managers = await getManagers();
        realNotebook = managers.notebook;

        await server.start({ '/notebook': notebookRouter });
    });

    after(() =>
    {
        server.stop();
        Object.assign(managers, { notebook: realNotebook });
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
            table.string('note_id').references('note_id')
                .inTable('note')
                .onDelete('CASCADE');
        });
        await db.schema.createTable('character', (table) =>
        {
            table.string('character_id').primary();
            table.string('note_id');
            table.string('user_id');
        });

        await db('note').insert([ ALICE_NOTES, BOB_NOTES, LOOSE_NOTES ].map((note_id) => ({ note_id })));
        await db('note_page').insert([
            { page_id: 1, note_id: ALICE_NOTES, title: 'Alice', content: 'Hers' },
            { page_id: 2, note_id: BOB_NOTES, title: 'Bob', content: 'His' },
        ]);
        await db('character').insert([
            { character_id: 'charAlice1', note_id: ALICE_NOTES, user_id: alice.id },
            { character_id: 'charBob123', note_id: BOB_NOTES, user_id: bob.id },
        ]);

        const entities = new EntityResourceAccess(db);
        Object.assign(managers, { notebook: new NotebookManager(new NotebookEngine(entities)) });
    });

    afterEach(async () => { await db.destroy(); });

    function buildPage(title : string, notebookID : string) : { id : string } & Record<string, string>
    {
        return { id: '1', title, content: 'Changed', notebookID };
    }

    // Every way to change Bob's notebook.
    async function changeBobsNotes(viewer : User | undefined) : Promise<number[]>
    {
        const page = buildPage('Changed', BOB_NOTES);
        const added = await server.request(viewer, 'POST', `/notebook/${ BOB_NOTES }/pages`, page);
        const updated = await server.request(viewer, 'PATCH', `/notebook/${ BOB_NOTES }/pages/2`, page);
        const removedPage = await server.request(viewer, 'DELETE', `/notebook/${ BOB_NOTES }/pages/2`);
        const removed = await server.request(viewer, 'DELETE', `/notebook/${ BOB_NOTES }`);

        return [ added, updated, removedPage, removed ].map(({ status }) => status);
    }

    //------------------------------------------------------------------------------------------------------------------

    it('lets anyone read a notebook', async () =>
    {
        const { status, text } = await server.request(undefined, 'GET', `/notebook/${ BOB_NOTES }`);

        expect(status).to.equal(200);
        expect(JSON.parse(text).pages[0].content).to.equal('His');
    });

    it('lets the owner change it', async () =>
    {
        expect(await changeBobsNotes(bob)).to.deep.equal([ 200, 200, 200, 200 ]);
    });

    it('lets an admin change it', async () =>
    {
        expect(await changeBobsNotes(admin)).to.deep.equal([ 200, 200, 200, 200 ]);
    });

    it('refuses everyone else, and leaves it as it was', async () =>
    {
        const before = await db('note_page').select();

        expect(await changeBobsNotes(undefined)).to.deep.equal([ 401, 401, 401, 401 ]);
        expect(await changeBobsNotes(alice)).to.deep.equal([ 403, 403, 403, 403 ]);
        expect(await changeBobsNotes(mod)).to.deep.equal([ 403, 403, 403, 403 ]);

        expect(await db('note_page').select()).to.deep.equal(before);
        expect(await db('note').select()).to.have.lengthOf(3);
    });

    it('does not let an owner reach another notebook\'s page through their own', async () =>
    {
        const messages : unknown[] = [];
        const namespace = { emit: (_event : string, message : unknown) => messages.push(message) };
        setSIOInstance({ of: () => namespace } as unknown as Parameters<typeof setSIOInstance>[0]);

        const path = `/notebook/${ ALICE_NOTES }/pages/2`;
        const updated = await server.request(alice, 'PATCH', path, buildPage('Stolen', ALICE_NOTES));
        await server.request(alice, 'DELETE', path);

        expect(updated.status).to.equal(404);
        expect(messages).to.deep.equal([]);
        expect((await db('note_page').where({ page_id: 2 })
            .first())?.title).to.equal('Bob');
    });

    it('leaves a notebook nobody owns to admins', async () =>
    {
        const path = `/notebook/${ LOOSE_NOTES }`;

        expect((await server.request(alice, 'DELETE', path)).status).to.equal(403);
        expect((await server.request(admin, 'DELETE', path)).status).to.equal(200);
    });

    it('does not mind deleting a page twice', async () =>
    {
        const path = `/notebook/${ BOB_NOTES }/pages/2`;

        await server.request(bob, 'DELETE', path);
        expect((await server.request(bob, 'DELETE', path)).status).to.equal(200);
    });
});

//----------------------------------------------------------------------------------------------------------------------
