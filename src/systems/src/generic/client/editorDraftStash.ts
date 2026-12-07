//----------------------------------------------------------------------------------------------------------------------
// Schema Editor Draft Stash
//
// A tiny module-level hand-off buffer for the layout editor's in-progress draft. The editor tab unmounts when you
// switch to another character-page tab (so only the active pane is in the DOM, avoiding duplicate stat ids). Its draft
// refs die with it, so on unmount we stash them here and restore on remount — unsaved layout edits survive a tab switch
// instead of being silently discarded.
//----------------------------------------------------------------------------------------------------------------------

// Models
import type { LayoutNode, StatDefinition } from '../models.ts';

// Context
import type { Selection } from './editorContext.ts';

//----------------------------------------------------------------------------------------------------------------------

export interface EditorDraftStash
{
    charID : string;
    stats : StatDefinition[];
    layout : LayoutNode[];
    templateID ?: string;
    savedSnapshot : string;
    selectedNodeID : Selection;
    dirty : boolean;
}

//----------------------------------------------------------------------------------------------------------------------

let stash : EditorDraftStash | null = null;

//----------------------------------------------------------------------------------------------------------------------

export function setDraftStash(next : EditorDraftStash) : void
{
    stash = next;
}

// Consume-once: returns the stash only if it belongs to the given character, clearing it either way (a stash for a
// different character is stale and gets dropped).
export function takeDraftStash(charID : string) : EditorDraftStash | null
{
    const current = stash;
    stash = null;
    return current && current.charID === charID ? current : null;
}

export function clearDraftStash() : void
{
    stash = null;
}

//----------------------------------------------------------------------------------------------------------------------
