//----------------------------------------------------------------------------------------------------------------------
// Tests for User Privacy
//
// An email address is only for the user it belongs to, and for anyone with `Users/canViewDetails`.
//----------------------------------------------------------------------------------------------------------------------

import { expect } from 'chai';
import configUtil from '@strata-js/util-config';

// Managers
import { type ManagerAccess, getManagers } from '../../../src/server/src/managers/index.ts';

// Models
import type { User } from '../../../src/core/src/models/user.ts';

// Routes
import campaignRouter from '../../../src/server/src/routes/campaign.ts';
import characterRouter from '../../../src/server/src/routes/characters.ts';
import userRouter from '../../../src/server/src/routes/users.ts';

// Helpers
import { RouteServer } from '../helpers/routeServer.ts';

// Utils
import { loadRoles } from '../../../src/server/src/utils/permissions.ts';

//----------------------------------------------------------------------------------------------------------------------

describe('User Privacy', () =>
{
    const alice : User = { id: 'alice12345', email: 'alice@example.com', name: 'Alice', permissions: [], groups: [] };
    const bob : User = { id: 'bob1234567', email: 'bob@example.com', name: 'Bob', permissions: [], groups: [] };
    const admin : User = { ...bob, id: 'admin12345', email: 'admin@example.com', groups: [ 'Admins' ] };
    const users = [ alice, bob, admin ];

    const server = new RouteServer();
    let managers : ManagerAccess;

    function findUser(isMatch : (user : User) => boolean) : User
    {
        const user = users.find(isMatch);
        if(!user) { throw Object.assign(new Error('No user record found.'), { code: 'ERR_NOT_FOUND' }); }

        return user;
    }

    before(async () =>
    {
        configUtil.load('./config/local.yml');
        await loadRoles([ { id: 1, name: 'Admins', permissions: [ '*/*' ] } ]);

        // These shadow the real methods, so no database is opened. Deleting them brings the real ones back.
        managers = await getManagers();
        Object.assign(managers.identity.user, {
            list: async () => users,
            get: async (userID : string) => findUser(({ id }) => id === userID),
            getByEmail: async (address : string) => findUser(({ email }) => email === address),
            update: async (userID : string) => findUser(({ id }) => id === userID),
        });
        Object.assign(managers.character, { list: async () => [] });
        Object.assign(managers.campaign, { list: async () => [] });

        await server.start({ '/users': userRouter, '/characters': characterRouter, '/campaign': campaignRouter });
    });

    after(() =>
    {
        server.stop();
        for(const name of [ 'list', 'get', 'getByEmail', 'update' ])
        {
            Reflect.deleteProperty(managers.identity.user, name);
        }
        Reflect.deleteProperty(managers.character, 'list');
        Reflect.deleteProperty(managers.campaign, 'list');
    });

    //------------------------------------------------------------------------------------------------------------------

    describe('listing users', () =>
    {
        it('is refused without the permission, whatever the filter', async () =>
        {
            for(const path of [ '/users', `/users?email=${ bob.email }` ])
            {
                /* eslint-disable no-await-in-loop */
                const anonymous = await server.request(undefined, 'GET', path);
                const signedIn = await server.request(alice, 'GET', path);
                /* eslint-enable no-await-in-loop */

                expect([ anonymous.status, signedIn.status ]).to.deep.equal([ 401, 403 ]);
                expect(anonymous.text + signedIn.text).to.not.include('@');
            }
        });

        it('includes addresses for someone with the permission', async () =>
        {
            const { status, text } = await server.request(admin, 'GET', '/users');

            expect(status).to.equal(200);
            expect(text).to.include(bob.email);
        });
    });

    describe('reading one user', () =>
    {
        it('leaves the address out for everyone else', async () =>
        {
            for(const viewer of [ undefined, alice ])
            {
                // eslint-disable-next-line no-await-in-loop
                const { status, text } = await server.request(viewer, 'GET', `/users/${ bob.id }`);

                expect(status).to.equal(200);
                expect(JSON.parse(text)).to.deep.equal({ id: bob.id, name: bob.name });
            }
        });

        it('includes it for the user and for someone with the permission', async () =>
        {
            for(const viewer of [ bob, admin ])
            {
                // eslint-disable-next-line no-await-in-loop
                const { text } = await server.request(viewer, 'GET', `/users/${ bob.id }`);

                expect(JSON.parse(text).email).to.equal(bob.email);
            }
        });

        it('returns the whole user after they update themselves', async () =>
        {
            const { status, text } = await server.request(
                bob,
                'PATCH',
                `/users/${ bob.id }`,
                { email: bob.email, name: 'Bob' }
            );

            expect(status).to.equal(200);
            expect(JSON.parse(text).email).to.equal(bob.email);
        });
    });

    for(const path of [ '/characters?owner=', '/campaign?user=' ])
    {
        describe(`looking someone up with ${ path }`, () =>
        {
            it('does not tell anyone else whether an address has an account', async () =>
            {
                for(const viewer of [ undefined, alice ])
                {
                    /* eslint-disable no-await-in-loop */
                    const known = await server.request(viewer, 'GET', path + bob.email);
                    const unknown = await server.request(viewer, 'GET', `${ path }nobody@example.com`);
                    /* eslint-enable no-await-in-loop */

                    expect(known.status).to.equal(403);
                    expect(known).to.deep.equal(unknown);
                }
            });

            it('works for the user, in any case, and for someone with the permission', async () =>
            {
                const own = await server.request(bob, 'GET', path + bob.email.toUpperCase());
                const asAdmin = await server.request(admin, 'GET', path + bob.email);

                expect([ own.status, asAdmin.status ]).to.deep.equal([ 200, 200 ]);
            });
        });
    }
});

//----------------------------------------------------------------------------------------------------------------------
