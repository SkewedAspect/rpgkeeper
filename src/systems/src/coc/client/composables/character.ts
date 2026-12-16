//----------------------------------------------------------------------------------------------------------------------
// CoC Character Composable
//----------------------------------------------------------------------------------------------------------------------

import { type ShallowRef, shallowRef, watch } from 'vue';
import { storeToRefs } from 'pinia';

// Models
import type { Character } from '@rpgk/core';
import type { CoCSystemDetails } from '../../models.ts';

// Stores
import { useCharacterStore } from '@client/lib/resource-access/stores/characters';

//----------------------------------------------------------------------------------------------------------------------

const SYSTEM_ID = 'coc';

//----------------------------------------------------------------------------------------------------------------------

function isCoCCharacter(char : Character | null) : char is Character<CoCSystemDetails>
{
    return char?.system === SYSTEM_ID;
}

/**
 * The character being viewed, as a Call of Cthulhu investigator.
 *
 * The store clears its current character on the way out of the page, a moment before the sheet is torn down, so
 * this holds on to the last investigator it saw and never hands a component a null to render.
 */
export function useCoCCharacter() : Readonly<ShallowRef<Character<CoCSystemDetails>>>
{
    const { current } = storeToRefs(useCharacterStore());
    if(!isCoCCharacter(current.value))
    {
        throw new Error('The Call of Cthulhu sheet needs a Call of Cthulhu character to show.');
    }

    const character = shallowRef(current.value);
    watch(current, (char) =>
    {
        if(isCoCCharacter(char))
        {
            character.value = char;
        }
    });

    return character;
}

//----------------------------------------------------------------------------------------------------------------------
