# Generic System Design

A flexible, schema-as-data system that lets users create character sheets for any TTRPG. Instead of hardcoded
TypeScript interfaces and bespoke Vue components, the generic system uses **templates** (shareable stat block
definitions) and **dynamic rendering** (widget-based UI driven by the template schema).

## History

RPGKeeper originally had a generic system, but it was considered too complex and was removed. To see screenshots of the
original system, see the [screenshots](./generic/screenshots) directory.

## Core Concepts

### Templates

A **template** is a shareable starter kit for a character sheet. It defines:

- **Stat definitions** - what stats exist, their types, validation rules
- **Display config** - which widget renders each stat
- **Layout** - sections, columns, ordering of stats on the sheet
- **Default values** - starting values for new characters

Templates are stored as **supplements** (`system: 'generic'`, `type: 'template'`), using the existing supplement
infrastructure for CRUD, ownership, and sharing.

**Layout scaffolds** are simple presets (e.g., "2-column", "sidebar + main", "empty") used only during template
creation as starting points. They are not a runtime or storage concept.

### Character Instances

When a character is created from a template, the template is **snapshotted** into the character's `details` blob. The
character becomes fully self-contained - it carries its own copy of the schema, layout, and display config alongside its
values. There is no live reference back to the source template.

This means:

- Template deletion doesn't affect existing characters
- Template updates don't propagate to existing characters
- Users can modify the schema on individual characters without side effects
- No versioning, migration, or orphan detection needed

The character's `details` structure:

```typescript
interface GenericSystemDetails
{
    // Schema (snapshotted from template, can be modified per-character)
    stats : StatDefinition[];
    layout : LayoutNode[];

    // Character data
    values : Record<string, unknown>;
}
```

### Template Editor and Character Editor

Because the character carries its own schema, the template editor and character sheet editor **are the same UI**: a
single schema editor that edits the `LayoutNode` tree directly. The template editor works on schema + defaults; the
character editor works on schema + values. "Save as template" snapshots the current draft.

## Primitive Types

The system defines **7 data primitives** plus a `blank` layout spacer (8 registered types in total). Each data
primitive encapsulates the data semantics (validation, constraints) and a set of scoped **widgets** (rendering
options). Widgets are not shared across types; each primitive owns its widget set.

> **Implementation Status (Phase 2):** The widget lists below are the design target. Right now, each primitive type
> has exactly one default renderer and the stored `display.widget` field is not consulted at render time. The field
> is already in the schema, so templates saved today are forward-compatible; widget selection gets wired up in
> Phase 2.

### Number

Numeric value with optional min/max constraints.

- **Data**: single numeric value
- **Template config**: `min`, `max`, `default`
- **Widgets**: `NumberInput`, `NumberSpinbox`, `NumberSlider`, `NumberLabel`, `NumberDots` (VtM-style filled circles),
  `NumberPips` (EotE-style filled diamonds), `NumberCheckboxes` (death save-style), `NumberClock` (BitD-style segments)

The "bounded number with visual fill" pattern covers a huge range of RPG mechanics: VtM attribute dots, EotE skill
ranks, Fate stress boxes, D&D death saves, BitD clocks, condition tracks, etc. These are all just `Number` with
different widgets.

### String

Freeform text value.

- **Data**: string
- **Template config**: `default`
- **Widgets**: `StringInput`, `StringTextarea`, `StringLabel`

### Boolean

True/false flag for conditions or toggleable states.

- **Data**: boolean
- **Template config**: `default`
- **Widgets**: `BooleanCheckbox`, `BooleanToggle`

### Pool

A current/max pair for depletable resources (HP, mana, spell slots, etc.). Both current and max are character data
(max can change, e.g., when leveling up).

- **Data**: `{ current: number, max: number }`
- **Template config**: `min` (for current), `default` (for both current and max)
- **Widgets**: `PoolBar` (visual bar with current/max), `PoolInput` (current/max number inputs), `PoolDots`
  (VtM willpower-style spendable dots), `PoolCompact` (inline compact display)

The distinction between `NumberDots` and `PoolDots`: NumberDots shows a rating where max comes from the template
definition (static). PoolDots shows a spendable resource where both current and max are character data (dynamic).

### Choice

A string value constrained to a predefined list of options. The options list is part of the template schema, making
this a validation concern, not just a rendering concern.

- **Data**: string (one of the predefined options)
- **Template config**: `options: string[]`, `default`
- **Widgets**: `ChoiceDropdown`, `ChoiceRadio`, `ChoiceButtons`

### Block

