<!----------------------------------------------------------------------------------------------------------------------
  -- Card Widget - Framed stat card for a number or pool stat (EotE-style big value + label)
  --
  -- A presentation treatment, not a new type: the card owns its display entirely. The face shows the value (number, or
  -- `current / max` with the max dimmed for pools). Editing happens in a buffered Save/Cancel modal that reuses the
  -- type's DEFAULT input widget — never the card widget itself, which would recurse.
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div class="card-widget">
        <CardFace
            :label="stat.name"
            :label-position="labelPosition"
            :clickable="!readonly"
            @edit="openEdit"
        >
            <template v-if="stat.type === 'pool'">
                <span>{{ pool.current }}</span>
                <span class="text-muted"> / {{ pool.max }}</span>
            </template>
            <template v-else>
                {{ numberValue }}
            </template>
        </CardFace>

        <BModal
            v-model="showEdit"
            :title="stat.name"
            ok-title="Save"
            cancel-title="Cancel"
            @ok="onSave"
        >
            <component
                :is="editorWidget"
                :stat="stat"
                :model-value="buffer"
                :readonly="false"
                @update:model-value="buffer = $event"
            />
        </BModal>
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { type Component, computed, ref } from 'vue';

    // Models
    import type { PoolValue, StatDefinition } from '../../../models.ts';

    // Components
    import CardFace from '../cardFace.vue';

    // Widgets
    import { resolveWidget } from './index.ts';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        stat : StatDefinition;
        modelValue : unknown;
        readonly : boolean;
    }

    const props = defineProps<Props>();
    const emit = defineEmits<{
        'update:modelValue' : [ value : unknown ]
    }>();

    //------------------------------------------------------------------------------------------------------------------
    // State
    //------------------------------------------------------------------------------------------------------------------

    const showEdit = ref(false);

    // Local working copy edited in the modal; committed on Save, discarded on Cancel.
    const buffer = ref<unknown>(null);

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const labelPosition = computed<'top' | 'bottom'>(() =>
    {
        return props.stat.display.labelPosition === 'bottom' ? 'bottom' : 'top';
    });

    const pool = computed<PoolValue>(() =>
    {
        const val = props.modelValue as PoolValue | undefined;
        return val ?? { current: 0, max: 0 };
    });

    const numberValue = computed<number>(() => Number(props.modelValue ?? 0));

    // The type's DEFAULT input widget (no widget name), used inside the modal. Resolving the card widget here would
    // recurse infinitely.
    const editorWidget = computed<Component>(() => resolveWidget(props.stat.type));

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function openEdit() : void
    {
        if(props.readonly) { return; }

        // Buffer a copy so edits don't touch the live value until Save. Pools are objects, so clone the pair.
        buffer.value = props.stat.type === 'pool' ? { ...pool.value } : props.modelValue;
        showEdit.value = true;
    }

    function onSave() : void
    {
        emit('update:modelValue', buffer.value);
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
