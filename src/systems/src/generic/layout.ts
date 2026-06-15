//----------------------------------------------------------------------------------------------------------------------
// Generic Layout Helpers
//
// Pure, framework-free helpers for constructing, traversing, and validating the canonical LayoutNode[] tree. Node
// IDs are stable handles used for selection and drag keys; they are generated once and never regenerated.
//----------------------------------------------------------------------------------------------------------------------

// Models
import type { LayoutColumn, LayoutGrid, LayoutNode, LayoutRow, StatGroup, StatRef } from './models.ts';

//----------------------------------------------------------------------------------------------------------------------
// Node Construction
//----------------------------------------------------------------------------------------------------------------------

// Web Crypto's randomUUID lives on the global `crypto` in both modern browsers and Node 24+, so this stays
// portable across the client bundle and the server without a node:crypto import.
export function newNodeID() : string
{
    return globalThis.crypto.randomUUID();
}

export function makeRow(children : LayoutNode[] = []) : LayoutRow
{
    return { type: 'row', nodeID: newNodeID(), children };
}

export function makeColumn(width = 1, children : LayoutNode[] = []) : LayoutColumn
{
    return { type: 'column', nodeID: newNodeID(), width, children };
}

export function makeGrid(columns = 3, children : LayoutNode[] = []) : LayoutGrid
{
    return { type: 'grid', nodeID: newNodeID(), columns, children };
}

export function makeGroup(label = '', children : LayoutNode[] = []) : StatGroup
{
    return { type: 'group', nodeID: newNodeID(), label, children };
}

export function makeStatRef(statID : string) : StatRef
{
    return { type: 'stat', nodeID: newNodeID(), statID };
}

//----------------------------------------------------------------------------------------------------------------------
// Type Guards
//----------------------------------------------------------------------------------------------------------------------

export function isContainer(node : LayoutNode) : node is LayoutRow | LayoutColumn | LayoutGrid | StatGroup
{
    return node.type !== 'stat';
}

//----------------------------------------------------------------------------------------------------------------------
// Node ID Backfill
//----------------------------------------------------------------------------------------------------------------------

/**
 * Recursively assigns a nodeID to any node missing one, mutating the tree in place. Used when loading layouts
 * authored before nodeIDs existed (or from templates) so every node carries a stable handle.
 */
export function ensureNodeIDs(nodes : LayoutNode[]) : LayoutNode[]
{
    for(const node of nodes)
    {
        if(!node.nodeID) { node.nodeID = newNodeID(); }
        if(isContainer(node)) { ensureNodeIDs(node.children); }
    }
    return nodes;
}

//----------------------------------------------------------------------------------------------------------------------
// Traversal
//----------------------------------------------------------------------------------------------------------------------

export function findNodeByID(roots : LayoutNode[], nodeID : string) : LayoutNode | null
{
    for(const node of roots)
    {
        if(node.nodeID === nodeID) { return node; }
        if(isContainer(node))
        {
            const found = findNodeByID(node.children, nodeID);
            if(found) { return found; }
        }
    }
    return null;
}

/**
 * Locates the live children array (and index) that directly contains the given nodeID. Top-level nodes report
 * the roots array as their siblings. Returns null when the node is not found. Callers may splice the returned
 * siblings array directly — it is the live reactive array, not a copy.
 */
export function findParentOf(
    roots : LayoutNode[],
    nodeID : string
) : { siblings : LayoutNode[]; index : number } | null
{
    const topIndex = roots.findIndex((node) => node.nodeID === nodeID);
    if(topIndex !== -1) { return { siblings: roots, index: topIndex }; }

    for(const node of roots)
    {
        if(isContainer(node))
        {
            const found = findParentOf(node.children, nodeID);
            if(found) { return found; }
        }
    }
    return null;
}

export function collectReferencedStatIDs(roots : LayoutNode[]) : Set<string>
{
    const ids = new Set<string>();

    const walk = (nodes : LayoutNode[]) : void =>
    {
        for(const node of nodes)
        {
            if(node.type === 'stat') { ids.add(node.statID); }
            else { walk(node.children); }
        }
    };

    walk(roots);
    return ids;
}

//----------------------------------------------------------------------------------------------------------------------
// Drop Validation
//----------------------------------------------------------------------------------------------------------------------

/**
 * Whether a node of childType may be dropped directly into a parent of parentType.
 *
 * - root   accepts row | group
 * - row    accepts column
 * - column accepts group | grid | stat
 * - group  accepts stat
 * - grid   accepts stat
 */
export function canDrop(childType : LayoutNode['type'], parentType : LayoutNode['type'] | 'root') : boolean
{
    switch (parentType)
    {
        case 'root': return childType === 'row' || childType === 'group';
        case 'row': return childType === 'column';
        case 'column': return childType === 'group' || childType === 'grid' || childType === 'stat';
        case 'group': return childType === 'stat';
        case 'grid': return childType === 'stat';
        default: return false;
    }
}

//----------------------------------------------------------------------------------------------------------------------
