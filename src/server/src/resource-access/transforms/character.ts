//----------------------------------------------------------------------------------------------------------------------
// Character Database Transform
//----------------------------------------------------------------------------------------------------------------------

// Models
import type { Character } from '@rpgk/core';

// Utils
import { fromDBTimestamp } from './utils/timestamp.ts';
import { fromJSON, toJSON } from './utils/json.ts';

//----------------------------------------------------------------------------------------------------------------------

export interface CharacterDBSchema extends Omit<
    Character, 'id' | 'details' | 'userID' | 'noteID' | 'created' | 'updated'
>
{
    character_id : string;
    details : string | null;
    note_id : string;
    user_id : string;
    created : string;
    updated : string;
}

//----------------------------------------------------------------------------------------------------------------------

export function toDB(character : Character) : Omit<CharacterDBSchema, 'created' | 'updated'>
{
    const { id, details, userID, noteID, created, updated, ...rest } = character;

    if(!id)
    {
        throw new Error('Cannot convert character to DB format: character has no ID');
    }

    return {
        ...rest,
        character_id: id,
        details: toJSON(details),
        note_id: noteID,
        user_id: userID,
    };
}

export function fromDB(character : CharacterDBSchema) : Character
{
    const { character_id, details, note_id, user_id, created, updated, ...rest } = character;
    return {
        id: character_id,
        name: rest.name,
        system: rest.system,
        description: rest.description,
        portrait: rest.portrait,
        thumbnail: rest.thumbnail,
        color: rest.color,
        campaign: rest.campaign,
        details: fromJSON(details ?? '{}') ?? {},
        noteID: note_id,
        userID: user_id,
        created: fromDBTimestamp(created),
        updated: fromDBTimestamp(updated),
    };
}

//----------------------------------------------------------------------------------------------------------------------
