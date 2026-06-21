<!----------------------------------------------------------------------------------------------------------------------
  -- Pool Widget - Current/max pair with a reset button for a pool stat
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <BFormGroup :label="stat.name">
        <div class="d-flex align-items-center gap-2">
            <BFormInput
                type="number"
                :model-value="poolValue.current"
                :min="poolConfig.min ?? 0"
                :max="poolConfig.overflow ? undefined : poolValue.max"
                :disabled="readonly"
                style="max-width: 80px;"
                @update:model-value="onPoolUpdate('current', Number($event))"
            />
            <span>/</span>
            <BFormInput
                type="number"
                :model-value="poolValue.max"
                :min="poolConfig.min ?? 0"
                :disabled="readonly"
                style="max-width: 80px;"
                @update:model-value="onPoolUpdate('max', Number($event))"
            />
            <BButton
                v-if="!readonly"
                variant="outline-secondary"
                size="sm"
                title="Reset to max"
                :disabled="poolValue.current === poolValue.max"
                @click="onPoolUpdate('current', poolValue.max)"
            >
                <Fa icon="rotate-left" />
            </BButton>
        </div>
    </BFormGroup>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed } from 'vue';

    // Models
    import type { PoolConfig, PoolValue, StatDefinition } from '../../../models.ts';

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
    // Computed Helpers
    //------------------------------------------------------------------------------------------------------------------

    const poolConfig = computed<PoolConfig>(() => (props.stat.config as PoolConfig) ?? {});

    const poolValue = computed<PoolValue>(() =>
    {
        const val = props.modelValue as PoolValue | undefined;
        return val ?? { current: 0, max: 0 };
    });

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function onPoolUpdate(field : 'current' | 'max', value : number) : void
    {
        emit('update:modelValue', { ...poolValue.value, [field]: value });
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
