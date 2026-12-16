//----------------------------------------------------------------------------------------------------------------------
// Tests for the Call of Cthulhu derived stats migration
//----------------------------------------------------------------------------------------------------------------------

/* eslint-disable @typescript-eslint/no-unused-expressions */

import { expect } from 'chai';

import {
    downgradeDetails,
    upgradeDetails,
} from '../../../src/server/src/knex/migrations/20261215000000_coc_derived_stats.ts';
import {
    upgradeDetails as upgradeEraDetails,
} from '../../../src/server/src/knex/migrations/20261215000001_coc_era.ts';
import { CoCDetailsSchema } from '../../../src/systems/src/coc/schemas/character.ts';

//----------------------------------------------------------------------------------------------------------------------
// Test Data
//----------------------------------------------------------------------------------------------------------------------

const storedStatsDetails = {
    biography: { age: 42, birthplace: 'Boston', name: 'Harvey', occupation: 'Journalist', pronouns: '', residence: '' },
    characteristics: {
        strength: 20,
        dexterity: 60,
        intelligence: 85,
        constitution: 70,
        appearance: 85,
        power: 45,
        size: 80,
        education: 80,
    },
    skills: [ { name: 'Spot Hidden', defaultValue: 25, value: 50, used: false } ],
    movement: 6,
    luck: { value: 40, max: 99, starting: 45 },
    sanity: { value: 38, max: 99 },
    hitPoints: { value: 11, max: 15 },
    magicPoints: { value: 7, max: 9 },
    status: {
        temporaryInsanity: false,
        indefiniteInsanity: false,
        majorWound: false,
        unconscious: false,
        dying: false,
    },
    weapons: [
        {
            name: 'Unknown',
            damage: '1d3 + {damageBonus}',
            range: 'Touch',
            attacks: '1',
            ammo: null,
            malfunction: null,
            notes: '',
            skill: 'Fighting (Brawl)',
            reference: 'Coc-IH:250',
            official: true,
            scope: 'public',
        },
        {
            name: 'Unknown',
            damage: '1d10',
            range: '15 yards',
            attacks: '1',
            ammo: '6',
            malfunction: 100,
            notes: '',
            skill: 'Firearms (Handgun)',
            reference: '',
            official: false,
            scope: 'user',
        },
    ],
    backstory: {
        description: '',
        ideology: '',
        significantPeople: '',
        meaningfulLocations: '',
        treasuredPossession: '',
        traits: '',
        injuries: '',
        phobias: '',
        arcaneTomes: '',
        encounters: '',
    },
    gear: [ 'Notebook' ],
    wealth: { cash: 20, assets: '', spendingLevel: '' },
};

//----------------------------------------------------------------------------------------------------------------------

describe('CoC derived stats migration', () =>
{
    describe('upgradeDetails()', () =>
    {
        it('keeps only the current values', () =>
        {
            const upgraded = upgradeDetails(storedStatsDetails);

            expect(upgraded.hitPoints).to.equal(11);
            expect(upgraded.magicPoints).to.equal(7);
            expect(upgraded.sanity).to.equal(38);
            expect(upgraded.luck).to.deep.equal({ value: 40, starting: 45 });
            expect(upgraded).to.not.have.property('movement');
        });

        it('produces details the current schema accepts, once the later migrations have run', () =>
        {
            const result = CoCDetailsSchema.safeParse(upgradeEraDetails(upgradeDetails(storedStatsDetails)));
            expect(result.success).to.be.true;
        });

        it('starts luck from its current value when no starting value was stored', () =>
        {
            const upgraded = upgradeDetails({ ...storedStatsDetails, luck: { value: 55, max: 99 } });
            expect(upgraded.luck).to.deep.equal({ value: 55, starting: 55 });
        });

        it('renames the placeholder weapon and leaves a weapon the user named the same alone', () =>
        {
            const upgraded = upgradeDetails(storedStatsDetails) as typeof storedStatsDetails;

            expect(upgraded.weapons[0]?.name).to.equal('Unarmed');
            expect(upgraded.weapons[0]?.reference).to.equal('CoC-IH:250');
            expect(upgraded.weapons[1]?.name).to.equal('Unknown');
        });

        it('leaves already upgraded details as they are', () =>
        {
            const upgraded = upgradeDetails(storedStatsDetails);
            expect(upgradeDetails(upgraded)).to.deep.equal(upgraded);
        });

        it('raises stats below zero to zero', () =>
        {
            const upgraded = upgradeDetails({
                ...storedStatsDetails,
                hitPoints: { value: -2, max: 15 },
                magicPoints: { value: -1, max: 9 },
                sanity: { value: -5, max: 99 },
                luck: { value: -3, max: 99, starting: -4 },
            });

            expect(upgraded.hitPoints).to.equal(0);
            expect(upgraded.magicPoints).to.equal(0);
            expect(upgraded.sanity).to.equal(0);
            expect(upgraded.luck).to.deep.equal({ value: 0, starting: 0 });
        });

        it('zeroes stats that are missing or malformed', () =>
        {
            const upgraded = upgradeDetails({ ...storedStatsDetails, hitPoints: undefined, sanity: { value: 'lots' } });

            expect(upgraded.hitPoints).to.equal(0);
            expect(upgraded.sanity).to.equal(0);
        });
    });

    describe('downgradeDetails()', () =>
    {
        it('restores the stored maximums and move rate from the characteristics', () =>
        {
            const downgraded = downgradeDetails(upgradeDetails(storedStatsDetails));

            expect(downgraded.hitPoints).to.deep.equal({ value: 11, max: 15 });
            expect(downgraded.magicPoints).to.deep.equal({ value: 7, max: 9 });
            expect(downgraded.sanity).to.deep.equal({ value: 38, max: 99 });
            expect(downgraded.luck).to.deep.equal({ value: 40, max: 99, starting: 45 });
            expect(downgraded.movement).to.equal(7);
        });
    });
});

//----------------------------------------------------------------------------------------------------------------------
