//----------------------------------------------------------------------------------------------------------------------
// Generic System Models
//
// Type definitions and value helpers for the Generic RPG system: stat primitives, per-type config shapes, layout
// node types, and the top-level character/template interfaces.
//----------------------------------------------------------------------------------------------------------------------

//----------------------------------------------------------------------------------------------------------------------
// Stat Primitive Types
//----------------------------------------------------------------------------------------------------------------------

export type StatPrimitiveType = 'number' | 'string' | 'boolean' | 'pool' | 'choice' | 'block' | 'list' | 'blank';

//----------------------------------------------------------------------------------------------------------------------
// Per-Type Configs (what the template defines)
//----------------------------------------------------------------------------------------------------------------------

export interface NumberConfig
{
    min ?: number;
    max ?: number;
    default ?: number;
}

export interface StringConfig
{
    default ?: string;
}

export interface BooleanConfig
{
    default ?: boolean;
}

export interface PoolConfig
{
    min ?: number;
    overflow ?: boolean;
    default ?: { current : number; max : number };
}

export interface ChoiceConfig
{
    options : string[];
    default ?: string;
}

export interface BlockConfig
{
    extraProps ?: StatDefinition[];
}

export interface ListConfig
{
    itemType : StatDefinition;
}

export type BlankConfig = Record<string, never>;

export type StatConfig = NumberConfig | StringConfig | BooleanConfig | PoolConfig | ChoiceConfig | BlockConfig
    | ListConfig | BlankConfig;

//----------------------------------------------------------------------------------------------------------------------
// Display Config
//----------------------------------------------------------------------------------------------------------------------

export interface DisplayConfig
{
    widget : string;
    [ key : string ] : unknown;
}

//----------------------------------------------------------------------------------------------------------------------
// Value Types (what the character stores)
//----------------------------------------------------------------------------------------------------------------------

export interface PoolValue
{
    current : number;
    max : number;
}

export interface BlockValue
{
    title : string;
    content : string;
    extraProps ?: Record<string, unknown>;
}

export type StatValue = number | string | boolean | PoolValue | BlockValue | unknown[];

//----------------------------------------------------------------------------------------------------------------------
// Default Value Helper
//----------------------------------------------------------------------------------------------------------------------

/**
 * Returns the zero-value for a given stat primitive type.
 * Used when no explicit default is configured.
 */
export function zeroValue(type : StatPrimitiveType) : unknown
{
    switch (type)
    {
        case 'number': return 0;
        case 'string': return '';
        case 'boolean': return false;
        case 'pool': return { current: 0, max: 0 };
        case 'choice': return '';
        case 'block': return { title: '', content: '' };
        case 'list': return [];
        case 'blank': return null;
        default: return null;
    }
}

//----------------------------------------------------------------------------------------------------------------------
// Stat Definition
//----------------------------------------------------------------------------------------------------------------------

export interface StatDefinition
{
    id : string;
    name : string;
    type : StatPrimitiveType;
    config : StatConfig;
    display : DisplayConfig;

    // When true, this stat binds to a base character field (e.g. portrait) instead of details.values. The stat's id
    // must be one of BINDABLE_CHARACTER_FIELDS for the binding to take effect.
    base ?: boolean;

    // A CEL expression that derives this stat's value from others (referenced as `stats.<id>`). When set, the stat is
    // read-only, computed rather than stored, and excluded from details.values.
    computed ?: string;
}

//----------------------------------------------------------------------------------------------------------------------
// Layout Tree
//----------------------------------------------------------------------------------------------------------------------

export interface LayoutRow
{
    type : 'row';
    nodeID : string;
    children : LayoutNode[];
}

export interface LayoutColumn
{
    type : 'column';
    nodeID : string;
    width : number;
    children : LayoutNode[];
}

export interface LayoutGrid
{
    type : 'grid';
    nodeID : string;
    columns : number;
    children : LayoutNode[];
}

// How a group renders. 'section' is the classic labeled card of child widgets; 'stat-card' collapses the group into
// a single EotE-style stat card whose header and value row are the children's labels/values joined by `joiner`.
export interface GroupDisplay
{
    variant ?: 'section' | 'stat-card';
    joiner ?: string;
    labelPosition ?: 'top' | 'bottom';
}

export interface StatGroup
{
    type : 'group';
    nodeID : string;
    label : string;
    children : LayoutNode[];
    display ?: GroupDisplay;
}

export interface StatRef
{
    type : 'stat';
    nodeID : string;
    statID : string;
}

export type LayoutNode = LayoutRow | LayoutColumn | LayoutGrid | StatGroup | StatRef;

//----------------------------------------------------------------------------------------------------------------------
// Top-Level Interfaces
//----------------------------------------------------------------------------------------------------------------------

export interface GenericSystemDetails
{
    stats : StatDefinition[];
    layout : LayoutNode[];
    values : Record<string, unknown>;

    // Origin template this character's sheet was last applied from. Absent on characters created before this existed.
    templateID ?: string;
}

export interface GenericTemplateData
{
    stats : StatDefinition[];
    layout : LayoutNode[];
}

//----------------------------------------------------------------------------------------------------------------------
