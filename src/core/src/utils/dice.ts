//----------------------------------------------------------------------------------------------------------------------
// Dice Functions
//
// Pure, sandboxed dice-rolling and math function library. Provides dice mechanics and math helpers that form the
// foundation for the RPGKeeper dice system (and, later, the generic system's expression layer). Functions here are
// side-effect-free except for the intentional randomness in `rollDie` and `dice`.
//----------------------------------------------------------------------------------------------------------------------

export const MAX_DICE = 1000;
export const MAX_SIDES = 10000;

//----------------------------------------------------------------------------------------------------------------------
// Types
//----------------------------------------------------------------------------------------------------------------------

// The outcome of rolling some dice: the individual results and their sum. (Distinct from the `DiceRoll` display
// model in `models/dice.ts`, which wraps a rendered RollResult for the UI.)
export interface DiceResult
{
    rolls : number[];
    total : number;
}

//----------------------------------------------------------------------------------------------------------------------
// Core Rolling
//----------------------------------------------------------------------------------------------------------------------

/**
 * Roll a single die with the given number of sides. Returns a uniform integer in [1, sides].
 * Returns 0 for sides < 1.
 */
export function rollDie(sides : number) : number
{
    sides = Math.floor(Math.abs(sides));
    if(sides < 1) { return 0; }
    return Math.floor(Math.random() * sides) + 1;
}

/**
 * Roll count dice of the given number of sides. Throws RangeError for out-of-bounds inputs.
 */
export function dice(count : number, sides : number) : DiceResult
{
    if(Number.isNaN(count) || count < 0)
    {
        throw new RangeError(`dice: count must be a non-negative number, got ${ count }`);
    }
    if(Number.isNaN(sides) || sides < 0)
    {
        throw new RangeError(`dice: sides must be a non-negative number, got ${ sides }`);
    }
    if(count > MAX_DICE)
    {
        throw new RangeError(`dice: count ${ count } exceeds maximum of ${ MAX_DICE }`);
    }
    if(sides > MAX_SIDES)
    {
        throw new RangeError(`dice: sides ${ sides } exceeds maximum of ${ MAX_SIDES }`);
    }

    const rolls : number[] = [];
    for(let i = 0; i < count; i++)
    {
        rolls.push(rollDie(sides));
    }

    return { rolls, total: rolls.reduce((sum, val) => sum + val, 0) };
}

//----------------------------------------------------------------------------------------------------------------------
// Dice Mechanics
//----------------------------------------------------------------------------------------------------------------------

/**
 * Drop the N lowest rolls. Recomputes total from surviving rolls.
 */
export function dropLowest(roll : DiceResult, count = 1) : DiceResult
{
    const sorted = [ ...roll.rolls ].sort((va, vb) => va - vb);
    const kept = sorted.slice(count);
    return { rolls: kept, total: kept.reduce((sum, val) => sum + val, 0) };
}

/**
 * Drop the N highest rolls. Recomputes total from surviving rolls.
 */
export function dropHighest(roll : DiceResult, count = 1) : DiceResult
{
    const sorted = [ ...roll.rolls ].sort((va, vb) => vb - va);
    const kept = sorted.slice(count);
    return { rolls: kept, total: kept.reduce((sum, val) => sum + val, 0) };
}

/**
 * Keep only the N highest rolls. Recomputes total from surviving rolls.
 */
export function keepHighest(roll : DiceResult, count : number) : DiceResult
{
    const sorted = [ ...roll.rolls ].sort((va, vb) => vb - va);
    const kept = sorted.slice(0, count);
    return { rolls: kept, total: kept.reduce((sum, val) => sum + val, 0) };
}

/**
 * Keep only the N lowest rolls. Recomputes total from surviving rolls.
 */
export function keepLowest(roll : DiceResult, count : number) : DiceResult
{
    const sorted = [ ...roll.rolls ].sort((va, vb) => va - vb);
    const kept = sorted.slice(0, count);
    return { rolls: kept, total: kept.reduce((sum, val) => sum + val, 0) };
}

/**
 * Exploding dice: reroll any die that lands on the maximum value, appending new rolls. Caps total dice rolled at
 * MAX_DICE to stay sandboxed.
 */
export function explode(count : number, sides : number) : DiceResult
{
    const allRolls : number[] = [];
    let toRoll = count;

    while(toRoll > 0 && allRolls.length < MAX_DICE)
    {
        let explosions = 0;

        for(let i = 0; i < toRoll && allRolls.length < MAX_DICE; i++)
        {
            const rolled = rollDie(sides);
            allRolls.push(rolled);
            if(rolled === sides) { explosions++; }
        }

        toRoll = explosions;
    }

    return { rolls: allRolls, total: allRolls.reduce((sum, val) => sum + val, 0) };
}

/**
 * Reroll (once each) any die strictly below `below`, replacing it in place.
 */
export function reroll(roll : DiceResult, sides : number, below : number) : DiceResult
{
    const newRolls = roll.rolls.map((val) =>
    {
        if(val < below) { return rollDie(sides); }
        return val;
    });
    return { rolls: newRolls, total: newRolls.reduce((sum, val) => sum + val, 0) };
}

//----------------------------------------------------------------------------------------------------------------------
// Math Helpers
//----------------------------------------------------------------------------------------------------------------------

export const floor = Math.floor;
export const ceil = Math.ceil;
export const round = Math.round;
export const abs = Math.abs;

export function min(...values : number[]) : number
{
    return Math.min(...values);
}

export function max(...values : number[]) : number
{
    return Math.max(...values);
}

export function clamp(value : number, lower : number, upper : number) : number
{
    return Math.min(Math.max(value, lower), upper);
}

//----------------------------------------------------------------------------------------------------------------------
