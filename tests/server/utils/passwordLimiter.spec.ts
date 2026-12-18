//----------------------------------------------------------------------------------------------------------------------
// Tests for the Password Rate Limiter
//----------------------------------------------------------------------------------------------------------------------

import { type Server, request } from 'node:http';
import type { AddressInfo } from 'node:net';

import { expect } from 'chai';
import express from 'express';

import { findLimitedPath, passwordLimiter } from '../../../src/server/src/utils/passwordLimiter.ts';

//----------------------------------------------------------------------------------------------------------------------

const MAX_ATTEMPTS = 10;

describe('Password Rate Limiter', () =>
{
    describe('findLimitedPath()', () =>
    {
        it('finds the paths that check a password or send mail', () =>
        {
            const paths = [
                '/sign-in/email',
                '/sign-up/email',
                '/request-password-reset',
                '/send-verification-email',
                '/change-password',
                '/verify-password',
                '/delete-user',
                '/password',
            ];

            for(const path of paths) { expect(findLimitedPath('/auth', `/auth${ path }`), path).to.equal(path); }
        });

        it('leaves other paths alone', () =>
        {
            const paths = [ '', '/', '/get-session', '/sign-in/social', '/options', '/password-rules', '/x/password' ];
            for(const path of paths)
            {
                expect(findLimitedPath('/auth', `/auth${ path }`), path).to.equal(undefined);
            }
        });

        it('sees through other spellings of a limited path', () =>
        {
            const spellings = [
                '/x/../sign-in/email',
                '/x/../../auth/sign-in/email',
                '/x/../../AUTH/sign-in/email',
                '/./sign-in/email',
                '/%2e/sign-in/email',
                '/x/%2E%2E/sign-in/email',
                '//sign-in//email',
                '/sign-in/email/',
                '/SIGN-IN/Email',
                '/sign-in/%65mail',
                '/sign-in/email?next=/get-session',
                '/sign-in/email#top',
                '/sign-in\\email',
            ];

            for(const spelling of spellings)
            {
                expect(findLimitedPath('/auth', `/auth${ spelling }`), spelling).to.equal('/sign-in/email');
            }
        });

        it('copes with an escape that cannot be decoded', () =>
        {
            expect(findLimitedPath('/auth', '/auth/%zz/../sign-in/email')).to.equal('/sign-in/email');
        });
    });

    describe('passwordLimiter()', () =>
    {
        let server : Server | undefined;

        async function startApp() : Promise<number>
        {
            const app = express();
            app.use('/auth', passwordLimiter());
            app.all('/auth/{*any}', (_req, resp) => { resp.end(); });

            const listening = app.listen(0, '127.0.0.1');
            server = listening;
            await new Promise<void>((done) => { listening.once('listening', done); });

            return (listening.address() as AddressInfo).port;
        }

        // `fetch` resolves dot segments before it sends, which hides what is being tested.
        function post(port : number, path : string) : Promise<number | undefined>
        {
            return new Promise((done, fail) =>
            {
                const options = { host: '127.0.0.1', port, path, method: 'POST' };
                const sending = request({ ...options, headers: { 'content-type': 'application/json' } }, (response) =>
                {
                    response.resume();
                    response.on('end', () => { done(response.statusCode); });
                });

                sending.on('error', fail);
                sending.end(JSON.stringify({ email: 'someone@example.com' }));
            });
        }

        async function postRepeatedly(port : number, path : string, times : number) : Promise<number | undefined>
        {
            let status : number | undefined;
            for(let attempt = 0; attempt < times; attempt++)
            {
                // eslint-disable-next-line no-await-in-loop
                status = await post(port, path);
            }

            return status;
        }

        afterEach(async () =>
        {
            const running = server;
            server = undefined;
            if(running) { await new Promise<void>((done) => { running.close(() => { done(); }); }); }
        });

        it('refuses attempts past the limit', async () =>
        {
            const port = await startApp();

            expect(await postRepeatedly(port, '/auth/sign-in/email', MAX_ATTEMPTS)).to.equal(200);
            expect(await post(port, '/auth/sign-in/email')).to.equal(429);
        });

        it('counts other spellings of a path as the same path', async () =>
        {
            const port = await startApp();

            await postRepeatedly(port, '/auth/sign-in/email', MAX_ATTEMPTS);

            const paths = [
                '/auth/x/../sign-in/email',
                '/auth/%2e/sign-in/email',
                '/auth//sign-in/email',
                '/auth/x/../../auth/sign-in/email',
            ];

            for(const path of paths)
            {
                // eslint-disable-next-line no-await-in-loop
                expect(await post(port, path), path).to.equal(429);
            }
        });

        it('limits checking the current password', async () =>
        {
            const port = await startApp();

            await postRepeatedly(port, '/auth/verify-password', MAX_ATTEMPTS);
            expect(await post(port, '/auth/verify-password')).to.equal(429);
        });

        it('leaves other auth requests alone', async () =>
        {
            const port = await startApp();

            expect(await postRepeatedly(port, '/auth/get-session', MAX_ATTEMPTS + 5)).to.equal(200);
        });
    });
});

//----------------------------------------------------------------------------------------------------------------------
