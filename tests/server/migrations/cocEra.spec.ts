//----------------------------------------------------------------------------------------------------------------------
// Tests for the Call of Cthulhu era migration
//----------------------------------------------------------------------------------------------------------------------

import { expect } from 'chai';

import { downgradeDetails, upgradeDetails } from '../../../src/server/src/knex/migrations/20261215000001_coc_era.ts';

//----------------------------------------------------------------------------------------------------------------------

describe('CoC era migration', () =>
{
    it('puts a sheet with no era in the 1920s', () =>
    {
        expect(upgradeDetails({ sanity: 50 })).to.deep.equal({ sanity: 50, era: '1920s' });
    });

    it('leaves an era that is already set alone', () =>
    {
        expect(upgradeDetails({ era: 'modern' })).to.deep.equal({ era: 'modern' });
    });

    it('replaces an era the sheet would reject', () =>
    {
        expect(upgradeDetails({ era: 'gaslight' })).to.deep.equal({ era: '1920s' });
    });

    it('removes the era on the way back down', () =>
    {
        expect(downgradeDetails({ sanity: 50, era: 'modern' })).to.deep.equal({ sanity: 50 });
    });
});

//----------------------------------------------------------------------------------------------------------------------
