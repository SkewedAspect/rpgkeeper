//----------------------------------------------------------------------------------------------------------------------
// Tests for HTTP Security
//----------------------------------------------------------------------------------------------------------------------

import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { expect } from 'chai';
import express from 'express';

import { applyHTTPSecurity } from '../../../src/server/src/utils/httpSecurity.ts';
import type { HTTPSettings } from '../../../src/server/src/utils/httpSettings.ts';

//----------------------------------------------------------------------------------------------------------------------

describe('HTTP Security', () =>
{
    const defaults : HTTPSettings = { trustProxy: 0, useSecureCookie: 'auto', useSecureHeaders: true };

    let server : Server | undefined;

    async function startApp(overrides : Partial<HTTPSettings>) : Promise<string>
    {
        const settings = { ...defaults, ...overrides };

        const app = express();
        applyHTTPSecurity(app, settings);
        app.get('/ping', (_req, resp) => { resp.end(); });

        const listening = app.listen(0, '127.0.0.1');
        server = listening;
        await new Promise<void>((done) => { listening.once('listening', done); });

        return `http://127.0.0.1:${ (listening.address() as AddressInfo).port }`;
    }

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
});

//----------------------------------------------------------------------------------------------------------------------
