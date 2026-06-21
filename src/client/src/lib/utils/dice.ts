//----------------------------------------------------------------------------------------------------------------------
// DiceUtil
//----------------------------------------------------------------------------------------------------------------------

import _ from 'lodash';

// Models
import type { RollResult } from '@rpgk/core';
import type { EoteCritical } from '@rpgk/systems/eote/models';

// Dice Systems
import { fudgeChoices } from './dice-systems/fudge';
import {
    cancelEotEResults,
    criticals,
    eoteChoices,
    eoteDiceSortOrder,
    eoteResultsSortOrder,
    findCritical,
} from './dice-systems/eote';

// Utils
import { dice as rollDice } from '@rpgk/core/utils/dice';

//----------------------------------------------------------------------------------------------------------------------

/**
 * Rolls a random die, of the given sides.
 *
 * @param [sides=1] - The number of sides of the die to roll.
 *
 * @returns Returns a random number.
 */
function randomDieRoll(sides = 1) : number
{
    return Math.floor(Math.random() * sides);
}

/**
 * Chooses an item form a list at random.
 *
 * @param choices - The list to choose an item out of.
 *
 * @returns Returns an item from the list, randomly chosen.
 */
function randomChoice<T>(choices : T[]) : T
{
    return choices[randomDieRoll(choices.length)];
}

//----------------------------------------------------------------------------------------------------------------------

class DiceUtil
{
    public eoteDiceSortOrder : typeof eoteDiceSortOrder;
    public eoteCriticals : EoteCritical[];

    constructor()
    {
        this.eoteDiceSortOrder = eoteDiceSortOrder;
        this.eoteCriticals = criticals;
    }

    roll(rollTxt : string) : RollResult
    {
        const normalized = rollTxt.trim();

        if(normalized.length === 0)
        {
            throw new Error(`roll: expression is empty`);
        }

        // Tokenizes signed terms: [+-]? count? d sides  or  [+-]? integer
        // Group 1: sign for dice term, Group 2: count, Group 3: d/D, Group 4: sides
        // Group 5: sign for const term, Group 6: value
        const tokenRe = /([+-])?\s*(\d*)\s*([dD])\s*(\d+)|([+-])?\s*(\d+)/g;

        const parts : { sign : number; rendered : string; contribution : number }[] = [];
        let lastEnd = 0;
        let match : RegExpExecArray | null;

        while((match = tokenRe.exec(normalized)) !== null)
        {
            // Reject any non-whitespace characters between valid tokens
            const gap = normalized.slice(lastEnd, match.index).replace(/\s/g, '');
            if(gap.length > 0)
            {
                throw new Error(`roll: unexpected characters in expression: "${ rollTxt }"`);
            }
            lastEnd = match.index + match[0].length;

            if(match[3] !== undefined)
            {
                // Dice term — groups 1(sign), 2(count), 3(d), 4(sides)
                const sign = match[1] === '-' ? -1 : 1;
                const count = match[2].length > 0 ? parseInt(match[2], 10) : 1;
                const sides = parseInt(match[4], 10);
                const result = rollDice(count, sides);
                parts.push({
                    sign,
                    rendered: `[ ${ result.rolls.join(', ') } ]`,
                    contribution: sign * result.total,
                });
            }
            else
            {
                // Constant term — groups 5(sign), 6(value)
                const sign = match[5] === '-' ? -1 : 1;
                const value = parseInt(match[6], 10);
                parts.push({
                    sign,
                    rendered: String(value),
                    contribution: sign * value,
                });
            }
        }

        // Reject trailing junk
        const trailing = normalized.slice(lastEnd).replace(/\s/g, '');
        if(trailing.length > 0)
        {
            throw new Error(`roll: unexpected characters in expression: "${ rollTxt }"`);
        }

        if(parts.length === 0)
        {
            throw new Error(`roll: cannot parse expression: "${ rollTxt }"`);
        }

        const total = parts.reduce((sum, part) => sum + part.contribution, 0);

        // Build render string: first term gets no prefix (or just '-'), subsequent terms get ' + ' / ' - '
        const renderStr = parts.map((part, i) =>
        {
            if(i === 0) { return part.sign < 0 ? `-${ part.rendered }` : part.rendered; }
            return part.sign < 0 ? ` - ${ part.rendered }` : ` + ${ part.rendered }`;
        }).join('');

        return {
            value: total,
            render: () => renderStr,
        };
    }

    rollFudge(bonus = 0) : { render() : string, value : number }
    {
        const results = _.map(_.range(4), () =>
        {
            return randomChoice(fudgeChoices);
        });

        const rollTotal = _.reduce(results, (total, rollResult) =>
        {
            return total + parseInt(rollResult as string);
        }, 0);

        return {
            render: () =>
            {
                return `[ ${ results.join(', ') } ] + ${ bonus }`;
            },
            value: rollTotal + bonus,
        };
    }

    // We assume dice is in the form of `{ ability: 3, difficulty: 1, setback: 0, ... }`.
    rollEotE(dice : Record<string, number>) : { full : string[], uncancelled : string[] }
    {
        const results = _.mapValues(dice, (count : number, die : string) =>
        {
            return _.reduce(_.range(count), (dieResults : (string | string[])[]) =>
            {
                const choice = randomChoice((eoteChoices as Record<string, (string | string[] | undefined)[]>)[die]);
                if(choice !== undefined)
                {
                    return dieResults.concat(choice);
                }
                return dieResults;
            }, [] as (string | string[])[]);
        });

        // We concat all the sub results together, flatten nested arrays, and sort them.
        const sorted = _.chain(eoteDiceSortOrder)
            .reduce((accum : (string | string[])[], die) => accum.concat(results[die]), [] as (string | string[])[])
            .flatten()
            .compact()
            .sortBy((dieResult : string) => eoteResultsSortOrder.indexOf(dieResult))
            .value() as string[];

        return {
            full: sorted,
            uncancelled: cancelEotEResults(sorted),
        };
    }

    rollEotECritical(bonus = 0) : EoteCritical | undefined
    {
        const roll = randomDieRoll(100) + bonus;
        return findCritical(roll);
    }
}

//----------------------------------------------------------------------------------------------------------------------

export default new DiceUtil();

//----------------------------------------------------------------------------------------------------------------------
