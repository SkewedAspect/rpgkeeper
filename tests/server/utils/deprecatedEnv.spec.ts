//----------------------------------------------------------------------------------------------------------------------
// Tests for Deprecated Environment Variables
//----------------------------------------------------------------------------------------------------------------------

import { expect } from 'chai';

import { mapDeprecatedEnv } from '../../../src/server/src/utils/deprecatedEnv.ts';

//----------------------------------------------------------------------------------------------------------------------

describe('Deprecated Environment Variables', () =>
{
    it('maps the old Google names to the new ones and warns about each', () =>
    {
        const env : Record<string, string | undefined> = { CLIENT_ID: 'old-id', CLIENT_SECRET: 'old-secret' };
        const warnings = mapDeprecatedEnv(env);

        expect(env).to.include({ GOOGLE_CLIENT_ID: 'old-id', GOOGLE_CLIENT_SECRET: 'old-secret' });
        expect(warnings).to.have.lengthOf(2);
        expect(warnings[0]).to.include('GOOGLE_CLIENT_ID');
        expect(warnings[1]).to.include('GOOGLE_CLIENT_SECRET');
    });

    it('never puts a value in a warning', () =>
    {
        const warnings = mapDeprecatedEnv({ CLIENT_ID: 'old-id', CLIENT_SECRET: 'old-secret' });

        expect(warnings.join(' ')).to.not.include('old-id');
        expect(warnings.join(' ')).to.not.include('old-secret');
    });

    it('keeps the new value when both are set, and says the old one is ignored', () =>
    {
        const env = { CLIENT_ID: 'old-id', GOOGLE_CLIENT_ID: 'new-id' };
        const warnings = mapDeprecatedEnv(env);

        expect(env.GOOGLE_CLIENT_ID).to.equal('new-id');
        expect(warnings).to.have.lengthOf(1);
        expect(warnings[0]).to.include('ignored');
    });

    it('treats an empty new name as unset', () =>
    {
        const env = { CLIENT_ID: 'old-id', GOOGLE_CLIENT_ID: '' };
        mapDeprecatedEnv(env);

        expect(env.GOOGLE_CLIENT_ID).to.equal('old-id');
    });

    it('stays quiet when no old names are set', () =>
    {
        const env = { CLIENT_ID: '', GOOGLE_CLIENT_ID: 'new-id' };

        expect(mapDeprecatedEnv(env)).to.deep.equal([]);
        expect(env).to.deep.equal({ CLIENT_ID: '', GOOGLE_CLIENT_ID: 'new-id' });
    });
});

//----------------------------------------------------------------------------------------------------------------------
