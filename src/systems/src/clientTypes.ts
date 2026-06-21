//----------------------------------------------------------------------------------------------------------------------
// @rpgk/systems - Client-only Shared Types
//
// Types shared between the client aggregator and each system's client module. Kept separate from `client.ts` to
// avoid a circular import (the aggregator imports each system def, and each system def imports these types).
//----------------------------------------------------------------------------------------------------------------------

import type { Component } from 'vue';
import type { Character } from '@rpgk/core';

//----------------------------------------------------------------------------------------------------------------------

export type TabWidth = 'contained' | 'fluid';

export interface CharacterView
{
    // Stable key, e.g. 'sheet', 'vehicle', 'layout-editor'.
    id : string;

    // Tab label.
    title : string;

    // Font-awesome icon name.
    icon : string;

    // The Vue component for this view.
    component : Component;

    // How wide this view's content renders. Defaults to 'contained'.
    width ?: TabWidth;

    // Optional visibility predicate; when present, the view only shows if it returns true.
    visible ?: (character : Character) => boolean;

    // When true, the view is only shown to an authorized (owning) user — e.g. editing tools. Read-only viewers
    // never see it, rather than landing in a disabled editor with no indication.
    requiresAuth ?: boolean;
}

export interface SystemClientDef
{
    // Ordered list of views; the first view is the default-active tab.
    views : CharacterView[];
}

//----------------------------------------------------------------------------------------------------------------------
