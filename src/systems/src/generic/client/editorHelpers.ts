//----------------------------------------------------------------------------------------------------------------------
// editorHelpers
//
// Shared utility helpers for the Generic system's schema/character editor components.
//----------------------------------------------------------------------------------------------------------------------

import type { ColorVariant } from 'bootstrap-vue-next';

// Models
import type { StatConfig, StatPrimitiveType } from '../models.ts';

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

export function slugify(name : string) : string
{
    return name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
}

//----------------------------------------------------------------------------------------------------------------------
// Stat ID Generation
//----------------------------------------------------------------------------------------------------------------------

export function uniqueStatID(base : string, existing : Set<string>) : string
{
    const seed = base || 'stat';

    if(!existing.has(seed)) { return seed; }

    let suffix = 2;
    while(existing.has(`${ seed }-${ suffix }`)) { suffix++; }
    return `${ seed }-${ suffix }`;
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
