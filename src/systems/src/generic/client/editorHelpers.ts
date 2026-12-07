//----------------------------------------------------------------------------------------------------------------------
// editorHelpers
//
// Shared utility helpers for the Generic system's schema/character editor components.
//----------------------------------------------------------------------------------------------------------------------

import type { ColorVariant } from 'bootstrap-vue-next';

// Models
import type { LayoutNode, StatConfig, StatPrimitiveType } from '../models.ts';

// Layout
import { canDrop } from '../layout.ts';

//----------------------------------------------------------------------------------------------------------------------
// Stat Type Option Lists
//----------------------------------------------------------------------------------------------------------------------

export const STAT_TYPE_OPTIONS : { value : StatPrimitiveType; text : string }[] = [
    { value: 'number', text: 'Number' },
    { value: 'string', text: 'String' },
    { value: 'boolean', text: 'Boolean' },
    { value: 'pool', text: 'Pool' },
    { value: 'choice', text: 'Choice' },
    { value: 'block', text: 'Block' },
    { value: 'list', text: 'List' },
    { value: 'blank', text: 'Blank (spacer)' },
];

export const FLAT_STAT_TYPE_OPTIONS : { value : StatPrimitiveType; text : string }[] = [
    { value: 'number', text: 'Number' },
    { value: 'string', text: 'String' },
    { value: 'boolean', text: 'Boolean' },
    { value: 'pool', text: 'Pool' },
    { value: 'choice', text: 'Choice' },
];

//----------------------------------------------------------------------------------------------------------------------
// String Utilities
//----------------------------------------------------------------------------------------------------------------------

// Derives a valid camelCase identifier from a display name. Stat ids double as CEL references in computed
// expressions (`stats.<id>`), where hyphens would parse as subtraction — so ids must be identifier-safe, not slugs.
export function toIdentifier(name : string) : string
{
    const words = name
        .replace(/[^a-zA-Z0-9]+/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean);

    if(words.length === 0) { return ''; }

    const identifier = words
        .map((word, index) =>
        {
            const lower = word.toLowerCase();
            return index === 0 ? lower : lower.charAt(0).toUpperCase() + lower.slice(1);
        })
        .join('');

    // Identifiers can't start with a digit (invalid in CEL/JS); prefix an underscore if one leaks through.
    return (/^[0-9]/).test(identifier) ? `_${ identifier }` : identifier;
}

//----------------------------------------------------------------------------------------------------------------------
// Stat ID Generation
//----------------------------------------------------------------------------------------------------------------------

export function uniqueStatID(base : string, existing : Set<string>) : string
{
    const seed = base || 'stat';

    if(!existing.has(seed)) { return seed; }

    // Suffix without a separator so the result stays a valid identifier (`strength2`, not `strength-2`).
    let suffix = 2;
    while(existing.has(`${ seed }${ suffix }`)) { suffix++; }
    return `${ seed }${ suffix }`;
}

//----------------------------------------------------------------------------------------------------------------------
// Default Config
//----------------------------------------------------------------------------------------------------------------------

export function defaultConfigForType(type : StatPrimitiveType) : StatConfig
{
    switch (type)
    {
        case 'choice': return { options: [] };
        case 'list':
            return {
                itemType: {
                    id: 'item', name: 'Item', type: 'string', config: {}, display: { widget: 'default' },
                },
            };
        default: return {};
    }
}

//----------------------------------------------------------------------------------------------------------------------
// Drag Validation
//
// vue-draggable-plus hands `:move` the raw SortableJS event (no component-context wrapper), so we recover the node and
// parent kinds from the rendered element classes and defer the rule to canDrop().
//----------------------------------------------------------------------------------------------------------------------

type ParentKind = LayoutNode['type'] | 'root';

const NODE_KINDS : LayoutNode['type'][] = [ 'row', 'column', 'grid', 'group', 'stat' ];

interface SortableMoveEvent
{
    dragged : HTMLElement;
    to : HTMLElement;
}

function nodeKindFromElement(el : HTMLElement) : LayoutNode['type'] | null
{
    return NODE_KINDS.find((kind) => el.classList.contains(`editor-${ kind }`)) ?? null;
}

function parentKindFromContainer(el : HTMLElement) : ParentKind | null
{
    if(el.classList.contains('canvas-root')) { return 'root'; }
    if(el.classList.contains('row-body')) { return 'row'; }
    if(el.classList.contains('column-body')) { return 'column'; }
    if(el.classList.contains('grid-body')) { return 'grid'; }
    if(el.classList.contains('group-body')) { return 'group'; }
    return null;
}

export function moveValidator(evt : SortableMoveEvent) : boolean
{
    const draggedKind = nodeKindFromElement(evt.dragged);
    const parentKind = parentKindFromContainer(evt.to);
    if(!draggedKind || !parentKind) { return true; }
    return canDrop(draggedKind, parentKind);
}

//----------------------------------------------------------------------------------------------------------------------
// Badge Variants
//----------------------------------------------------------------------------------------------------------------------

export function typeBadgeVariant(type : StatPrimitiveType) : ColorVariant
{
    const variants : Record<StatPrimitiveType, ColorVariant> = {
        number: 'primary',
        string: 'success',
        boolean: 'info',
        pool: 'warning',
        choice: 'secondary',
        block: 'dark',
        list: 'danger',
        blank: 'light',
    };
    return variants[type] ?? 'secondary';
}

//----------------------------------------------------------------------------------------------------------------------
