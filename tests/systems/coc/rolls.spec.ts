//----------------------------------------------------------------------------------------------------------------------
// Tests for the Call of Cthulhu Percentile Rolls Engine
//----------------------------------------------------------------------------------------------------------------------

import { expect } from 'chai';

import {
    SuccessLevel,
    buildPercentileRoll,
    getSuccessLevel,
    isSkillCheckEarned,
    isSuccess,
    rollPercentile,
} from '../../../src/systems/src/coc/engines/rolls.ts';

//----------------------------------------------------------------------------------------------------------------------

// Feeds the dice a fixed run of faces (0 to 9), in the order they are thrown: units first, then each tens die.
function fixedDice(...faces : number[]) : () => number
{
    let index = 0;
    return () =>
    {
        const face = faces[index % faces.length];
        index += 1;
        return face / 10;
    };
}

//----------------------------------------------------------------------------------------------------------------------

describe('CoC percentile rolls', () =>
{
    describe('buildPercentileRoll()', () =>
    {
        it('combines a tens die and a units die', () =>
        {
            expect(buildPercentileRoll(4, [ 3 ], 0).result).to.equal(34);
        });

        it('reads double zero as 100', () =>
        {
            expect(buildPercentileRoll(0, [ 0 ], 0).result).to.equal(100);
        });

        it('reads a zero tens die with any other units die as a single digit', () =>
        {
            expect(buildPercentileRoll(7, [ 0 ], 0).result).to.equal(7);
        });

        it('keeps the lowest tens die with a bonus die', () =>
        {
            const roll = buildPercentileRoll(4, [ 7, 2 ], 1);

            expect(roll.result).to.equal(24);
            expect(roll.keptTens).to.equal(2);
        });

        it('keeps the highest tens die with a penalty die', () =>
        {
            const roll = buildPercentileRoll(4, [ 7, 2 ], -1);

            expect(roll.result).to.equal(74);
            expect(roll.keptTens).to.equal(7);
        });

        it('treats a zero tens die as the worst choice when the units die is also zero', () =>
        {
            expect(buildPercentileRoll(0, [ 0, 5 ], 1).result).to.equal(50);
            expect(buildPercentileRoll(0, [ 0, 5 ], -1).result).to.equal(100);
        });
    });

    describe('rollPercentile()', () =>
    {
        it('throws one tens die for a plain roll', () =>
        {
            const roll = rollPercentile(0, fixedDice(5, 4));

            expect(roll.tens).to.deep.equal([ 4 ]);
            expect(roll.result).to.equal(45);
        });

        it('throws an extra tens die for each bonus or penalty die', () =>
        {
            expect(rollPercentile(2, fixedDice(5, 4, 8, 1)).tens).to.deep.equal([ 4, 8, 1 ]);
            expect(rollPercentile(-1, fixedDice(5, 4, 8)).result).to.equal(85);
        });

        it('never throws more than two extra dice', () =>
        {
            expect(rollPercentile(9, fixedDice(1)).tens).to.have.length(3);
            expect(rollPercentile(-9, fixedDice(1)).tens).to.have.length(3);
        });

        it('always lands between 1 and 100', () =>
        {
            for(let index = 0; index < 500; index++)
            {
                expect(rollPercentile((index % 5) - 2).result).to.be.within(1, 100);
            }
        });
    });

    describe('getSuccessLevel()', () =>
    {
        it('grades a roll against the target, its half and its fifth', () =>
        {
            expect(getSuccessLevel(61, 60)).to.equal(SuccessLevel.FAILURE);
            expect(getSuccessLevel(60, 60)).to.equal(SuccessLevel.REGULAR);
            expect(getSuccessLevel(30, 60)).to.equal(SuccessLevel.HARD);
            expect(getSuccessLevel(12, 60)).to.equal(SuccessLevel.EXTREME);
        });

        it('rounds the half and the fifth down', () =>
        {
            expect(getSuccessLevel(17, 35)).to.equal(SuccessLevel.HARD);
            expect(getSuccessLevel(18, 35)).to.equal(SuccessLevel.REGULAR);
            expect(getSuccessLevel(7, 35)).to.equal(SuccessLevel.EXTREME);
            expect(getSuccessLevel(8, 35)).to.equal(SuccessLevel.HARD);
        });

        it('always makes 01 a critical, even against a target of nothing', () =>
        {
            expect(getSuccessLevel(1, 0)).to.equal(SuccessLevel.CRITICAL);
            expect(getSuccessLevel(1, 90)).to.equal(SuccessLevel.CRITICAL);
        });

        it('always makes 100 a fumble', () =>
        {
            expect(getSuccessLevel(100, 99)).to.equal(SuccessLevel.FUMBLE);
        });

        it('fumbles on 96 and up only when the target is under 50', () =>
        {
            expect(getSuccessLevel(96, 49)).to.equal(SuccessLevel.FUMBLE);
            expect(getSuccessLevel(95, 49)).to.equal(SuccessLevel.FAILURE);
            expect(getSuccessLevel(96, 50)).to.equal(SuccessLevel.FAILURE);
            expect(getSuccessLevel(99, 80)).to.equal(SuccessLevel.FAILURE);
        });
    });

    describe('isSuccess()', () =>
    {
        it('counts everything but a failure and a fumble', () =>
        {
            expect(isSuccess(SuccessLevel.REGULAR)).to.equal(true);
            expect(isSuccess(SuccessLevel.CRITICAL)).to.equal(true);
            expect(isSuccess(SuccessLevel.FAILURE)).to.equal(false);
            expect(isSuccess(SuccessLevel.FUMBLE)).to.equal(false);
        });
    });

    describe('isSkillCheckEarned()', () =>
    {
        it('earns a check on a plain success', () =>
        {
            expect(isSkillCheckEarned('Spot Hidden', SuccessLevel.REGULAR, 0)).to.equal(true);
        });

        it('earns a check on a success made despite penalty dice', () =>
        {
            expect(isSkillCheckEarned('Spot Hidden', SuccessLevel.HARD, -1)).to.equal(true);
        });

        it('earns nothing on a failure', () =>
        {
            expect(isSkillCheckEarned('Spot Hidden', SuccessLevel.FAILURE, 0)).to.equal(false);
        });

        it('earns nothing when bonus dice helped', () =>
        {
            expect(isSkillCheckEarned('Spot Hidden', SuccessLevel.EXTREME, 1)).to.equal(false);
        });

        it('never earns a check for Credit Rating or Cthulhu Mythos', () =>
        {
            expect(isSkillCheckEarned('Credit Rating', SuccessLevel.REGULAR, 0)).to.equal(false);
            expect(isSkillCheckEarned('Cthulhu Mythos', SuccessLevel.CRITICAL, 0)).to.equal(false);
        });
    });
});

//----------------------------------------------------------------------------------------------------------------------
