//----------------------------------------------------------------------------------------------------------------------
// Generic System Schema
//----------------------------------------------------------------------------------------------------------------------

import { z } from 'zod';
import { jsonCodec } from '@rpgk/core';

//----------------------------------------------------------------------------------------------------------------------
// Config Schemas
//----------------------------------------------------------------------------------------------------------------------

export const NumberConfigSchema = z.object({
    min: z.number().optional(),
    max: z.number().optional(),
    default: z.number().optional(),
});

export const StringConfigSchema = z.object({
    default: z.string().optional(),
});

export const BooleanConfigSchema = z.object({
    default: z.boolean().optional(),
});

export const PoolConfigSchema = z.object({
    min: z.number().optional(),
    overflow: z.boolean().optional(),
    default: z.object({
        current: z.number(),
        max: z.number(),
    }).optional(),
});

export const ChoiceConfigSchema = z.object({
    options: z.array(z.string()),
    default: z.string().optional(),
});

export const DisplayConfigSchema = z.object({
    widget: z.string(),
}).passthrough();

//----------------------------------------------------------------------------------------------------------------------
// Stat Definition Schema (with lazy references for block/list recursion)
//----------------------------------------------------------------------------------------------------------------------

// Shared stat branches — used by both FlatStatDefinitionSchema and StatDefinitionSchema.
// Extracted to avoid duplicating the 5 base type schemas.
const numberStatBranch = z.object({
    id: z.string(),
    name: z.string(),
    type: z.literal('number'),
    config: NumberConfigSchema,
    display: DisplayConfigSchema,
});

const stringStatBranch = z.object({
    id: z.string(),
    name: z.string(),
    type: z.literal('string'),
    config: StringConfigSchema,
    display: DisplayConfigSchema,
});

const booleanStatBranch = z.object({
    id: z.string(),
    name: z.string(),
    type: z.literal('boolean'),
    config: BooleanConfigSchema,
    display: DisplayConfigSchema,
});

const poolStatBranch = z.object({
    id: z.string(),
    name: z.string(),
    type: z.literal('pool'),
    config: PoolConfigSchema,
    display: DisplayConfigSchema,
});

const choiceStatBranch = z.object({
    id: z.string(),
    name: z.string(),
    type: z.literal('choice'),
    config: ChoiceConfigSchema,
    display: DisplayConfigSchema,
});

export const BlankConfigSchema = z.object({});

const blankStatBranch = z.object({
    id: z.string(),
    name: z.string(),
    type: z.literal('blank'),
    config: BlankConfigSchema,
    display: DisplayConfigSchema,
});

// Block extraProps cannot themselves be blocks (no recursion). "Flat" excludes block, list, and blank — a spacer
// has no meaning as a block property.
const FlatStatDefinitionSchema = z.discriminatedUnion('type', [
    numberStatBranch, stringStatBranch, booleanStatBranch, poolStatBranch, choiceStatBranch,
]);

export const BlockConfigSchema = z.object({
    extraProps: z.array(FlatStatDefinitionSchema).optional(),
});

// ListConfigSchema and StatDefinitionSchema are mutually recursive: list items are stat definitions, and stat
// definitions include the list type. z.lazy() defers resolution, but eslint's no-use-before-define doesn't
// understand runtime-deferred references. The forward reference is safe because z.lazy() only resolves when
// the schema is actually used for parsing, by which time StatDefinitionSchema is fully initialized.

export const ListConfigSchema : z.ZodObject<{ itemType : z.ZodType }> = z.object({
    // eslint-disable-next-line no-use-before-define
    itemType: z.lazy(() => StatDefinitionSchema),
});

// Stat-level flags that live on the FULL stat union only. `base` binds a stat to a base character field (block
// extraProps — the Flat union — can't be base-bound); `computed` holds a CEL expression that derives the value.
const statFlags = { base: z.boolean().optional(), computed: z.string().optional() };

export const StatDefinitionSchema : z.ZodType = z.discriminatedUnion('type', [
    numberStatBranch.extend(statFlags),
    stringStatBranch.extend(statFlags),
    booleanStatBranch.extend(statFlags),
    poolStatBranch.extend(statFlags),
    choiceStatBranch.extend(statFlags),
    blankStatBranch.extend(statFlags),
    z.object({
        id: z.string(),
        name: z.string(),
        type: z.literal('block'),
        config: BlockConfigSchema,
        display: DisplayConfigSchema,
        ...statFlags,
    }),
    z.object({
        id: z.string(),
        name: z.string(),
        type: z.literal('list'),
        config: ListConfigSchema,
        display: DisplayConfigSchema,
        ...statFlags,
    }),
]);

//----------------------------------------------------------------------------------------------------------------------
// Layout Node Schemas
//----------------------------------------------------------------------------------------------------------------------

// Define leaf schema first (no children, no forward reference)
export const StatRefSchema = z.object({
    type: z.literal('stat'),
    nodeID: z.string(),
    statID: z.string(),
});

// LayoutNodeSchema is recursive: container nodes have children that are layout nodes. Same z.lazy() pattern.
// The forward references to Row/Column/Grid/Group schemas are safe — z.lazy() defers resolution until parse time.
/* eslint-disable no-use-before-define */
const LayoutNodeSchema : z.ZodType = z.lazy(() => z.discriminatedUnion('type', [
    LayoutRowSchema,
    LayoutColumnSchema,
    LayoutGridSchema,
    StatGroupSchema,
    StatRefSchema,
]));
/* eslint-enable no-use-before-define */

export const LayoutRowSchema = z.object({
    type: z.literal('row'),
    nodeID: z.string(),
    children: z.array(LayoutNodeSchema),
});

export const LayoutColumnSchema = z.object({
    type: z.literal('column'),
    nodeID: z.string(),
    width: z.number(),
    children: z.array(LayoutNodeSchema),
});

export const LayoutGridSchema = z.object({
    type: z.literal('grid'),
    nodeID: z.string(),
    columns: z.number()
        .int()
        .min(1),
    children: z.array(LayoutNodeSchema),
});

export const GroupDisplaySchema = z.object({
    variant: z.enum([ 'section', 'stat-card' ]).optional(),
    joiner: z.string().optional(),
    labelPosition: z.enum([ 'top', 'bottom' ]).optional(),
});

export const StatGroupSchema = z.object({
    type: z.literal('group'),
    nodeID: z.string(),
    label: z.string(),
    children: z.array(LayoutNodeSchema),
    display: GroupDisplaySchema.optional(),
});

export { LayoutNodeSchema };

//----------------------------------------------------------------------------------------------------------------------
// Top-Level Schemas
//----------------------------------------------------------------------------------------------------------------------

export const GenericDetailsSchema = z.object({
    stats: z.array(StatDefinitionSchema),
    layout: z.array(LayoutNodeSchema),
    values: z.record(z.string(), z.unknown()),
    templateID: z.string().optional(),
});

export const GenericTemplateDataSchema = z.object({
    stats: z.array(StatDefinitionSchema),
    layout: z.array(LayoutNodeSchema),
});

//----------------------------------------------------------------------------------------------------------------------
// Codecs
//----------------------------------------------------------------------------------------------------------------------

export const GenericDetailsCodec = jsonCodec(GenericDetailsSchema);

//----------------------------------------------------------------------------------------------------------------------
// Type Inference
//----------------------------------------------------------------------------------------------------------------------

export type GenericDetailsFromSchema = z.infer<typeof GenericDetailsSchema>;
export type GenericTemplateDataFromSchema = z.infer<typeof GenericTemplateDataSchema>;

//----------------------------------------------------------------------------------------------------------------------
