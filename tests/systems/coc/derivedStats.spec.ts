//----------------------------------------------------------------------------------------------------------------------
// Tests for the Call of Cthulhu Derived Stats Engine
//----------------------------------------------------------------------------------------------------------------------

import { expect } from 'chai';

import {
    applyDamage,
    buildDerivedStats,
    buildStartingStats,
    calculateMaxHitPoints,
    calculateMaxMagicPoints,
    calculateMaxSanity,
    calculateMoveRate,
    calculateSkillBase,
    calculateSkillPointBudget,
    calculateSkillPointsSpent,
    calculateSkillValue,
    formatDamage,
    formatRange,
    getDamageBonus,
    listDamageParts,
} from '../../../src/systems/src/coc/engines/derivedStats.ts';
import { cocDefaults } from '../../../src/systems/src/coc/definition.ts';
import type { CoCCharacteristics, CoCSkill, CoCStatus } from '../../../src/systems/src/coc/models.ts';

//----------------------------------------------------------------------------------------------------------------------
// Test Data
//----------------------------------------------------------------------------------------------------------------------

const baseCharacteristics : CoCCharacteristics = {
    strength: 50,
    dexterity: 50,
    intelligence: 50,
    constitution: 50,
    appearance: 50,
    power: 50,
    size: 50,
    education: 50,
};

const healthy : CoCStatus = {
    temporaryInsanity: false,
    indefiniteInsanity: false,
    majorWound: false,
    unconscious: false,
    dying: false,
};

function withChars(overrides : Partial<CoCCharacteristics>) : CoCCharacteristics
{
    return { ...baseCharacteristics, ...overrides };
}

function buildSkill(overrides : Partial<CoCSkill>) : CoCSkill
{
    return { name: 'Test', defaultValue: 10, value: null, used: false, ...overrides };
}

//----------------------------------------------------------------------------------------------------------------------

