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
            enableSecureCookie: 'auto',
            enableSecureHeaders: true,
        });
    });

    it('uses the config file values', () =>
    {
        const config = { ...baseConfig, trustProxy: 2, enableSecureCookie: true, enableSecureHeaders: false };

        expect(buildHTTPSettings(config, {})).to.deep.equal({
            trustProxy: 2,
            enableSecureCookie: true,
            enableSecureHeaders: false,
        });
    });

    it('lets environment variables win over the config file', () =>
    {
        const config = { ...baseConfig, trustProxy: 2, enableSecureCookie: true, enableSecureHeaders: true };
        const env = { TRUST_PROXY: '1', ENABLE_SECURE_COOKIE: 'auto', ENABLE_SECURE_HEADERS: 'false' };

        expect(buildHTTPSettings(config, env)).to.deep.equal({
            trustProxy: 1,
            enableSecureCookie: 'auto',
            enableSecureHeaders: false,
        });
    });

    it('parses booleans regardless of case and padding', () =>
    {
        const env = { ENABLE_SECURE_COOKIE: ' TRUE ', ENABLE_SECURE_HEADERS: 'False' };
        const settings = buildHTTPSettings(baseConfig, env);

        expect(settings.enableSecureCookie).to.equal(true);
        expect(settings.enableSecureHeaders).to.equal(false);
    });

    it('rejects values it cannot parse', () =>
    {
        expect(() => buildHTTPSettings(baseConfig, { ENABLE_SECURE_HEADERS: 'no' })).to.throw('ENABLE_SECURE_HEADERS');
        expect(() => buildHTTPSettings(baseConfig, { ENABLE_SECURE_HEADERS: 'auto' }))
            .to.throw('ENABLE_SECURE_HEADERS');
        expect(() => buildHTTPSettings(baseConfig, { ENABLE_SECURE_COOKIE: 'yes' })).to.throw('ENABLE_SECURE_COOKIE');
        expect(() => buildHTTPSettings(baseConfig, { TRUST_PROXY: 'true' })).to.throw('TRUST_PROXY');
        expect(() => buildHTTPSettings(baseConfig, { TRUST_PROXY: '' })).to.throw('TRUST_PROXY');
        expect(() => buildHTTPSettings(baseConfig, { TRUST_PROXY: '-1' })).to.throw('TRUST_PROXY');
        expect(() => buildHTTPSettings({ ...baseConfig, trustProxy: 1.5 }, {})).to.throw('http.trustProxy');
    });
});

//----------------------------------------------------------------------------------------------------------------------
