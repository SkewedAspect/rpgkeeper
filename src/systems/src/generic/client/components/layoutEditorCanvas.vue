<!----------------------------------------------------------------------------------------------------------------------
  -- Layout Editor Canvas - Root walker for the WYSIWYG layout editor
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div class="layout-editor-canvas" @click.self="ctx.clearSelection()">
        <Draggable
            class="canvas-root d-flex flex-column gap-2"
            :model-value="ctx.layout.value"
            :item-key="(node : LayoutNode) => node.nodeID"
            group="layout-nodes"
            handle=".node-drag-handle"
            :disabled="ctx.readonly.value"
            :move="onMove"
            @update:model-value="ctx.setChildren(null, $event)"
            @click.self="ctx.clearSelection()"
        >
            <template #item="{ element }">
                <LayoutEditorNode :node="element" />
            </template>
        </Draggable>

        <!-- Empty state -->
        <div v-if="ctx.layout.value.length === 0" class="text-muted fst-italic text-center py-5">
            Empty layout. Add a Row or Section to get started.
        </div>

        <!-- Bottom toolbar -->
        <div v-if="!ctx.readonly.value" class="d-flex gap-2 mt-3">
            <BButton variant="outline-secondary" size="sm" @click="ctx.addRow(null)">
                <Fa icon="plus" />
                Row
            </BButton>
            <BButton variant="outline-secondary" size="sm" @click="ctx.addGroup(null)">
                <Fa icon="plus" />
                Section
            </BButton>
        </div>

        <!-- Unplaced stats -->
        <UnplacedStats v-if="ctx.orphanStats().length > 0" class="mt-3" />
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .layout-editor-canvas {
        min-height: 200px;
    }

    .canvas-root {
        min-height: 80px;
    }

    :deep(.sortable-drag) {
        opacity: 0.5;
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import Draggable from 'vuedraggable';

    // Interfaces
    import type { LayoutNode } from '../../models.ts';

    // Layout helpers
    import { canDrop } from '../../layout.ts';

    // Context
    import { useEditorContext } from '../editorContext.ts';

    // Components
    import LayoutEditorNode from './layoutEditorNode.vue';
    import UnplacedStats from './unplacedStats.vue';

    //------------------------------------------------------------------------------------------------------------------
    // Setup
    //------------------------------------------------------------------------------------------------------------------

    const ctx = useEditorContext();

    //------------------------------------------------------------------------------------------------------------------
    // Drag Validation
    //------------------------------------------------------------------------------------------------------------------

    interface MoveEvent { draggedContext : { element : LayoutNode } }

    function onMove(evt : MoveEvent) : boolean
    {
        return canDrop(evt.draggedContext.element.type, 'root');
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
