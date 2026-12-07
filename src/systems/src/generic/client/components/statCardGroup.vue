<!----------------------------------------------------------------------------------------------------------------------
  -- Stat Card Group - Renders a group as a single EotE-style stat card
  --
  -- The header is the group's explicit label, or each child stat's label joined by `joiner`. The value row is each
  -- child's current value joined by `joiner`. The card owns the face: children render as plain scalars, NOT via their
  -- own widgets. Clicking (when editable) opens one buffered Save/Cancel modal listing every child with its DEFAULT
  -- editor widget; Save commits each child through the normal update path.
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div class="stat-card-group">
        <CardFace
            :label="header"
            :label-position="labelPosition"
            :clickable="!readonly && childStats.length > 0"
            @edit="openEdit"
        >
            <span class="value-row">{{ valueRow }}</span>
        </CardFace>

        <BModal
            v-model="showEdit"
            :title="header"
            ok-title="Save"
            cancel-title="Cancel"
            @ok="onSave"
        >
            <div
                v-for="child in childStats"
                :key="child.id"
                class="mb-2"
            >
                <component
                    :is="editorWidgetFor(child)"
                    :stat="child"
                    :model-value="buffer[child.id]"
                    :readonly="false"
                    @update:model-value="buffer[child.id] = $event"
                />
            </div>
        </BModal>
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .stat-card-group {
        .value-row {
            white-space: nowrap;
        }
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { type Component, computed, ref } from 'vue';

    // Models
    import type { PoolValue, StatDefinition, StatGroup } from '../../models.ts';

    // Components
    import CardFace from './cardFace.vue';

    // Widgets
    import { resolveWidget } from './widgets/index.ts';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        node : StatGroup;
        stats : StatDefinition[];
        values : Record<string, unknown>;
        readonly : boolean;
    }

    const props = defineProps<Props>();
    const emit = defineEmits<{
        'update:value' : [ statID : string, value : unknown ]
    }>();

    //------------------------------------------------------------------------------------------------------------------
    // State
    //------------------------------------------------------------------------------------------------------------------

    const showEdit = ref(false);

    // Working copies of each child's value, keyed by stat id; committed on Save, discarded on Cancel.
    const buffer = ref<Record<string, unknown>>({});

    //------------------------------------------------------------------------------------------------------------------
    // Helpers
    //------------------------------------------------------------------------------------------------------------------

    // Renders a child value plainly for the card face. Scalars stringify directly; a non-scalar pool falls back to its
    // current/max pair rather than dumping an object.
    function scalarText(stat : StatDefinition, value : unknown) : string
    {
        if(stat.type === 'pool')
        {
            const pool = (value as PoolValue | undefined) ?? { current: 0, max: 0 };
            return `${ pool.current } / ${ pool.max }`;
        }
        if(stat.type === 'boolean') { return value ? 'Yes' : 'No'; }
        if(value === null || value === undefined) { return ''; }
        return String(value);
    }

    function editorWidgetFor(stat : StatDefinition) : Component
    {
        return resolveWidget(stat.type);
    }

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const statsMap = computed<Map<string, StatDefinition>>(() =>
    {
        return new Map(props.stats.map((stat) => [ stat.id, stat ]));
    });

    // Direct stat-ref children resolved to their definitions, in layout order. The stat-card variant is intended for
    // scalar children; non-stat children (nested containers) are ignored on the face.
    const childStats = computed<StatDefinition[]>(() =>
    {
        const out : StatDefinition[] = [];
        for(const child of props.node.children)
        {
            if(child.type === 'stat')
            {
                const def = statsMap.value.get(child.statID);
                if(def) { out.push(def); }
            }
        }
        return out;
    });

    const joiner = computed<string>(() => props.node.display?.joiner ?? '/');

    const labelPosition = computed<'top' | 'bottom'>(() =>
    {
        return props.node.display?.labelPosition === 'bottom' ? 'bottom' : 'top';
    });

    const header = computed<string>(() =>
    {
        if(props.node.label) { return props.node.label; }
        return childStats.value.map((stat) => stat.name).join(` ${ joiner.value } `);
    });

    const valueRow = computed<string>(() =>
    {
        return childStats.value
            .map((stat) => scalarText(stat, props.values[stat.id]))
            .join(` ${ joiner.value } `);
    });

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function openEdit() : void
    {
        if(props.readonly) { return; }

        const next : Record<string, unknown> = {};
        for(const stat of childStats.value)
        {
            const value = props.values[stat.id];
            next[stat.id] = stat.type === 'pool'
                ? { ...((value as PoolValue | undefined) ?? { current: 0, max: 0 }) }
                : value;
        }
        buffer.value = next;
        showEdit.value = true;
    }

    function onSave() : void
    {
        for(const stat of childStats.value)
        {
            emit('update:value', stat.id, buffer.value[stat.id]);
        }
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
