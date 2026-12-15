//----------------------------------------------------------------------------------------------------------------------
// CoC Derived Stats Engine
//
// Everything here is computed from the stored sheet, per the 7th edition rules, and is never stored itself.
//----------------------------------------------------------------------------------------------------------------------

// Models
import type {
    CoCCharacteristics,
    CoCDamagePart,
    CoCSkill,
    CoCStatus,
    CoCSystemDetails,
    CoCTrackedStats,
} from '../models.ts';

//----------------------------------------------------------------------------------------------------------------------

export const MAX_LUCK = 99;
export const MAX_SANITY = 99;

const MYTHOS_SKILL_NAME = 'Cthulhu Mythos';

// Past the printed table, every further 80 points of STR + SIZ adds another d6 and another point of build.
const DAMAGE_BONUS_STEP = 80;
const DAMAGE_BONUS_TABLE_END = 204;

// Neither starts with whitespace: a pattern that does goes quadratic on a long run of spaces with no `+` after it.
const HALF_BONUS_PATTERN = /\+\s*\(\s*\{damageBonus\}\s*\/\s*2\s*\)/;
const FULL_BONUS_PATTERN = /\+\s*\{damageBonus\}/;
const BARE_BONUS_PATTERN = /\{damageBonus\}/g;

const CHARACTERISTIC_RANGE_PATTERN = /\{(\w+)\}(?:\s*\/\s*(\d+))?/g;

const HALVED_DICE_PATTERN = /\(\s*(\d+d\d+)\s*\/\s*2\s*\)/g;
const RADIUS_PATTERN = /\byards?\b/i;
const NOTE_WORD_PATTERN = /\b(?!floor\b)[a-z]{2,}\b/gi;
const DANGLING_OPERATOR_CHARS = ' \t\r\n+-*/';
const DICE_PATTERN = /\d/;

//----------------------------------------------------------------------------------------------------------------------

export interface CoCDamageBonus
{
    /** A flat modifier (`-2`, `-1`, `0`) or a dice expression (`1d4`, `2d6`). */
    bonus : string;
    build : number;
}

export interface CoCSkillPointBudget
{
    occupation : number;
    personalInterest : number;
}

export interface CoCDerivedStats
{
    maxHitPoints : number;
    maxMagicPoints : number;
    maxSanity : number;
    maxLuck : number;
    moveRate : number;
    damageBonus : string;
    build : number;
}

//----------------------------------------------------------------------------------------------------------------------
// Skills
//----------------------------------------------------------------------------------------------------------------------

/**
 * What a skill is worth with nothing put into it: a characteristic (or half of one) for skills like Dodge and
 * Language (Own), and a fixed number for the rest.
 */
export function calculateSkillBase(skill : CoCSkill, characteristics : CoCCharacteristics) : number
{
    if(skill.characteristic)
    {
        const charValue = characteristics[skill.characteristic];
        return skill.half ? Math.floor(charValue / 2) : charValue;
    }

    return skill.defaultValue ?? 0;
}

/** A skill's working value: what was put into it, else its base. */
export function calculateSkillValue(skill : CoCSkill, characteristics : CoCCharacteristics) : number
{
    return skill.value ?? calculateSkillBase(skill, characteristics);
}

/**
 * The points sitting in skills above their bases. Cthulhu Mythos is left out: it can't be bought, only suffered.
 */
export function calculateSkillPointsSpent(skills : CoCSkill[], characteristics : CoCCharacteristics) : number
{
    return skills
        .filter((skill) => skill.name !== MYTHOS_SKILL_NAME)
        .reduce((total, skill) =>
        {
            const spent = calculateSkillValue(skill, characteristics) - calculateSkillBase(skill, characteristics);
            return total + Math.max(0, spent);
        }, 0);
}

/**
 * The points a new investigator has to spend. Occupation points are EDU x 4 for most occupations; the rest trade
 * half of that for twice another characteristic, which only the occupation itself can say.
 */
export function calculateSkillPointBudget(characteristics : CoCCharacteristics) : CoCSkillPointBudget
{
    return {
        occupation: characteristics.education * 4,
        personalInterest: characteristics.intelligence * 2,
    };
}

//----------------------------------------------------------------------------------------------------------------------
// Attributes
//----------------------------------------------------------------------------------------------------------------------

