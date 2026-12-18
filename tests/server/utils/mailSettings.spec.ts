//----------------------------------------------------------------------------------------------------------------------
// Tests for Mail Settings
//----------------------------------------------------------------------------------------------------------------------

/* eslint-disable @typescript-eslint/no-unused-expressions */

import { expect } from 'chai';

import { buildMailSettings } from '../../../src/server/src/utils/mailSettings.ts';

//----------------------------------------------------------------------------------------------------------------------

describe('buildMailSettings', () =>
{
    const auth = { user: 'sender@example.com', pass: 'test-password' };

    it('is off when no server is set, even if the environment passes empty values through', () =>
    {
        expect(buildMailSettings(undefined, {})).to.be.undefined;
        expect(buildMailSettings({}, { SMTP_HOST: '', SMTP_USER: '', SMTP_PASSWORD: '' })).to.be.undefined;
    });

    it('sends from the login address on the submission port by default', () =>
    {
        const env = { SMTP_HOST: 'smtp.example.com', SMTP_USER: auth.user, SMTP_PASSWORD: auth.pass };

        expect(buildMailSettings(undefined, env))
            .to.deep.equal({ host: 'smtp.example.com', port: 587, from: auth.user, auth });
    });

    it('lets the environment win over the config file', () =>
    {
        const config = { host: 'config.example.com', port: 25, from: 'config@example.com' };
        const env = { SMTP_HOST: 'env.example.com', SMTP_PORT: '465', MAIL_FROM: 'RPGKeeper <env@example.com>' };

        expect(buildMailSettings(config, env)).to.deep.equal({
            host: 'env.example.com',
            port: 465,
            from: 'RPGKeeper <env@example.com>',
            auth: undefined,
        });
    });

    it('refuses half a login, a missing sender and a bad port', () =>
    {
        const host = { SMTP_HOST: 'smtp.example.com' };

        expect(() => buildMailSettings({}, { ...host, SMTP_USER: auth.user })).to.throw(/SMTP_PASSWORD/);
        expect(() => buildMailSettings({}, host)).to.throw(/MAIL_FROM/);
        expect(() => buildMailSettings({}, { ...host, MAIL_FROM: auth.user, SMTP_PORT: 'smtp' })).to.throw(/SMTP_PORT/);
    });
});

//----------------------------------------------------------------------------------------------------------------------
