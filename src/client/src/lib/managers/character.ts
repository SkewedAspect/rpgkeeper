//----------------------------------------------------------------------------------------------------------------------
// CharacterManager
//----------------------------------------------------------------------------------------------------------------------

import { type Socket, io } from 'socket.io-client';

// Models
import type { Character, RPGKMessage, SystemDetails, User } from '@rpgk/core';

// Stores
import { useUserStore } from '../resource-access/stores/user';
import { useSystemStore } from '../resource-access/stores/systems';
import { useCharacterStore } from '../resource-access/stores/characters';
import { useSupplementStore } from '../resource-access/stores/supplements';

// Managers
import notesMan from './notebook';

// Resource Access
import characterRA from '../resource-access/character';

// Utils
import toastUtil from '../utils/toast';

//----------------------------------------------------------------------------------------------------------------------

class CharacterManager
{
    #socket : Socket;

    // Saves on their way to the server, and the states waiting to go out after them, both by character id.
    #saves = new Map<string, Promise<void>>();
    #queued = new Map<string, Character>();

    // Whose characters are in the store.
    #loadedFor : string | null = null;

    constructor()
    {
        // Listen for messages on the socket.
        this.#socket = io('/character');
        this.#socket.on('message', this._onMessage.bind(this));
    }

    //------------------------------------------------------------------------------------------------------------------
    // Subscriptions
    //------------------------------------------------------------------------------------------------------------------

    async _onUserChanged(user : User | null) : Promise<void>
    {
        const charStore = useCharacterStore();
        const email = user?.email || null;

        // This runs on any change to the user store, settings included. Loading again for the same user would replace
        // the characters with the server's copies, and lose the edits whose save is still on its way.
        if(email === this.#loadedFor)
        {
            return;
        }

        this.#loadedFor = email;
        if(!email)
        {
            charStore.$reset();
            return;
        }

        try
        {
            await charStore.load();
        }
        catch(error)
        {
            // Nothing was loaded, so the next change gets to try again.
            if(this.#loadedFor === email)
            {
                this.#loadedFor = null;
            }

            throw error;
        }
    }

    _onMessage(envelope : RPGKMessage) : void
    {
        const charStore = useCharacterStore();
        switch (envelope.type)
        {
            case 'add':
            case 'update':
            {
                // While a save of ours is still on its way, what the server has is older than what is on the sheet.
                const character = envelope.payload as Character;
                if(!character.id || !this.#saves.has(character.id))
                {
                    charStore.update(character);
                }

                break;
            }

            case 'remove':
                charStore.remove({ id: envelope.resource });
                break;

            default:
                break;
        }
    }

    //------------------------------------------------------------------------------------------------------------------
    // Saving
    //------------------------------------------------------------------------------------------------------------------

    _reportFailedSave(character : Character, error : unknown) : void
    {
        // The sheet still shows the edit, so without this the loss only turns up on the next reload.
        console.error(`Failed to save character '${ character.id }':`, error);
        const charName = character.name || 'This character';
        toastUtil.error(`${ charName } could not be saved. Your latest changes are not stored.`, {
            duration: 8000,
        });
    }

    async _saveUntilSettled(charID : string, character : Character) : Promise<void>
    {
        const charStore = useCharacterStore();

        try
        {
            let next : Character | undefined = character;
            while(next)
            {
                const saving : Character = next;
                try
                {
                    // Once something newer is queued, the server's answer is out of date, and putting it on the sheet
                    // would throw away the edits made in the meantime.
                    // eslint-disable-next-line no-await-in-loop -- the saves must go out one after the other
                    await charStore.save(saving, () => !this.#queued.has(charID));
                }
                catch(error)
                {
                    // Every save sends the whole character, so a queued one makes up for the one that failed.
                    if(!this.#queued.has(charID))
                    {
                        this._reportFailedSave(saving, error);
                        throw error;
                    }

                    console.warn(`Failed to save character '${ charID }', trying again with newer changes:`, error);
                }

                next = this.#queued.get(charID);
                this.#queued.delete(charID);
            }
        }
        finally
        {
            // This has to happen in the same tick as the last look at the queue. Any later, and a call in between would
            // queue a change that nobody picks up.
            this.#saves.delete(charID);
        }
    }

    //------------------------------------------------------------------------------------------------------------------
    // Public API
    //------------------------------------------------------------------------------------------------------------------

    async init() : Promise<void>
    {
        const authStore = useUserStore();

        // Subscriptions
        authStore.$subscribe((_mutation, state) =>
        {
            this._onUserChanged(state.user);
        });

        if(authStore.user)
        {
            await this._onUserChanged(authStore.user);
        }
    }

    /**
     * Creates a new character.
     *
     * @param charDef - A partial record for the new character
     *
     * @returns Returns an unsaved character object.
     */
    async create<
        Details extends SystemDetails = SystemDetails,
    >(charDef : Partial<Character<Details>>) : Promise<Character<Details>>
    {
        return characterRA.newCharacter<Details>(charDef);
    }

    async select(charID : string | null) : Promise<void>
    {
        const systemsStore = useSystemStore();
        const charStore = useCharacterStore();

        if(charID === null)
        {
            charStore.setCurrent(null);
        }
        else
        {
            let char = charStore.find(charID);
            if(!char)
            {
                char = await characterRA.getCharacter(charID);

                // This will add it to the list
                charStore.update(char);

                // Now we can select it
                charStore.setCurrent(charID);
            }

            // Select this character
            charStore.setCurrent(charID);

            // Set the current system
            systemsStore.setCurrent(char.system);

            // Load supplements for the system
            const supplementStore = useSupplementStore();
            await supplementStore.load(char.system);

            // Select the notes in the notes manager
            if(char.noteID)
            {
                await notesMan.select(char.noteID);
            }
        }
    }

    /**
     * Save the character. Each character has at most one save in flight: a call that arrives during it queues the
     * latest state, which goes out once that save is done. Every caller gets a promise that settles once nothing is
     * left to save for that character, and rejects if the last save failed.
     *
     * @param character - The character object.
     */
    async save(character ?: Character) : Promise<void>
    {
        const charStore = useCharacterStore();

        // Default to the selected character, if none is passed in.
        character = character ?? charStore.current ?? undefined;

        // We should never hit this case; if you have, you may want to check that you're in the right universe and the
        // laws of physics work as expected. If not, I highly recommend returning to your universe immediately.
        if(!character)
        {
            console.warn('Attempted to save without one selected.');
            return;
        }

        // A new character has no id until the server has answered, so there is nothing to queue behind.
        if(!character.id)
        {
            try
            {
                await charStore.save(character);
            }
            catch(error)
            {
                this._reportFailedSave(character, error);
                throw error;
            }

            return;
        }

        const inFlight = this.#saves.get(character.id);
        if(inFlight)
        {
            this.#queued.set(character.id, character);
            return inFlight;
        }

        const save = this._saveUntilSettled(character.id, character);
        this.#saves.set(character.id, save);

        return save;
    }

    /**
     * Deletes a character.
     *
     * @param character - the character to delete
     */
    async delete(character : { id : string | null }) : Promise<void>
    {
        const charStore = useCharacterStore();
        if(character.id)
        {
            await characterRA.deleteCharacter(character);
            charStore.remove(character);
        }
    }
}

//----------------------------------------------------------------------------------------------------------------------

export default new CharacterManager();

//----------------------------------------------------------------------------------------------------------------------
