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
import StringWidget from './stringWidget.vue';
import ImageWidget from './imageWidget.vue';
import BooleanWidget from './booleanWidget.vue';
import PoolWidget from './poolWidget.vue';
import ChoiceWidget from './choiceWidget.vue';
import BlockWidget from './blockWidget.vue';
import ListWidget from './listWidget.vue';
import BlankWidget from './blankWidget.vue';

//----------------------------------------------------------------------------------------------------------------------
// Types
//----------------------------------------------------------------------------------------------------------------------

export interface WidgetSet
{
    default : string;
    widgets : Record<string, Component>;
}

//----------------------------------------------------------------------------------------------------------------------
// Registry
//----------------------------------------------------------------------------------------------------------------------

export const WIDGETS : Record<StatPrimitiveType, WidgetSet> = {
    number: { default: 'input', widgets: { input: NumberWidget as Component } },
    string: { default: 'textarea', widgets: { textarea: StringWidget as Component, image: ImageWidget as Component } },
    boolean: { default: 'checkbox', widgets: { checkbox: BooleanWidget as Component } },
    pool: { default: 'input', widgets: { input: PoolWidget as Component } },
    choice: { default: 'select', widgets: { select: ChoiceWidget as Component } },
    block: { default: 'card', widgets: { card: BlockWidget as Component } },
    list: { default: 'card', widgets: { card: ListWidget as Component } },
    blank: { default: 'spacer', widgets: { spacer: BlankWidget as Component } },
};

//----------------------------------------------------------------------------------------------------------------------
// Resolver
//----------------------------------------------------------------------------------------------------------------------

export function resolveWidget(type : StatPrimitiveType, widgetName ?: string) : Component
{
    const set = WIDGETS[type];
    return (widgetName && set.widgets[widgetName]) ? set.widgets[widgetName] : set.widgets[set.default];
}

//----------------------------------------------------------------------------------------------------------------------
