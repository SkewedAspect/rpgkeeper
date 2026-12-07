//----------------------------------------------------------------------------------------------------------------------
// Tests for HTTP Settings
//----------------------------------------------------------------------------------------------------------------------

import { expect } from 'chai';

import { buildHTTPSettings } from '../../../src/server/src/utils/httpSettings.ts';

//----------------------------------------------------------------------------------------------------------------------

describe('buildHTTPSettings', () =>
{
    const baseConfig = { port: 5678 };

    it('defaults to no proxy trust, an auto cookie and secure headers', () =>
    {
        expect(buildHTTPSettings(baseConfig, {})).to.deep.equal({
            trustProxy: 0,
            useSecureCookie: 'auto',
            useSecureHeaders: true,
        });
    });

    it('uses the config file values', () =>
    {
        const config = { ...baseConfig, trustProxy: 2, useSecureCookie: true, useSecureHeaders: false };

        expect(buildHTTPSettings(config, {})).to.deep.equal({
            trustProxy: 2,
            useSecureCookie: true,
            useSecureHeaders: false,
        });
    });

    it('parses config file values that YAML read as strings', () =>
    {
        const config = { ...baseConfig, trustProxy: '2', useSecureCookie: 'true', useSecureHeaders: 'false' };

        expect(buildHTTPSettings(config, {})).to.deep.equal({
            trustProxy: 2,
            useSecureCookie: true,
            useSecureHeaders: false,
        });
    });

    it('lets environment variables win over the config file', () =>
    {
        const config = { ...baseConfig, trustProxy: 2, useSecureCookie: true, useSecureHeaders: true };
        const env = { TRUST_PROXY: '1', USE_SECURE_COOKIE: 'auto', USE_SECURE_HEADERS: 'false' };

        expect(buildHTTPSettings(config, env)).to.deep.equal({
            trustProxy: 1,
            useSecureCookie: 'auto',
            useSecureHeaders: false,
        });
    });

    it('treats empty environment variables as unset', () =>
    {
        const config = { ...baseConfig, trustProxy: 2, useSecureCookie: true, useSecureHeaders: false };
        const env = { TRUST_PROXY: '', USE_SECURE_COOKIE: '  ', USE_SECURE_HEADERS: '' };

        expect(buildHTTPSettings(config, env)).to.deep.equal({
            trustProxy: 2,
            useSecureCookie: true,
            useSecureHeaders: false,
        });
    });

    it('parses booleans regardless of case and padding', () =>
    {
        const env = { USE_SECURE_COOKIE: ' TRUE ', USE_SECURE_HEADERS: 'False' };
        const settings = buildHTTPSettings(baseConfig, env);

        expect(settings.useSecureCookie).to.equal(true);
        expect(settings.useSecureHeaders).to.equal(false);
    });

    it('rejects environment variables it cannot parse', () =>
    {
        expect(() => buildHTTPSettings(baseConfig, { USE_SECURE_HEADERS: 'no' })).to.throw('USE_SECURE_HEADERS');
        expect(() => buildHTTPSettings(baseConfig, { USE_SECURE_HEADERS: 'auto' })).to.throw('USE_SECURE_HEADERS');
        expect(() => buildHTTPSettings(baseConfig, { USE_SECURE_COOKIE: 'yes' })).to.throw('USE_SECURE_COOKIE');
        expect(() => buildHTTPSettings(baseConfig, { TRUST_PROXY: 'true' })).to.throw('TRUST_PROXY');
        expect(() => buildHTTPSettings(baseConfig, { TRUST_PROXY: '-1' })).to.throw('TRUST_PROXY');
        expect(() => buildHTTPSettings(baseConfig, { TRUST_PROXY: '0x2' })).to.throw('TRUST_PROXY');
        expect(() => buildHTTPSettings(baseConfig, { TRUST_PROXY: '1e1' })).to.throw('TRUST_PROXY');
    });

    it('rejects config file values it cannot parse', () =>
    {
        const build = (http : Record<string, unknown>) => () => buildHTTPSettings({ ...baseConfig, ...http }, {});

        expect(build({ trustProxy: 1.5 })).to.throw('http.trustProxy');
        expect(build({ trustProxy: true })).to.throw('http.trustProxy');
        expect(build({ useSecureHeaders: 'nope' })).to.throw('http.useSecureHeaders');
        expect(build({ useSecureHeaders: 1 })).to.throw('http.useSecureHeaders');
        expect(build({ useSecureCookie: 'sometimes' })).to.throw('http.useSecureCookie');
    });

    it('rejects the http.secure setting it replaced', () =>
    {
        expect(() => buildHTTPSettings({ ...baseConfig, secure: false }, {})).to.throw('http.useSecureCookie');
    });
});

//----------------------------------------------------------------------------------------------------------------------