describe('CoC derived stats', () =>
{
    describe('calculateSkillBase()', () =>
    {
        it('is the default for an ordinary skill, whatever its value', () =>
        {
            expect(calculateSkillBase(buildSkill({ defaultValue: 25, value: 60 }), baseCharacteristics)).to.equal(25);
        });

        it('follows the characteristic for Language (Own) and half of it for Dodge', () =>
        {
            const chars = withChars({ education: 70, dexterity: 55 });

            const language = buildSkill({ defaultValue: null, characteristic: 'education' });
            const dodge = buildSkill({ defaultValue: null, characteristic: 'dexterity', half: true });

            expect(calculateSkillBase(language, chars)).to.equal(70);
            expect(calculateSkillBase(dodge, chars)).to.equal(27);
        });

        it('is zero for a skill with no default at all', () =>
        {
            expect(calculateSkillBase(buildSkill({ defaultValue: null }), baseCharacteristics)).to.equal(0);
        });
    });

    describe('calculateSkillPointsSpent()', () =>
    {
        it('adds up what each skill has above its base', () =>
        {
            const skills = [
                buildSkill({ name: 'Spot Hidden', defaultValue: 25, value: 60 }),
                buildSkill({ name: 'Dodge', defaultValue: null, characteristic: 'dexterity', half: true, value: 40 }),
                buildSkill({ name: 'Credit Rating', defaultValue: 0, value: 30 }),
            ];

            expect(calculateSkillPointsSpent(skills, baseCharacteristics)).to.equal(35 + 15 + 30);
        });

        it('counts nothing for skills left at their base or never given a value', () =>
        {
            const skills = [
                buildSkill({ defaultValue: 20, value: 20 }),
                buildSkill({ defaultValue: 20, value: null }),
            ];

            expect(calculateSkillPointsSpent(skills, baseCharacteristics)).to.equal(0);
        });

        it('does not refund a skill sitting below its base', () =>
        {
            const skills = [
                buildSkill({ defaultValue: 20, value: 5 }),
                buildSkill({ defaultValue: 20, value: 30 }),
            ];

            expect(calculateSkillPointsSpent(skills, baseCharacteristics)).to.equal(10);
        });

        it('leaves Cthulhu Mythos out', () =>
        {
            const skills = [ buildSkill({ name: 'Cthulhu Mythos', defaultValue: 0, value: 12 }) ];
            expect(calculateSkillPointsSpent(skills, baseCharacteristics)).to.equal(0);
        });
    });

    describe('calculateSkillPointBudget()', () =>
    {
        it('gives EDU x 4 occupation points and INT x 2 personal interest points', () =>
        {
            const budget = calculateSkillPointBudget(withChars({ education: 70, intelligence: 60 }));
            expect(budget).to.deep.equal({ occupation: 280, personalInterest: 120 });
        });
    });

    describe('calculateSkillValue()', () =>
    {
        it('uses the value put into the skill', () =>
        {
            expect(calculateSkillValue(buildSkill({ value: 45 }), baseCharacteristics)).to.equal(45);
        });

        it('keeps an explicit value of zero', () =>
        {
            expect(calculateSkillValue(buildSkill({ value: 0 }), baseCharacteristics)).to.equal(0);
        });

        it('falls back to the fixed base', () =>
        {
            expect(calculateSkillValue(buildSkill({ defaultValue: 25 }), baseCharacteristics)).to.equal(25);
        });

        it('bases Language (Own) on the whole characteristic', () =>
        {
            const skill = buildSkill({ defaultValue: null, characteristic: 'education' });
            expect(calculateSkillValue(skill, withChars({ education: 75 }))).to.equal(75);
        });

        it('bases Dodge on half the characteristic, rounded down', () =>
        {
            const skill = buildSkill({ defaultValue: null, characteristic: 'dexterity', half: true });
            expect(calculateSkillValue(skill, withChars({ dexterity: 61 }))).to.equal(30);
        });
    });

    describe('calculateMaxHitPoints()', () =>
    {
        it('is a tenth of CON + SIZ, rounded down', () =>
        {
            expect(calculateMaxHitPoints(withChars({ constitution: 70, size: 80 }))).to.equal(15);
            expect(calculateMaxHitPoints(withChars({ constitution: 45, size: 64 }))).to.equal(10);
        });
    });

    describe('calculateMaxMagicPoints()', () =>
    {
        it('is a fifth of POW, rounded down', () =>
        {
            expect(calculateMaxMagicPoints(withChars({ power: 45 }))).to.equal(9);
            expect(calculateMaxMagicPoints(withChars({ power: 49 }))).to.equal(9);
        });
    });

    describe('calculateMaxSanity()', () =>
    {
        it('is 99 without any Cthulhu Mythos', () =>
        {
            expect(calculateMaxSanity([], baseCharacteristics)).to.equal(99);
        });

        it('drops by the Cthulhu Mythos skill', () =>
        {
            const skills = [ buildSkill({ name: 'Cthulhu Mythos', defaultValue: 0, value: 12 }) ];
            expect(calculateMaxSanity(skills, baseCharacteristics)).to.equal(87);
        });
    });

    describe('calculateMoveRate()', () =>
    {
        it('is 7 when STR and DEX are both under SIZ', () =>
        {
            expect(calculateMoveRate(withChars({ strength: 40, dexterity: 45, size: 60 }), 25)).to.equal(7);
        });

        it('is 8 when only one of STR and DEX beats SIZ', () =>
        {
            expect(calculateMoveRate(withChars({ strength: 70, dexterity: 45, size: 60 }), 25)).to.equal(8);
        });

        it('is 8 when all three are equal', () =>
        {
            expect(calculateMoveRate(baseCharacteristics, 25)).to.equal(8);
        });

        it('is 9 when STR and DEX both beat SIZ', () =>
        {
            expect(calculateMoveRate(withChars({ strength: 70, dexterity: 65, size: 60 }), 25)).to.equal(9);
        });

        it('drops one for each decade from the forties, to a most of five', () =>
        {
            expect(calculateMoveRate(baseCharacteristics, 39)).to.equal(8);
            expect(calculateMoveRate(baseCharacteristics, 40)).to.equal(7);
            expect(calculateMoveRate(baseCharacteristics, 59)).to.equal(6);
            expect(calculateMoveRate(baseCharacteristics, 80)).to.equal(3);
            expect(calculateMoveRate(baseCharacteristics, 120)).to.equal(3);
        });
    });

    describe('getDamageBonus()', () =>
    {
        const cases : [ number, string, number ][] = [
            [ 2, '-2', -2 ],
            [ 64, '-2', -2 ],
            [ 65, '-1', -1 ],
            [ 84, '-1', -1 ],
            [ 85, '0', 0 ],
            [ 124, '0', 0 ],
            [ 125, '1d4', 1 ],
            [ 164, '1d4', 1 ],
            [ 165, '1d6', 2 ],
            [ 204, '1d6', 2 ],
            [ 205, '2d6', 3 ],
            [ 284, '2d6', 3 ],
            [ 285, '3d6', 4 ],
            [ 364, '3d6', 4 ],
            [ 365, '4d6', 5 ],
            [ 524, '5d6', 6 ],
            [ 525, '6d6', 7 ],
        ];

        for(const [ total, bonus, build ] of cases)
        {
            it(`gives ${ bonus } and build ${ build } at STR + SIZ ${ total }`, () =>
            {
                const characteristics = withChars({ strength: total - 1, size: 1 });
                expect(getDamageBonus(characteristics)).to.deep.equal({ bonus, build });
            });
        }
    });

    describe('formatDamage()', () =>
    {
        it('adds a dice bonus', () =>
        {
            expect(formatDamage('1d3 + {damageBonus}', '1d4')).to.equal('1d3 + 1d4');
        });

        it('subtracts a penalty', () =>
        {
            expect(formatDamage('1d8 + 1 + {damageBonus}', '-2')).to.equal('1d8 + 1 - 2');
        });

        it('drops a bonus of nothing', () =>
        {
            expect(formatDamage('1d3 + {damageBonus}', '0')).to.equal('1d3');
        });

        it('halves a dice bonus', () =>
        {
            expect(formatDamage('1d3 + ({damageBonus} / 2)', '1d6')).to.equal('1d3 + (1d6 / 2)');
        });

        it('halves a penalty toward zero', () =>
        {
            expect(formatDamage('1d3 + ({damageBonus} / 2)', '-2')).to.equal('1d3 - 1');
            expect(formatDamage('1d3 + ({damageBonus} / 2)', '-1')).to.equal('1d3');
        });

        it('leaves damage without a bonus alone', () =>
        {
            expect(formatDamage('2d6 + 4', '1d4')).to.equal('2d6 + 4');
        });
    });

    describe('buildStartingStats()', () =>
    {
        it('starts hit points and magic points full, and sanity at POW', () =>
        {
            const characteristics = withChars({ constitution: 70, size: 80, power: 45 });
            expect(buildStartingStats(characteristics)).to.deep.equal({ hitPoints: 15, magicPoints: 9, sanity: 45 });
        });
    });

    describe('applyDamage()', () =>
    {
        it('takes a light hit without any condition', () =>
        {
            expect(applyDamage(12, healthy, 3, 12)).to.deep.equal({ hitPoints: 9, status: healthy });
        });

        it('marks a major wound when one hit takes half of maximum or more', () =>
        {
            const result = applyDamage(12, healthy, 6, 12);

            expect(result.hitPoints).to.equal(6);
            expect(result.status.majorWound).to.equal(true);
            expect(result.status.dying).to.equal(false);
        });

        it('does not round half of an odd maximum', () =>
        {
            expect(applyDamage(13, healthy, 7, 13).status.majorWound).to.equal(true);
            expect(applyDamage(13, healthy, 6, 13).status.majorWound).to.equal(false);
        });

        it('does not add small hits together into a major wound', () =>
        {
            const first = applyDamage(12, healthy, 4, 12);
            const second = applyDamage(first.hitPoints, first.status, 4, 12);

            expect(second.hitPoints).to.equal(4);
            expect(second.status.majorWound).to.equal(false);
        });

        it('knocks out an investigator who reaches zero without a major wound', () =>
        {
            const result = applyDamage(3, healthy, 3, 12);

            expect(result.hitPoints).to.equal(0);
            expect(result.status.unconscious).to.equal(true);
            expect(result.status.dying).to.equal(false);
        });

        it('leaves an investigator who reaches zero with a major wound dying', () =>
        {
            const result = applyDamage(3, { ...healthy, majorWound: true }, 5, 12);

            expect(result.hitPoints).to.equal(0);
            expect(result.status.dying).to.equal(true);
            expect(result.status.unconscious).to.equal(false);
        });

        it('never drops below zero', () =>
        {
            expect(applyDamage(4, healthy, 40, 12).hitPoints).to.equal(0);
        });

        it('keeps conditions that were already set', () =>
        {
            const status = { ...healthy, temporaryInsanity: true, unconscious: true };
            expect(applyDamage(10, status, 1, 12).status).to.deep.equal(status);
        });

        it('ignores damage of nothing', () =>
        {
            expect(applyDamage(0, healthy, 0, 12)).to.deep.equal({ hitPoints: 0, status: healthy });
        });

        it('marks no major wound on a sheet without a maximum yet', () =>
        {
            expect(applyDamage(5, healthy, 3, 0).status.majorWound).to.equal(false);
        });
    });

    describe('buildDerivedStats()', () =>
    {
        it('derives the whole set from the sheet', () =>
        {
            const details = {
                ...cocDefaults,
                biography: { ...cocDefaults.biography, age: 42 },
                characteristics: withChars({ strength: 20, constitution: 70, size: 80, dexterity: 60, power: 45 }),
            };

            expect(buildDerivedStats(details)).to.deep.equal({
                maxHitPoints: 15,
                maxMagicPoints: 9,
                maxSanity: 99,
                maxLuck: 99,
                moveRate: 6,
                damageBonus: '0',
                build: 0,
            });
        });
    });

    describe('formatRange()', () =>
    {
        it('works out a range that depends on a characteristic, rounding down', () =>
        {
            expect(formatRange('{strength} / 5 yards', withChars({ strength: 64 }))).to.equal('12 yards');
        });

        it('leaves a plain range alone', () =>
        {
            expect(formatRange('15 yards', baseCharacteristics)).to.equal('15 yards');
            expect(formatRange('10 / 20 / 50 yards', baseCharacteristics)).to.equal('10 / 20 / 50 yards');
        });

        it('leaves a placeholder that names no characteristic as it is', () =>
        {
            expect(formatRange('{reach} yards', baseCharacteristics)).to.equal('{reach} yards');
        });
    });

    describe('listDamageParts()', () =>
    {
        it('gives a plain formula as one rollable part', () =>
        {
            expect(listDamageParts('1d10 + 2', '0')).to.deep.equal([ { text: '1d10 + 2', expression: '1d10 + 2' } ]);
        });

        it('fills in the damage bonus', () =>
        {
            expect(listDamageParts('1d8 + {damageBonus}', '1d4'))
                .to.deep.equal([ { text: '1d8 + 1d4', expression: '1d8 + 1d4' } ]);
            expect(listDamageParts('1d8 + {damageBonus}', '-1'))
                .to.deep.equal([ { text: '1d8 - 1', expression: '1d8 - 1' } ]);
        });

        it('rounds half a dice damage bonus down when rolling it', () =>
        {
            expect(listDamageParts('1d3 + ({damageBonus} / 2)', '1d4'))
                .to.deep.equal([ { text: '1d3 + (1d4 / 2)', expression: '1d3 + floor(1d4 / 2)' } ]);
        });

        it('keeps half a damage bonus in one part when there is no bonus to halve', () =>
        {
            expect(listDamageParts('1d3 + ({damageBonus} / 2)', '0'))
                .to.deep.equal([ { text: '1d3', expression: '1d3' } ]);
        });

        it('splits damage that changes with range into one part each', () =>
        {
            expect(listDamageParts('4d6 + 2 / 2d6 + 1 / 1d4', '0')).to.deep.equal([
                { text: '4d6 + 2', expression: '4d6 + 2' },
                { text: '2d6 + 1', expression: '2d6 + 1' },
                { text: '1d4', expression: '1d4' },
            ]);
        });

        it('does not roll a blast radius', () =>
        {
            expect(listDamageParts('4d10 / 3 yards', '0')).to.deep.equal([
                { text: '4d10', expression: '4d10' },
                { text: '3 yards', expression: null },
            ]);
        });

        it('rolls the dice and leaves the effect words out', () =>
        {
            expect(listDamageParts('2d6 + burn', '0')).to.deep.equal([ { text: '2d6 + burn', expression: '2d6' } ]);
            expect(listDamageParts('1d10 + 1d3 burn', '0'))
                .to.deep.equal([ { text: '1d10 + 1d3 burn', expression: '1d10 + 1d3' } ]);
        });

        it('has nothing to roll for an effect with no dice', () =>
        {
            expect(listDamageParts('stun', '0')).to.deep.equal([ { text: 'stun', expression: null } ]);
        });

        it('is empty for a blank entry', () =>
        {
            expect(listDamageParts('', '0')).to.deep.equal([]);
        });
    });
});

//----------------------------------------------------------------------------------------------------------------------
