<!----------------------------------------------------------------------------------------------------------------------
  -- Unplaced Stats - Panel for stat definitions not referenced anywhere in the layout
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div class="unplaced-stats card border-warning">
        <div class="card-header fw-bold d-flex align-items-center gap-2">
            <Fa icon="triangle-exclamation" class="text-warning" />
            Unplaced Stats
        </div>
        <div class="card-body">
            <p class="text-muted small">
                These stats are defined but not placed in the layout. Add them somewhere or delete them.
            </p>
            <div
                v-for="stat in ctx.orphanStats()"
                :key="stat.id"
                class="d-flex align-items-center gap-2 py-1"
            >
                <BBadge :variant="typeBadgeVariant(stat.type)" class="text-uppercase" style="min-width: 60px;">
                    {{ stat.type }}
                </BBadge>
                <span class="fw-bold flex-grow-1">{{ stat.name || '(unnamed)' }}</span>
                <code class="text-muted small">{{ stat.id }}</code>
                <template v-if="!ctx.readonly.value">
                    <BButton
                        variant="outline-primary"
                        size="sm"
                        title="Add to layout"
                        @click="addToLayout(stat.id)"
                    >
                        <Fa icon="plus" />
                    </BButton>
                    <BButton
                        variant="outline-danger"
                        size="sm"
                        title="Delete stat"
                        @click="ctx.removeStat(stat.id)"
                    >
                        <Fa icon="trash" />
                    </BButton>
                </template>
            </div>
        </div>
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .unplaced-stats {
        :deep(code) {
            white-space: nowrap;
        }
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    // Interfaces
    import type { LayoutNode, StatGroup } from '../../models.ts';

    // Helpers
    import { typeBadgeVariant } from '../editorHelpers.ts';

    // Layout helpers
    import { isContainer } from '../../layout.ts';

    // Context
    import { useEditorContext } from '../editorContext.ts';

    //------------------------------------------------------------------------------------------------------------------
    // Setup
    //------------------------------------------------------------------------------------------------------------------

    const ctx = useEditorContext();

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function findFirstGroup(nodes : LayoutNode[]) : StatGroup | null
    {
        for(const node of nodes)
        {
            if(node.type === 'group') { return node; }
            if(isContainer(node))
            {
                const found = findFirstGroup(node.children);
                if(found) { return found; }
            }
        }
        return null;
    }

    // Fallback chain: selected group → first group in tree → a freshly created top-level group.
    function resolveTargetGroup() : string
    {
        const selID = ctx.selectedNodeID.value;
        if(selID)
        {
            const sel = ctx.findNode(selID);
            if(sel && sel.type === 'group') { return selID; }
        }

        const firstGroup = findFirstGroup(ctx.layout.value);
        if(firstGroup) { return firstGroup.nodeID; }

        return ctx.addGroup(null);
    }

    function addToLayout(statID : string) : void
    {
        ctx.addStatRef(resolveTargetGroup(), statID);
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
