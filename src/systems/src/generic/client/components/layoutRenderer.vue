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
        :style="{ display: 'grid', gridTemplateColumns: `repeat(${ node.columns }, 1fr)`, gap: '0.5rem' }"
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

    <!-- Group: labeled section rendered as a card -->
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
        v-else-if="node.type === 'stat' && statDef && statId"
        :stat="statDef"
        :model-value="values[statId]"
        :readonly="readonly"
        @update:model-value="onUpdateValue(statId, $event)"
    />
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .layout-row {
        min-width: 0;
    }

    .layout-column {
        min-width: 0;
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed } from 'vue';

    // Interfaces
    import type { LayoutNode, StatDefinition, StatRef } from '../../models.ts';

    // Components
    import RpgkCard from '@client/components/ui/rpgkCard.vue';
    import StatRenderer from './statRenderer.vue';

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

    // eslint-disable-next-line @typescript-eslint/prefer-function-type
    interface Events { (e : 'update:value', statId : string, value : unknown) : void }

    const props = defineProps<Props>();
    const emit = defineEmits<Events>();

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const statsMap = computed<Map<string, StatDefinition>>(() =>
    {
        return new Map(props.stats.map((stat) => [ stat.id, stat ]));
    });

    const statId = computed<string | undefined>(() =>
    {
        return props.node.type === 'stat' ? (props.node as StatRef).id : undefined;
    });

    const statDef = computed<StatDefinition | undefined>(() =>
    {
        return statId.value ? statsMap.value.get(statId.value) : undefined;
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