export function calculateMaxHitPoints(characteristics : CoCCharacteristics) : number
{
    return Math.floor((characteristics.constitution + characteristics.size) / 10);
}

export function calculateMaxMagicPoints(characteristics : CoCCharacteristics) : number
{
    return Math.floor(characteristics.power / 5);
}

export function calculateMaxSanity(skills : CoCSkill[], characteristics : CoCCharacteristics) : number
{
    const mythos = skills.find((skill) => skill.name === MYTHOS_SKILL_NAME);
    const mythosValue = mythos ? calculateSkillValue(mythos, characteristics) : 0;

    return Math.max(0, MAX_SANITY - mythosValue);
}

/**
 * Move rate, from how STR and DEX compare to SIZ, less one for each decade of age from the forties on (to a most
 * of five).
 */
export function calculateMoveRate(characteristics : CoCCharacteristics, age : number) : number
{
    const { strength, dexterity, size } = characteristics;

    let moveRate = 8;
    if(strength < size && dexterity < size)
    {
        moveRate = 7;
    }
    else if(strength > size && dexterity > size)
    {
        moveRate = 9;
    }

    const agePenalty = age >= 40 ? Math.min(5, Math.floor(age / 10) - 3) : 0;
    return Math.max(0, moveRate - agePenalty);
}

export function getDamageBonus(characteristics : CoCCharacteristics) : CoCDamageBonus
{
    const total = characteristics.strength + characteristics.size;

    if(total < 65) { return { bonus: '-2', build: -2 }; }
    if(total < 85) { return { bonus: '-1', build: -1 }; }
    if(total < 125) { return { bonus: '0', build: 0 }; }
    if(total < 165) { return { bonus: '1d4', build: 1 }; }
    if(total <= DAMAGE_BONUS_TABLE_END) { return { bonus: '1d6', build: 2 }; }

    const steps = Math.ceil((total - DAMAGE_BONUS_TABLE_END) / DAMAGE_BONUS_STEP);
    return { bonus: `${ steps + 1 }d6`, build: steps + 2 };
}

export function buildDerivedStats(details : CoCSystemDetails) : CoCDerivedStats
{
    const { characteristics } = details;
    const { bonus, build } = getDamageBonus(characteristics);

    return {
        maxHitPoints: calculateMaxHitPoints(characteristics),
        maxMagicPoints: calculateMaxMagicPoints(characteristics),
        maxSanity: calculateMaxSanity(details.skills, characteristics),
        maxLuck: MAX_LUCK,
        moveRate: calculateMoveRate(characteristics, details.biography.age),
        damageBonus: bonus,
        build,
    };
}

/**
 * Where a fresh investigator's trackers start: hit points and magic points full, sanity equal to POW. Luck is
 * rolled, so it has no starting value to work out.
 */
export function buildStartingStats(characteristics : CoCCharacteristics) : Omit<CoCTrackedStats, 'luck'>
{
    return {
        hitPoints: calculateMaxHitPoints(characteristics),
        magicPoints: calculateMaxMagicPoints(characteristics),
        sanity: characteristics.power,
    };
}

//----------------------------------------------------------------------------------------------------------------------
// Damage
//----------------------------------------------------------------------------------------------------------------------

/**
 * Take one hit. Losing half or more of maximum hit points to a single hit is a major wound. Reaching zero leaves
 * the investigator dying if they carry a major wound, and merely unconscious if they don't.
 *
 * Conditions are only ever set here. Recovering from them takes First Aid, Medicine or time, which is the
 * Keeper's call and not arithmetic.
 */
export function applyDamage(
    hitPoints : number,
    status : CoCStatus,
    damage : number,
    maxHitPoints : number
) : { hitPoints : number, status : CoCStatus }
{
    const taken = Math.max(0, damage);
    const remaining = Math.max(0, hitPoints - taken);

    // Without a maximum there is no "half of it", and every scratch would count as a major wound. Half is not
    // rounded: at a maximum of 13 it takes 7, not 6.
    const isMajorWound = maxHitPoints > 0 && taken * 2 >= maxHitPoints && taken > 0;
    const majorWound = status.majorWound || isMajorWound;
    const isDown = remaining === 0 && taken > 0;

    return {
        hitPoints: remaining,
        status: {
            ...status,
            majorWound,
            dying: status.dying || (isDown && majorWound),
            unconscious: status.unconscious || (isDown && !majorWound),
        },
    };
}

