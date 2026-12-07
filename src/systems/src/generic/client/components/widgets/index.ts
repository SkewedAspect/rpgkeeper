//----------------------------------------------------------------------------------------------------------------------
// Widget Registry
//
// Maps each stat primitive type to its available widget components and provides a resolver that honours the stat's
// display.widget preference, falling back to the type's default when the requested widget is not registered.
// This fallback is intentional: existing stored display.widget values (e.g. 'number', 'string', 'default') pre-date
// the named widget slots and will not match any registered key, so they always resolve to the type default.
//----------------------------------------------------------------------------------------------------------------------

import type { Component } from 'vue';

// Models
import type { StatPrimitiveType } from '../../../models.ts';

// Widgets
import NumberWidget from './numberWidget.vue';
import NumberRangeWidget from './numberRangeWidget.vue';
import CardWidget from './cardWidget.vue';
import StringWidget from './stringWidget.vue';
import ImageWidget from './imageWidget.vue';
import BooleanWidget from './booleanWidget.vue';
import BooleanToggleWidget from './booleanToggleWidget.vue';
import PoolWidget from './poolWidget.vue';
import PoolBarWidget from './poolBarWidget.vue';
import PoolDotsWidget from './poolDotsWidget.vue';
import PoolCheckboxesWidget from './poolCheckboxesWidget.vue';
import PoolClockWidget from './poolClockWidget.vue';
import ChoiceWidget from './choiceWidget.vue';
import BlockWidget from './blockWidget.vue';
import ListWidget from './listWidget.vue';
import BlankWidget from './blankWidget.vue';

//----------------------------------------------------------------------------------------------------------------------
// Types
//----------------------------------------------------------------------------------------------------------------------

export interface WidgetDef
{
    component : Component;
    label : string;
}

export interface WidgetSet
{
    default : string;
    widgets : Record<string, WidgetDef>;
}

//----------------------------------------------------------------------------------------------------------------------
// Registry
//----------------------------------------------------------------------------------------------------------------------

export const WIDGETS : Record<StatPrimitiveType, WidgetSet> = {
    number: {
        default: 'input',
        widgets: {
            input: { component: NumberWidget as Component, label: 'Input' },
            range: { component: NumberRangeWidget as Component, label: 'Range' },
            card: { component: CardWidget as Component, label: 'Card' },
        },
    },
    string: {
        default: 'textarea',
        widgets: {
            textarea: { component: StringWidget as Component, label: 'Text' },
            image: { component: ImageWidget as Component, label: 'Image' },
        },
    },
    boolean: {
        default: 'checkbox',
        widgets: {
            checkbox: { component: BooleanWidget as Component, label: 'Checkbox' },
            toggle: { component: BooleanToggleWidget as Component, label: 'Toggle' },
        },
    },
    pool: {
        default: 'input',
        widgets: {
            input: { component: PoolWidget as Component, label: 'Inputs' },
            bar: { component: PoolBarWidget as Component, label: 'Bar' },
            dots: { component: PoolDotsWidget as Component, label: 'Dots' },
            checkboxes: { component: PoolCheckboxesWidget as Component, label: 'Checkboxes' },
            clock: { component: PoolClockWidget as Component, label: 'Clock' },
            card: { component: CardWidget as Component, label: 'Card' },
        },
    },
    choice: {
        default: 'select',
        widgets: {
            select: { component: ChoiceWidget as Component, label: 'Dropdown' },
        },
    },
    block: {
        default: 'card',
        widgets: {
            card: { component: BlockWidget as Component, label: 'Card' },
        },
    },
    list: {
        default: 'card',
        widgets: {
            card: { component: ListWidget as Component, label: 'Card' },
        },
    },
    blank: {
        default: 'spacer',
        widgets: {
            spacer: { component: BlankWidget as Component, label: 'Spacer' },
        },
    },
};

//----------------------------------------------------------------------------------------------------------------------
// Resolver
//----------------------------------------------------------------------------------------------------------------------

export function resolveWidget(type : StatPrimitiveType, widgetName ?: string) : Component
{
    const set = WIDGETS[type];
    const def = (widgetName && set.widgets[widgetName]) ? set.widgets[widgetName] : set.widgets[set.default];
    return def.component;
}

//----------------------------------------------------------------------------------------------------------------------
// Picker Helper
//----------------------------------------------------------------------------------------------------------------------

export function widgetOptions(type : StatPrimitiveType) : { value : string; text : string }[]
{
    const set = WIDGETS[type];
    return Object.entries(set.widgets).map(([ value, def ]) => ({ value, text: def.label }));
}

//----------------------------------------------------------------------------------------------------------------------
