//----------------------------------------------------------------------------------------------------------------------
// Tests for HTTP Security
//----------------------------------------------------------------------------------------------------------------------

import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { expect } from 'chai';
import express from 'express';
import session from 'express-session';
import type { BasicLogger } from '@strata-js/util-logging';

import { applyHTTPSecurity, withheldCookieLogger } from '../../../src/server/src/utils/httpSecurity.ts';
import type { HTTPSettings } from '../../../src/server/src/utils/httpSettings.ts';

//----------------------------------------------------------------------------------------------------------------------

declare module 'express-session'
{
    interface SessionData
    {
        account : string;
    }
}

//----------------------------------------------------------------------------------------------------------------------

describe('HTTP Security', () =>
{
    const defaults : HTTPSettings = { trustProxy: 0, useSecureCookie: 'auto', useSecureHeaders: true };

    let server : Server | undefined;
    let warnings : string[];

    // Mirrors how the server composes these pieces: `/login` leaves data in the session, `/ping` does not.
    async function startApp(overrides : Partial<HTTPSettings>) : Promise<string>
    {
        const settings = { ...defaults, ...overrides };
        const logger = { warn: (message : string) => { warnings.push(message); } } as unknown as BasicLogger;

        const app = express();
        applyHTTPSecurity(app, settings);
        app.use(session({
            secret: 'test-secret',
            resave: false,
            saveUninitialized: false,
            cookie: { secure: settings.useSecureCookie, sameSite: 'lax' },
        }));

        if(settings.useSecureCookie === true)
        {
            app.use(withheldCookieLogger(logger));
        }

        app.get('/login', (req, resp) =>
        {
            req.session.account = 'test-account';
            resp.end();
        });
        app.get('/ping', (_req, resp) => { resp.end(); });

        const listening = app.listen(0, '127.0.0.1');
        server = listening;
        await new Promise<void>((done) => { listening.once('listening', done); });

        return `http://127.0.0.1:${ (listening.address() as AddressInfo).port }`;
    }

    beforeEach(() =>
    {
        warnings = [];
    });

    afterEach(async () =>
    {
        const running = server;
        server = undefined;
        if(running)
        {
            await new Promise<void>((done) => { running.close(() => done()); });
        }
    });

    describe('secure headers', () =>
    {
        it('sends HSTS and upgrade-insecure-requests by default', async () =>
        {
            const url = await startApp({});
            const resp = await fetch(`${ url }/ping`);

            expect(resp.headers.get('strict-transport-security')).to.be.a('string');
            expect(resp.headers.get('content-security-policy')).to.include('upgrade-insecure-requests');
        });

        it('drops both when secure headers are off, and keeps the rest of the policy', async () =>
        {
            const url = await startApp({ useSecureHeaders: false });
            const resp = await fetch(`${ url }/ping`);

            expect(resp.headers.get('strict-transport-security')).to.equal(null);
            expect(resp.headers.get('content-security-policy')).to.not.include('upgrade-insecure-requests');
            expect(resp.headers.get('content-security-policy')).to.include("default-src 'self'");
        });
    });

    describe('session cookie', () =>
    {
        const forwardedHTTPS = { headers: { 'X-Forwarded-Proto': 'https' } };

        it('marks the cookie secure for a trusted proxy forwarding https', async () =>
        {
            const url = await startApp({ useSecureCookie: true, trustProxy: 1 });
            const resp = await fetch(`${ url }/login`, forwardedHTTPS);

            expect(resp.headers.get('set-cookie')).to.include('Secure');
            expect(warnings).to.have.lengthOf(0);
        });

        it('ignores a forwarded protocol when no proxy is trusted', async () =>
        {
            const url = await startApp({ useSecureCookie: true });
            const resp = await fetch(`${ url }/login`, forwardedHTTPS);

            expect(resp.headers.get('set-cookie')).to.equal(null);
        });

        it('follows the request protocol when set to auto', async () =>
        {
            const url = await startApp({ useSecureCookie: 'auto', trustProxy: 1 });
            const secure = await fetch(`${ url }/login`, forwardedHTTPS);
            const plain = await fetch(`${ url }/login`);

            expect(secure.headers.get('set-cookie')).to.include('Secure');
            expect(plain.headers.get('set-cookie')).to.be.a('string').and.not.include('Secure');
        });
    });

    describe('withheld cookie warning', () =>
    {
        it('warns once when a secure cookie is withheld', async () =>
        {
            const url = await startApp({ useSecureCookie: true });
            await fetch(`${ url }/login`);
            await fetch(`${ url }/login`);

            expect(warnings).to.have.lengthOf(1);
            expect(warnings[0]).to.include('useSecureCookie');
        });

        it('stays quiet for a request with no session data', async () =>
        {
            const url = await startApp({ useSecureCookie: true });
            await fetch(`${ url }/ping`);

            expect(warnings).to.have.lengthOf(0);
        });
    });
});

//----------------------------------------------------------------------------------------------------------------------