//----------------------------------------------------------------------------------------------------------------------
// Weapons
//----------------------------------------------------------------------------------------------------------------------

function formatBonusTerm(bonus : string, isHalf : boolean) : string
{
    const flat = Number(bonus);
    if(Number.isNaN(flat))
    {
        return isHalf ? ` + (${ bonus } / 2)` : ` + ${ bonus }`;
    }

    // Half of a flat penalty rounds toward zero, so half of -1 is nothing at all.
    const amount = isHalf ? Math.trunc(flat / 2) : flat;
    if(amount === 0)
    {
        return '';
    }

    return amount < 0 ? ` - ${ Math.abs(amount) }` : ` + ${ amount }`;
}

// Swap each `+ {damageBonus}` term for the bonus, along with the spaces in front of it, since the term brings its own.
function replaceBonusTerm(damage : string, pattern : RegExp, term : string) : string
{
    const pieces = damage.split(pattern);
    const last = pieces.pop() ?? '';

    return [ ...pieces.map((piece) => piece.trimEnd()), last ].join(term);
}

/**
 * Fill a weapon's damage formula in with the investigator's damage bonus: `1d3 + {damageBonus}` reads `1d3 + 1d4`
 * for a bonus of 1d4, `1d3 - 2` for -2, and just `1d3` for none.
 */
export function formatDamage(damage : string, bonus : string) : string
{
    const withHalf = replaceBonusTerm(damage, HALF_BONUS_PATTERN, formatBonusTerm(bonus, true));

    return replaceBonusTerm(withHalf, FULL_BONUS_PATTERN, formatBonusTerm(bonus, false))
        .replace(BARE_BONUS_PATTERN, bonus);
}

/**
 * Fill a weapon's range in with the investigator's characteristics: a thrown weapon's `{strength} / 5 yards` reads
 * `12 yards` at STR 60. A placeholder that names no characteristic is left as it is.
 */
export function formatRange(range : string, characteristics : CoCCharacteristics) : string
{
    return range.replace(CHARACTERISTIC_RANGE_PATTERN, (match, name : string, divisor ?: string) =>
    {
        const charValue = (characteristics as Record<string, number | undefined>)[name];
        if(charValue === undefined)
        {
            return match;
        }

        return `${ Math.floor(charValue / Number(divisor ?? 1)) }`;
    });
}

// Split on the slashes that separate alternatives, leaving the ones inside brackets (a halved damage bonus) alone.
function splitDamage(damage : string) : string[]
{
    const parts : string[] = [];
    let depth = 0;
    let current = '';

    for(const char of damage)
    {
        if(char === '(') { depth += 1; }
        if(char === ')') { depth -= 1; }

        if(char === '/' && depth === 0)
        {
            parts.push(current.trim());
            current = '';
        }
        else
        {
            current += char;
        }
    }

    return [ ...parts, current.trim() ].filter((part) => part !== '');
}

function stripDanglingOperators(expression : string) : string
{
    let end = expression.length;
    while(end > 0 && DANGLING_OPERATOR_CHARS.includes(expression[end - 1]))
    {
        end -= 1;
    }

    return expression.slice(0, end);
}

function buildDamageExpression(text : string) : string | null
{
    if(RADIUS_PATTERN.test(text))
    {
        return null;
    }

    // Half a damage bonus rounds down, and words like "burn" and "stun" are effects, not dice.
    const withoutNotes = text
        .replace(HALVED_DICE_PATTERN, 'floor($1 / 2)')
        .replace(NOTE_WORD_PATTERN, '');

    const expression = stripDanglingOperators(withoutNotes).trim();

    return DICE_PATTERN.test(expression) ? expression : null;
}

/**
 * Break a weapon's damage entry into its pieces, each with the dice to roll for it. An entry can be one formula
 * (`1d8 + {damageBonus}`), one per range band (`4d6 / 2d6 / 1d6`), or a formula and its blast radius
 * (`4d10 / 3 yards`), and any of them can carry an effect that isn't dice at all (`2d6 + burn`, `stun`).
 */
export function listDamageParts(damage : string, bonus : string) : CoCDamagePart[]
{
    return splitDamage(damage).map((part) =>
    {
        const text = formatDamage(part, bonus);
        return { text, expression: buildDamageExpression(text) };
    });
}

//----------------------------------------------------------------------------------------------------------------------
