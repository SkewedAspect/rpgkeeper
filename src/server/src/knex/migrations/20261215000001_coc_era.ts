//----------------------------------------------------------------------------------------------------------------------
// Migration: Give Call of Cthulhu characters an era
//
// Every sheet so far was built from the 1920s skill list, so that is the era they get.
//----------------------------------------------------------------------------------------------------------------------

import type { Knex } from 'knex';

//----------------------------------------------------------------------------------------------------------------------

type Details = Record<string, unknown>;

const DEFAULT_ERA = '1920s';
const MODERN_ERA = 'modern';

//----------------------------------------------------------------------------------------------------------------------
// Transforms
//----------------------------------------------------------------------------------------------------------------------

function isRecord(value : unknown) : value is Record<string, unknown>
{
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function upgradeDetails(details : Details) : Details
{
    return { ...details, era: details.era === MODERN_ERA ? MODERN_ERA : DEFAULT_ERA };
}

export function downgradeDetails(details : Details) : Details
{
    const { era: _era, ...rest } = details;
    return rest;
}

//----------------------------------------------------------------------------------------------------------------------
// Migration
//----------------------------------------------------------------------------------------------------------------------

async function transformCharacters(knex : Knex, transform : (details : Details) => Details) : Promise<void>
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
}

export async function up(knex : Knex) : Promise<void>
{
    await transformCharacters(knex, upgradeDetails);
}

export async function down(knex : Knex) : Promise<void>
{
    await transformCharacters(knex, downgradeDetails);
}

//----------------------------------------------------------------------------------------------------------------------
