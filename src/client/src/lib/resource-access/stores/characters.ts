// ---------------------------------------------------------------------------------------------------------------------
// Characters Store
// ---------------------------------------------------------------------------------------------------------------------

import { defineStore } from 'pinia';

// Models
import type { Character, SystemDetails } from '@rpgk/core';

// Resource Access
import charactersRA from '../character';

// ---------------------------------------------------------------------------------------------------------------------

export type CharacterStoreStatus = 'unloaded' | 'loading' | 'loaded';

export interface CharactersStoreState
{
    status : CharacterStoreStatus;
    savesInFlight : number;
    current : Character | null;
    characters : Character[];
}

// ---------------------------------------------------------------------------------------------------------------------

export const useCharacterStore = defineStore('characters', {
    state() : CharactersStoreState
    {
        return {
            status: 'unloaded',
            savesInFlight: 0,
            current: null,
            characters: [],
        };
    },
    getters: {
        saving() : boolean
        {
            return this.savesInFlight > 0;
        },
        recentCharacters() : Character[]
        {
            return this.characters
                .slice()
                .sort((charA, charB) => charB.updated - charA.updated);
        },
    },
    actions: {
        async load() : Promise<void>
        {
            this.$reset();

            this.status = 'loading';
            this.characters = await charactersRA.getAllCharacters();
            this.status = 'loaded';
        },
        async save(char ?: Character, shouldApply : () => boolean = () => true) : Promise<void>
        {
            char = char ?? this.current ?? undefined;
            if(char)
            {
                this.savesInFlight += 1;
                try
                {
                    const saved = await charactersRA.saveCharacter(char);
                    if(shouldApply())
                    {
                        this.update(saved);
                    }
                }
                finally
                {
                    // The store may have been reset during the save, which starts the count over.
                    this.savesInFlight = Math.max(0, this.savesInFlight - 1);
                }
            }
        },
        find<T extends SystemDetails>(characterID : string) : Character<T> | undefined
        {
            return this.characters.find((character) => character.id === characterID) as Character<T> | undefined;
        },
        setCurrent(characterID : string | null) : void
        {
            if(characterID === null)
            {
                this.current = null;
            }
            else
            {
                this.current = this.find(characterID) ?? null;
            }
        },
        update(char : Character) : void
        {
            // Is this the current character? If so, replace.
            if(this.current?.id === char.id)
            {
                this.current = char;
            }

            // Now, find it in the list, and update.
            let charIdx = this.characters.findIndex((item) => item.id === char.id);
            if(charIdx === -1)
            {
                charIdx = this.characters.length;
            }

            this.characters.splice(charIdx, 1, char);
        },
        remove(char : { id : string | null }) : void
        {
            // Is this the current character? If so, we be null, boys!
            if(this.current?.id === char.id)
            {
                this.current = null;
            }

            // Now, find it in the list, and remove.
            const charIdx = this.characters.findIndex((item) => item.id === char.id);
            if(charIdx !== -1)
            {
                this.characters.splice(charIdx, 1);
            }
        },
    },
});

// ---------------------------------------------------------------------------------------------------------------------
