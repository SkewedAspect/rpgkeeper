//----------------------------------------------------------------------------------------------------------------------
// Call of Cthulhu Percentile Rolls
//----------------------------------------------------------------------------------------------------------------------

export const SuccessLevel = {
    FUMBLE: 'fumble',
    FAILURE: 'failure',
    REGULAR: 'regular',
    HARD: 'hard',
    EXTREME: 'extreme',
    CRITICAL: 'critical',
} as const;

export type CoCSuccessLevel = typeof SuccessLevel[keyof typeof SuccessLevel];

/** The most bonus or penalty dice a single roll can carry. */
export const MAX_ROLL_MODIFIER = 2;

/** Skills that never earn an improvement check, however well the roll goes. */
const UNIMPROVABLE_SKILLS = [ 'Credit Rating', 'Cthulhu Mythos' ];

export interface CoCPercentileRoll
{
    /** The units die, 0 to 9. */
    units : number;

    /** Every tens die rolled, 0 to 9 each. More than one when bonus or penalty dice were in play. */
    tens : number[];

    /** The tens die that counted. */
    keptTens : number;

    /** The final result, 1 to 100. */
    result : number;
}

//----------------------------------------------------------------------------------------------------------------------

function clampModifier(modifier : number) : number
{
    return Math.max(-MAX_ROLL_MODIFIER, Math.min(MAX_ROLL_MODIFIER, Math.trunc(modifier)));
}

// Double zero with a zero on the units die is 100, the worst roll there is, not zero.
function calculateResult(tens : number, units : number) : number
{
    return (tens * 10) + units || 100;
}

//----------------------------------------------------------------------------------------------------------------------

/**
 * Work out a percentile roll from dice already thrown. A positive modifier means bonus dice (the best tens die
 * counts), a negative one means penalty dice (the worst counts). "Best" is judged on the final result, so a 0 on
 * the tens die is the best there is unless the units die is also 0.
 */
export function buildPercentileRoll(units : number, tens : number[], modifier : number) : CoCPercentileRoll
{
    const results = tens.map((die) => calculateResult(die, units));
    const result = modifier >= 0 ? Math.min(...results) : Math.max(...results);

    return { units, tens, keptTens: tens[results.indexOf(result)], result };
}

/** Throw the dice: one units die, and one tens die plus one more for every bonus or penalty die. */
export function rollPercentile(modifier = 0, random : () => number = Math.random) : CoCPercentileRoll
{
    const rollDie = () : number => Math.floor(random() * 10);
    const diceModifier = clampModifier(modifier);

    const units = rollDie();
    const tens = Array.from({ length: 1 + Math.abs(diceModifier) }, rollDie);

    return buildPercentileRoll(units, tens, diceModifier);
}

/**
 * How well a result did against a target. A 01 always succeeds and a 100 always fumbles; with a target under 50
 * the fumble range widens to 96 and up.
 */
export function getSuccessLevel(result : number, target : number) : CoCSuccessLevel
{
    if(result === 1)
    {
        return SuccessLevel.CRITICAL;
    }

    if(result === 100 || (target < 50 && result >= 96))
    {
        return SuccessLevel.FUMBLE;
    }

    if(result <= Math.floor(target / 5))
    {
        return SuccessLevel.EXTREME;
    }

    if(result <= Math.floor(target / 2))
    {
        return SuccessLevel.HARD;
    }

    return result <= target ? SuccessLevel.REGULAR : SuccessLevel.FAILURE;
}

export function isSuccess(level : CoCSuccessLevel) : boolean
{
    return level !== SuccessLevel.FAILURE && level !== SuccessLevel.FUMBLE;
}

/**
 * Whether a roll earns the skill its improvement check. It takes a success made without the help of bonus dice,
 * on a skill that can improve through use at all.
 */
export function isSkillCheckEarned(skillName : string, level : CoCSuccessLevel, modifier : number) : boolean
{
    return isSuccess(level) && modifier <= 0 && !UNIMPROVABLE_SKILLS.includes(skillName);
}

//----------------------------------------------------------------------------------------------------------------------
