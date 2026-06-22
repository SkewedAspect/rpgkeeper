//----------------------------------------------------------------------------------------------------------------------
// Character
//----------------------------------------------------------------------------------------------------------------------

export type SystemDetails = object;

/**
 * Base character interface. The `id` is optional for new characters that haven't been saved yet.
 */
export interface Character<Details extends SystemDetails = SystemDetails>
{
    id ?: string;
    system : string;
    name : string;
    description ?: string;
    portrait ?: string;
    thumbnail ?: string;
    color ?: string;
    campaign ?: string;
    accountID : string;
    noteID : string;
    details : Details;
    created : number;
    updated : number;
}

/**
 * A character that has been persisted to the database. The `id` is guaranteed to exist.
 */
export interface SavedCharacter<Details extends SystemDetails = SystemDetails>
    extends Omit<Character<Details>, 'id'>
{
    id : string;
}

//----------------------------------------------------------------------------------------------------------------------
// Bindable Character Fields
//----------------------------------------------------------------------------------------------------------------------

// Security allow-list: the only base character fields a system may bind a stat to. Any write to the character root
// MUST be gated through membership in this list — never write an arbitrary key derived from user/template data.
export const BINDABLE_CHARACTER_FIELDS = [ 'name', 'description', 'portrait', 'thumbnail', 'color' ] as const;
export type BindableCharacterField = typeof BINDABLE_CHARACTER_FIELDS[number];

// Compile-time guard: every listed field must be a real, writable Character key.
type _AssertBindableAreCharacterKeys = BindableCharacterField extends keyof Character ? true : never;
const _bindableCheck : _AssertBindableAreCharacterKeys = true;
void _bindableCheck;

//----------------------------------------------------------------------------------------------------------------------
