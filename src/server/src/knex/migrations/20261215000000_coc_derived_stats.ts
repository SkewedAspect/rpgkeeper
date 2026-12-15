//----------------------------------------------------------------------------------------------------------------------
// Migration: Stop storing Call of Cthulhu derived stats
//
// Maximum hit points, magic points, sanity and luck, and the move rate, are computed from the sheet now. Hit points,
// magic points and sanity shrink from `{ value, max }` to the current value, luck keeps `{ value, starting }`, and
// `movement` goes away. The placeholder default weapon also gets its proper name.
//
// The formulas in `down` are a frozen copy of the rules as they stood when this was written, on purpose: a migration
// must keep producing the same rows after the live rules code moves on.
//----------------------------------------------------------------------------------------------------------------------

import type { Knex } from 'knex';

//----------------------------------------------------------------------------------------------------------------------

type Details = Record<string, unknown>;

const PLACEHOLDER_WEAPON_NAME = 'Unknown';
const PLACEHOLDER_WEAPON_DAMAGE = '1d3 + {damageBonus}';
const UNARMED_WEAPON_NAME = 'Unarmed';
const UNARMED_REFERENCE = 'CoC-IH:250';

//----------------------------------------------------------------------------------------------------------------------
// Helpers
//----------------------------------------------------------------------------------------------------------------------

function isRecord(value : unknown) : value is Record<string, unknown>
{
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Sheets could once be saved with a stat below zero, which the schema now rejects.
function toNumber(value : unknown, fallback : number) : number
{
    return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : fallback;
}

function getCurrentValue(stat : unknown) : number
{
    return isRecord(stat) ? toNumber(stat.value, 0) : toNumber(stat, 0);
}

//----------------------------------------------------------------------------------------------------------------------
// Transforms
//----------------------------------------------------------------------------------------------------------------------

export function upgradeDetails(details : Details) : Details
{
    const { movement: _movement, ...rest } = details;
    const luckValue = getCurrentValue(details.luck);
    const upgraded : Details = {
        ...rest,
        hitPoints: getCurrentValue(details.hitPoints),
        magicPoints: getCurrentValue(details.magicPoints),
        sanity: getCurrentValue(details.sanity),
        luck: {
            value: luckValue,
            starting: isRecord(details.luck) ? toNumber(details.luck.starting, luckValue) : luckValue,
        },
    };

    if(Array.isArray(details.weapons))
    {
        upgraded.weapons = details.weapons.map((weapon : unknown) =>
        {
            const isPlaceholder = isRecord(weapon)
                && weapon.name === PLACEHOLDER_WEAPON_NAME
                && weapon.damage === PLACEHOLDER_WEAPON_DAMAGE;

            return isPlaceholder ? { ...weapon, name: UNARMED_WEAPON_NAME, reference: UNARMED_REFERENCE } : weapon;
        });
    }

    return upgraded;
}

export function downgradeDetails(details : Details) : Details
{
    const chars = isRecord(details.characteristics) ? details.characteristics : {};
    const strength = toNumber(chars.strength, 0);
    const dexterity = toNumber(chars.dexterity, 0);
    const size = toNumber(chars.size, 0);

    let movement = 8;
    if(strength < size && dexterity < size)
    {
        movement = 7;
    }
    else if(strength > size && dexterity > size)
    {
        movement = 9;
    }

    const luckValue = getCurrentValue(details.luck);

    return {
        ...details,
        movement,
        hitPoints: {
            value: getCurrentValue(details.hitPoints),
            max: Math.floor((toNumber(chars.constitution, 0) + size) / 10),
        },
        magicPoints: {
            value: getCurrentValue(details.magicPoints),
            max: Math.floor(toNumber(chars.power, 0) / 5),
        },
        sanity: { value: getCurrentValue(details.sanity), max: 99 },
        luck: {
            value: luckValue,
            max: 99,
            starting: isRecord(details.luck) ? toNumber(details.luck.starting, luckValue) : luckValue,
        },
    };
}

//----------------------------------------------------------------------------------------------------------------------
// Migration
//----------------------------------------------------------------------------------------------------------------------

async function transformCharacters(knex : Knex, transform : (details : Details) => Details) : Promise<number>
{
    const characters = await knex('character')
        .where('system', 'coc')
        .select('character_id', 'details');

    const updates : { id : string; details : string }[] = [];
    for(const char of characters)
    {
        const details = typeof char.details === 'string' ? JSON.parse(char.details) : char.details;
        if(isRecord(details))
        {
            updates.push({ id: char.character_id, details: JSON.stringify(transform(details)) });
        }
    }

    await Promise.all(
        updates.map((update) =>
            knex('character')
                .where('character_id', update.id)
                .update({ details: update.details }))
    );

    return updates.length;
}

export async function up(knex : Knex) : Promise<void>
{
    const count = await transformCharacters(knex, upgradeDetails);
    console.info(`Moved ${ count } Call of Cthulhu character(s) to derived stats.`);
}

export async function down(knex : Knex) : Promise<void>
{
    const count = await transformCharacters(knex, downgradeDetails);
    console.info(`Restored stored stats on ${ count } Call of Cthulhu character(s).`);
}

//----------------------------------------------------------------------------------------------------------------------
