//----------------------------------------------------------------------------------------------------------------------
// Generic System Models
//----------------------------------------------------------------------------------------------------------------------

//----------------------------------------------------------------------------------------------------------------------
// Stat Primitive Types
//----------------------------------------------------------------------------------------------------------------------

export type StatPrimitiveType = 'number' | 'string' | 'boolean' | 'pool' | 'choice' | 'block' | 'list';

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

export type StatConfig = NumberConfig | StringConfig | BooleanConfig | PoolConfig | ChoiceConfig | BlockConfig
    | ListConfig;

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
}

//----------------------------------------------------------------------------------------------------------------------
// Layout Tree
//----------------------------------------------------------------------------------------------------------------------

export interface LayoutRow
{
    type : 'row';
    children : LayoutNode[];
}

export interface LayoutColumn
{
    type : 'column';
    width : number;
    children : LayoutNode[];
}

export interface LayoutGrid
{
    type : 'grid';
    columns : number;
    children : LayoutNode[];
}

export interface StatGroup
{
    type : 'group';
    label : string;
    children : LayoutNode[];
}

export interface StatRef
{
    type : 'stat';
    id : string;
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
}

export interface GenericTemplateData
{
    stats : StatDefinition[];
    layout : LayoutNode[];
}

//----------------------------------------------------------------------------------------------------------------------
