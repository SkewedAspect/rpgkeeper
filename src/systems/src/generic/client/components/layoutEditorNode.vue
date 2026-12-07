<!----------------------------------------------------------------------------------------------------------------------
  -- Layout Editor Node - Recursive node renderer for the WYSIWYG layout editor
  --
  -- Switches on node.type, recursing through nested draggables. Affordances are gated by node TYPE, not depth, so
  -- arbitrarily nested trees render and edit faithfully.
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <!-- Row -->
    <div
        v-if="node.type === 'row'"
        class="editor-node editor-row"
        :class="{ selected: isSelected }"
        @click.stop="ctx.select(node.nodeID)"
    >
        <div class="node-header text-muted small" @click.stop="ctx.select(node.nodeID)">
            <span class="node-drag-handle"><Fa icon="grip-vertical" /></span>
            <span class="flex-grow-1">Row</span>
            <BButton
                v-if="!ctx.readonly.value"
                variant="outline-secondary"
                size="sm"
                @click.stop="ctx.addColumn(node.nodeID)"
            >
                <Fa icon="plus" /> Column
            </BButton>
        </div>

        <VueDraggable
            :model-value="node.children"
            class="row-body d-flex gap-2"
            group="layout-nodes"
            handle=".node-drag-handle"
            :animation="150"
            :disabled="ctx.readonly.value"
            :move="moveValidator"
            @update:model-value="onChildrenUpdate"
        >
            <LayoutEditorNode
                v-for="child in node.children"
                :key="child.nodeID"
                :node="child"
            />
        </VueDraggable>

        <div v-if="node.children.length === 0" class="empty-state text-muted fst-italic small">
            Empty row. Add a column.
        </div>
    </div>

    <!-- Column -->
    <div
        v-else-if="node.type === 'column'"
        class="editor-node editor-column d-flex flex-column"
        :class="{ selected: isSelected }"
        :style="{ flex: node.width }"
        @click.stop="ctx.select(node.nodeID)"
    >
        <div class="node-header text-muted small" @click.stop="ctx.select(node.nodeID)">
            <span class="node-drag-handle"><Fa icon="grip-vertical" /></span>
            <span class="flex-grow-1">Column (flex: {{ node.width }})</span>
            <BButton
                v-if="!ctx.readonly.value"
                variant="outline-secondary"
                size="sm"
                @click.stop="ctx.addGroup(node.nodeID)"
            >
                <Fa icon="plus" /> Section
            </BButton>
        </div>

        <VueDraggable
            :model-value="node.children"
            class="column-body d-flex flex-column gap-2"
            group="layout-nodes"
            handle=".node-drag-handle"
            :animation="150"
            :disabled="ctx.readonly.value"
            :move="moveValidator"
            @update:model-value="onChildrenUpdate"
        >
            <LayoutEditorNode
                v-for="child in node.children"
                :key="child.nodeID"
                :node="child"
            />
        </VueDraggable>

        <div v-if="node.children.length === 0" class="empty-state text-muted fst-italic small">
            Empty column. Add a section.
        </div>
    </div>

    <!-- Grid -->
    <div
        v-else-if="node.type === 'grid'"
        class="editor-node editor-grid"
        :class="{ selected: isSelected }"
        @click.stop="ctx.select(node.nodeID)"
    >
        <div class="node-header text-muted small" @click.stop="ctx.select(node.nodeID)">
            <span class="node-drag-handle"><Fa icon="grip-vertical" /></span>
            <span class="flex-grow-1">Grid ({{ node.columns }} cols)</span>
        </div>

        <VueDraggable
            :model-value="node.children"
            class="grid-body"
            :style="{ display: 'grid', gridTemplateColumns: `repeat(${ node.columns }, minmax(0, 1fr))`, gap: '0.5rem' }"
            group="layout-nodes"
            handle=".node-drag-handle"
            :animation="150"
            :disabled="ctx.readonly.value"
            :move="moveValidator"
            @update:model-value="onChildrenUpdate"
        >
            <LayoutEditorNode
                v-for="child in node.children"
                :key="child.nodeID"
                :node="child"
            />
        </VueDraggable>

        <div v-if="node.children.length === 0" class="empty-state text-muted fst-italic small">
            Empty grid. Drop stats here.
        </div>
    </div>

    <!-- Group -->
    <div
        v-else-if="node.type === 'group'"
        class="editor-node editor-group card"
        :class="{ selected: isSelected }"
        @click.stop="ctx.select(node.nodeID)"
    >
        <div class="card-header d-flex align-items-center gap-2 py-2" @click.stop="ctx.select(node.nodeID)">
            <span class="node-drag-handle"><Fa icon="grip-vertical" /></span>
            <span class="fw-bold flex-grow-1">{{ node.label || '(untitled section)' }}</span>
            <BDropdown
                v-if="!ctx.readonly.value"
                text="+ Stat"
                variant="outline-secondary"
                size="sm"
                @click.stop
            >
                <BDropdownItem
                    v-for="opt in statTypeOptions"
                    :key="opt.value"
                    @click="ctx.addStat(node.nodeID, opt.value)"
                >
                    {{ opt.text }}
                </BDropdownItem>
            </BDropdown>
        </div>

        <div class="card-body py-2">
            <!-- inert WYSIWYG preview of the stat-card face; the draggable list below keeps children editable -->
            <div
                v-if="groupNode && groupNode.display?.variant === 'stat-card'"
                class="stat-card-preview mb-2"
                inert
            >
                <StatCardGroup
                    :node="groupNode"
                    :stats="ctx.stats.value"
                    :values="previewValues"
                    :readonly="true"
                />
            </div>

            <VueDraggable
                :model-value="node.children"
                class="group-body d-flex flex-column gap-2"
                group="layout-nodes"
                handle=".node-drag-handle"
                :animation="150"
                :disabled="ctx.readonly.value"
                :move="moveValidator"
                @update:model-value="onChildrenUpdate"
            >
                <LayoutEditorNode
                    v-for="child in node.children"
                    :key="child.nodeID"
                    :node="child"
                />
            </VueDraggable>

            <div v-if="node.children.length === 0" class="empty-state text-muted fst-italic small py-2">
                No stats in this section.
            </div>
        </div>
    </div>

    <!-- Stat (leaf) -->
    <div
        v-else-if="node.type === 'stat'"
        class="editor-node editor-stat"
        :class="{ selected: isSelected }"
        @click.stop="ctx.select(node.nodeID)"
    >
        <span class="node-drag-handle stat-handle"><Fa icon="grip-vertical" /></span>
        <!-- inert + pointer-events:none keep the preview non-interactive while rendering the editable (sheet)
             form, so the editor is true WYSIWYG (a widget's editable controls show here exactly as on the sheet). -->
        <div class="stat-content" inert>
            <StatRenderer
                v-if="statDef"
                :stat="statDef"
                :model-value="previewValue"
                :readonly="false"
            />
            <span v-else class="text-danger small">Missing stat: {{ node.statID }}</span>
        </div>
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .editor-node {
        border: 2px solid transparent;
        border-radius: 6px;
        transition: border-color 0.15s, background-color 0.15s;

        // Allow nodes to shrink inside flex rows and grid tracks instead of forcing overflow.
        min-width: 0;
    }

    .grid-body {
        :deep(.form-control),
        :deep(.form-select) {
            min-width: 0;
        }
    }

    .editor-row,
    .editor-column,
    .editor-grid {
        padding: 8px;
        border: 2px dashed rgba(0, 0, 0, 0.15);

        &:hover {
            border-color: rgba(108, 117, 125, 0.4);
        }

        &.selected {
            border-color: #fd7e14;
            border-style: solid;
        }
    }

    .editor-column {
        min-width: 0;
    }

    .editor-group {
        &.selected {
            border-color: #198754;
        }
    }

    .editor-stat {
        position: relative;
        padding: 4px 4px 4px 20px;
        cursor: pointer;

        &:hover {
            border-color: rgba(13, 110, 253, 0.3);
            background-color: rgba(13, 110, 253, 0.03);
        }

        &.selected {
            border-color: #0d6efd;
            background-color: rgba(13, 110, 253, 0.06);
        }

        .stat-content {
            pointer-events: none;

            :deep(.form-label),
            :deep(label) {
                white-space: nowrap;
            }
        }

        .stat-handle {
            position: absolute;
            left: 2px;
            top: 50%;
            transform: translateY(-50%);
            opacity: 0;
        }

        &:hover .stat-handle {
            opacity: 1;
        }
    }

    .node-header {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        cursor: pointer;
        user-select: none;
        margin-bottom: 0.25rem;
    }

    .node-drag-handle {
        cursor: grab;
        color: #6c757d;
    }

    .empty-state {
        padding: 0.25rem 0;
    }

    :deep(.sortable-drag) {
        opacity: 0.5;
    }

    // The placeholder marking where the dragged item will land (SortableJS's default ghost class).
    :deep(.sortable-ghost) {
        opacity: 0.4;
        outline: 2px dashed var(--bs-primary, #0d6efd);
        outline-offset: -2px;
        background: rgba(13, 110, 253, 0.08);
        border-radius: 6px;
    }

    // Columns take their natural height instead of stretching to the tallest sibling, so a short section's drop
    // zone isn't a thin strip with dead space below it.
    .row-body {
        align-items: flex-start;
    }

    // Keep short/empty containers droppable.
    .column-body,
    .group-body,
    .grid-body {
        min-height: 2rem;
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed } from 'vue';
    import { VueDraggable } from 'vue-draggable-plus';

    // Interfaces
    import { type LayoutNode, type StatDefinition, type StatGroup, zeroValue } from '../../models.ts';

    // Context
    import { useEditorContext } from '../editorContext.ts';

    // Helpers
    import { STAT_TYPE_OPTIONS, moveValidator } from '../editorHelpers.ts';

    // Components
    import StatRenderer from './statRenderer.vue';
    import StatCardGroup from './statCardGroup.vue';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        node : LayoutNode;
    }

    const props = defineProps<Props>();
    const ctx = useEditorContext();

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const isSelected = computed<boolean>(() => ctx.selectedNodeID.value === props.node.nodeID);

    const statDef = computed<StatDefinition | null>(() =>
    {
        return props.node.type === 'stat' ? ctx.findStat(props.node.statID) : null;
    });

    const groupNode = computed<StatGroup | null>(() =>
    {
        return props.node.type === 'group' ? props.node : null;
    });

    // Default value map for the stat-card preview: the same default-resolution the sheet uses, keyed by child stat id.
    const previewValues = computed<Record<string, unknown>>(() =>
    {
        const group = groupNode.value;
        if(!group) { return {}; }

        const out : Record<string, unknown> = {};
        for(const child of group.children)
        {
            if(child.type === 'stat')
            {
                const def = ctx.findStat(child.statID);
                if(def)
                {
                    const cfg = def.config as Record<string, unknown>;
                    out[child.statID] = (cfg && 'default' in cfg && cfg.default !== undefined)
                        ? cfg.default
                        : zeroValue(def.type);
                }
            }
        }
        return out;
    });

    const previewValue = computed<unknown>(() =>
    {
        const def = statDef.value;
        if(!def) { return null; }

        const cfg = def.config as Record<string, unknown>;
        if(cfg && 'default' in cfg && cfg.default !== undefined)
        {
            return cfg.default;
        }
        return zeroValue(def.type);
    });

    const statTypeOptions = STAT_TYPE_OPTIONS;

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function onChildrenUpdate(children : LayoutNode[]) : void
    {
        ctx.setChildren(props.node.nodeID, children);
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