A titled content block with markdown body and optional embedded primitives. This is the general-purpose "thing with
properties" type, covering spells, feats, equipment, notes, class features, etc.

- **Data**: `{ title: string, content: string, extraProps?: Record<string, PrimitiveValue> }`
- **Template config**: `extraPropDefinitions` (definitions for embedded primitives - any type except Block)
- **Widgets**: `BlockCard`, `BlockCompact`, `BlockRow`

The no-nested-blocks rule provides a clean recursion boundary. Extra props use the same primitive types (Number, String,
Boolean, Pool, Choice) with their own display config.

### List

An array of any single primitive type. Provides add/remove/reorder UI.

- **Data**: array of the item type's values
- **Template config**: `itemType` (a primitive type definition including display config)
- **Widgets**: `ListTable`, `ListCards`, `ListTags` (for simple string lists), `ListInline`

### Blank

A layout spacer with no data and no configuration, used to pad grid cells or fill empty slots in a row.

- **Data**: none
- **Template config**: none
- **Widgets**: none (renders as empty space)

## Stat Definition Structure

Each stat in a template is defined as:

```typescript
interface StatDefinition
{
    // Identity
    id : string;          // Unique key, used in values Record
    name : string;        // Display name

    // Type (discriminated union)
    type : 'number' | 'string' | 'boolean' | 'pool' | 'choice' | 'block' | 'list';

    // Type-specific config (min, max, options, itemType, extraPropDefinitions, etc.)
    config : TypeConfig;

    // Rendering
    display : {
        widget : string;  // Widget name, scoped to the primitive type
        // Widget-specific config (label overrides, colors, etc.)
        [key : string] : unknown;
    };
}
```

### Stable Stat IDs

A stat's `id` is a surrogate key generated once at creation and never changed. It is not derived from the display
`name`, so renaming a stat leaves the `id` untouched. The character's `values` record (keyed by stat id) and any
`StatRef` nodes in the layout survive renames without migration. Any future computed-stat or formula feature also
gets a stable namespace to reference.

## Layout Structure

The template layout is a recursive **`LayoutNode` tree** that maps directly to the rendered character sheet. There
is exactly one layout model. The schema editor edits this tree in place; "save as template" snapshots the current
draft. There is no separate editor-side representation and no conversion layer.

```typescript
type LayoutNode = LayoutRow | LayoutColumn | LayoutGrid | StatGroup | StatRef;

interface LayoutRow    { type : 'row';    nodeID : string; children : LayoutNode[]; }
interface LayoutColumn { type : 'column'; nodeID : string; width : number; children : LayoutNode[]; }
interface LayoutGrid   { type : 'grid';   nodeID : string; columns : number; children : LayoutNode[]; }
interface StatGroup    { type : 'group';  nodeID : string; label : string; children : LayoutNode[]; }
interface StatRef      { type : 'stat';   nodeID : string; statID : string; }
```

**Nesting rules:**

- The root `layout` array accepts `LayoutRow` and `StatGroup` nodes at the top level.
- `LayoutRow` children are `LayoutColumn` nodes.
- `LayoutColumn` children are `StatGroup` and `LayoutGrid` nodes.
- `StatGroup` and `LayoutGrid` children are `StatRef` and `blank` spacer nodes.

Every node carries a `nodeID`, a stable generated key used for editor selection and drag-and-drop identity. Node
IDs are never user-edited and never derived from the node's content.

## Storage

### Templates

Templates are vended through the supplement infrastructure (`system: 'generic'`, `type: 'template'`), but
they have two distinct origins:

**Official starter templates** ship in `static.db` alongside other read-only game content. They are built
from YAML source files at `src/systems/src/generic/static/supplements/templates/` by `npm run db:build-static`
and are served with `official: true`. They cannot be modified or deleted by users.

**User-created templates** are homebrew supplements stored in the main `rpgk.db` supplement table:

```
system:  'generic'
type:    'template'
name:    'My Custom Sheet'
owner:   'account-id'
data:    { stats: [ ...stat definitions... ], layout: [ ...layout nodes... ] }
```

Uses the existing supplement infrastructure - auto-generated CRUD routes, ownership, and system scoping.

### Characters (Character Table)

The `details` JSON blob contains the full snapshotted schema alongside character values:

```
details: {
    stats:  [ ...stat definitions... ],
    layout: [ ...layout nodes... ],
    values: { statId: value, ... }
}
```

## Not In Scope

- **LLM integration** - no rule engines, no automated cost deduction
- **Computed/derived stats** - no formulas or cross-stat dependencies
- **Object primitive** - block + layout sections cover structured/grouped data needs
- **Live template references** - characters are self-contained snapshots