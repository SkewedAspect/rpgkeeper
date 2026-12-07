//----------------------------------------------------------------------------------------------------------------------
// Schema Editor Context - Provide/inject context shared by all editor child components
//
// The editor reads and mutates the canonical LayoutNode[] tree directly. Selection and drag keys ride on each
// node's stable nodeID; mutations address nodes by nodeID and mutate the reactive proxy in place.
//----------------------------------------------------------------------------------------------------------------------

import { type ComputedRef, type InjectionKey, type Ref, inject } from 'vue';

// Models
import type { GroupDisplay, LayoutNode, StatDefinition, StatPrimitiveType } from '../models.ts';

//----------------------------------------------------------------------------------------------------------------------
// Selection Types
//----------------------------------------------------------------------------------------------------------------------

export type Selection = string | null;

//----------------------------------------------------------------------------------------------------------------------
// Context Interface
//----------------------------------------------------------------------------------------------------------------------

export interface SchemaEditorContext
{
    // Reactive state
    layout : Ref<LayoutNode[]>;
    stats : Ref<StatDefinition[]>;
    selectedNodeID : Ref<Selection>;
    readonly : Ref<boolean> | ComputedRef<boolean>;

    // Lookups
    findNode(nodeID : string) : LayoutNode | null;
    findStat(statID : string) : StatDefinition | null;
    orphanStats() : StatDefinition[];

    // Selection
    select(nodeID : Selection) : void;
    clearSelection() : void;

    // Structural mutations
    setChildren(parentNodeID : string | null, children : LayoutNode[]) : void;
    removeNode(nodeID : string) : void;

    addRow(parentNodeID : string | null) : string;
    addColumn(rowNodeID : string) : string;
    addGroup(parentNodeID : string | null) : string;

    // Grid mutations
    wrapChildrenInGrid(containerNodeID : string, columns ?: number) : void;
    unwrapGrid(gridNodeID : string) : void;
    setGridColumns(gridNodeID : string, columns : number) : void;
    isGridContainer(containerNodeID : string) : boolean;

    // Container property mutations
    setColumnWidth(columnNodeID : string, width : number) : void;
    setGroupLabel(groupNodeID : string, label : string) : void;
    setGroupDisplay(groupNodeID : string, display : GroupDisplay) : void;

    // Stat mutations
    addStat(parentNodeID : string, type : StatPrimitiveType) : void;
    addStatRef(parentNodeID : string, statID : string) : void;
    updateStatDef(statID : string, field : 'name' | 'config' | 'display' | 'base', value : unknown) : void;
    changeStatType(statID : string, newType : StatPrimitiveType) : void;
    removeStat(statID : string) : void;
}

//----------------------------------------------------------------------------------------------------------------------
// Injection Key
//----------------------------------------------------------------------------------------------------------------------

export const EDITOR_CONTEXT_KEY : InjectionKey<SchemaEditorContext> = Symbol('schema-editor');

//----------------------------------------------------------------------------------------------------------------------
// Composable
//----------------------------------------------------------------------------------------------------------------------

export function useEditorContext() : SchemaEditorContext
{
    const ctx = inject(EDITOR_CONTEXT_KEY);
    if(!ctx) { throw new Error('useEditorContext() called outside of schema editor'); }
    return ctx;
}

//----------------------------------------------------------------------------------------------------------------------
