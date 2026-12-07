<!----------------------------------------------------------------------------------------------------------------------
  -- Layout Renderer - Recursively walks the layout tree to render the character sheet
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <!-- Row: horizontal flex container -->
    <div v-if="node.type === 'row'" class="layout-row d-flex gap-2">
        <LayoutRenderer
            v-for="(child, index) in node.children"
            :key="index"
            :node="child"
            :stats="stats"
            :values="values"
            :readonly="readonly"
            @update:value="onUpdateValue"
        />
    </div>

    <!-- Column: vertical flex container with proportional width -->
    <div
        v-else-if="node.type === 'column'"
        class="layout-column d-flex flex-column gap-2"
        :style="{ flex: node.width }"
    >
        <LayoutRenderer
            v-for="(child, index) in node.children"
            :key="index"
            :node="child"
            :stats="stats"
            :values="values"
            :readonly="readonly"
            @update:value="onUpdateValue"
        />
    </div>

    <!-- Grid: CSS grid with N equal columns -->
    <div
        v-else-if="node.type === 'grid'"
        class="layout-grid"
        :style="{ display: 'grid', gridTemplateColumns: `repeat(${ node.columns }, minmax(0, 1fr))`, gap: '0.5rem' }"
    >
        <LayoutRenderer
            v-for="(child, index) in node.children"
            :key="index"
            :node="child"
            :stats="stats"
            :values="values"
            :readonly="readonly"
            @update:value="onUpdateValue"
        />
    </div>

    <!-- Group (stat-card variant): the whole group collapses into one EotE-style stat card -->
    <StatCardGroup
        v-else-if="node.type === 'group' && node.display?.variant === 'stat-card'"
        :node="node"
        :stats="stats"
        :values="values"
        :readonly="readonly"
        @update:value="onUpdateValue"
    />

    <!-- Group (section variant): labeled section rendered as a card -->
    <RpgkCard v-else-if="node.type === 'group'" :title="node.label">
        <div class="d-flex flex-column gap-2">
            <LayoutRenderer
                v-for="(child, index) in node.children"
                :key="index"
                :node="child"
                :stats="stats"
                :values="values"
                :readonly="readonly"
                @update:value="onUpdateValue"
            />
        </div>
    </RpgkCard>

    <!-- Stat: leaf node, delegates to StatRenderer -->
    <StatRenderer
        v-else-if="node.type === 'stat' && statDef && statID"
        :stat="statDef"
        :model-value="values[statID]"
        :readonly="readonly"
        @update:model-value="onUpdateValue(statID, $event)"
    />
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .layout-row {
        min-width: 0;

        // Columns take their natural height instead of stretching to the tallest sibling (flexbox's default), so a
        // short column doesn't inherit a tall neighbor's height as dead space.
        align-items: flex-start;
    }

    .layout-column {
        min-width: 0;
    }

    .layout-grid {
        :deep(.form-control),
        :deep(.form-select) {
            min-width: 0;
        }
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed } from 'vue';

    // Interfaces
    import type { LayoutNode, StatDefinition } from '../../models.ts';

    // Components
    import RpgkCard from '@client/components/ui/rpgkCard.vue';
    import StatRenderer from './statRenderer.vue';
    import StatCardGroup from './statCardGroup.vue';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        node : LayoutNode;
        stats : StatDefinition[];
        values : Record<string, unknown>;
        readonly : boolean;
    }

    const props = defineProps<Props>();
    const emit = defineEmits<{
        'update:value' : [ statID : string, value : unknown ]
    }>();

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const statsMap = computed<Map<string, StatDefinition>>(() =>
    {
        return new Map(props.stats.map((stat) => [ stat.id, stat ]));
    });

    const statID = computed<string | undefined>(() =>
    {
        return props.node.type === 'stat' ? props.node.statID : undefined;
    });

    const statDef = computed<StatDefinition | undefined>(() =>
    {
        return statID.value ? statsMap.value.get(statID.value) : undefined;
    });

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function onUpdateValue(id : string, value : unknown) : void
    {
        emit('update:value', id, value);
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
