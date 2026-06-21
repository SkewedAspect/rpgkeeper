<!----------------------------------------------------------------------------------------------------------------------
  -- Layout Editor Canvas - Root walker for the WYSIWYG layout editor
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div class="layout-editor-canvas" @click.self="ctx.clearSelection()">
        <VueDraggable
            :model-value="ctx.layout.value"
            class="canvas-root d-flex flex-column gap-2"
            group="layout-nodes"
            handle=".node-drag-handle"
            :animation="150"
            :disabled="ctx.readonly.value"
            :move="moveValidator"
            @update:model-value="onRootUpdate"
            @click.self="ctx.clearSelection()"
        >
            <LayoutEditorNode
                v-for="node in ctx.layout.value"
                :key="node.nodeID"
                :node="node"
            />
        </VueDraggable>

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

    // The placeholder marking where the dragged item will land (SortableJS's default ghost class).
    :deep(.sortable-ghost) {
        opacity: 0.4;
        outline: 2px dashed var(--bs-primary, #0d6efd);
        outline-offset: -2px;
        background: rgba(13, 110, 253, 0.08);
        border-radius: 6px;
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { VueDraggable } from 'vue-draggable-plus';

    // Interfaces
    import type { LayoutNode } from '../../models.ts';

    // Context
    import { useEditorContext } from '../editorContext.ts';

    // Helpers
    import { moveValidator } from '../editorHelpers.ts';

    // Components
    import LayoutEditorNode from './layoutEditorNode.vue';
    import UnplacedStats from './unplacedStats.vue';

    //------------------------------------------------------------------------------------------------------------------
    // Setup
    //------------------------------------------------------------------------------------------------------------------

    const ctx = useEditorContext();

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function onRootUpdate(children : LayoutNode[]) : void
    {
        ctx.setChildren(null, children);
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
