<!----------------------------------------------------------------------------------------------------------------------
  -- Number Widget - Numeric input for a number stat
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <BFormGroup :label="stat.name" :label-for="`stat-${ stat.id }`">
        <BFormInput
            :id="`stat-${ stat.id }`"
            type="number"
            :model-value="(modelValue as number) ?? 0"
            :min="numberConfig.min"
            :max="numberConfig.max"
            :disabled="readonly"
            @update:model-value="$emit('update:modelValue', Number($event))"
        />
    </BFormGroup>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed } from 'vue';

    // Models
    import type { NumberConfig, StatDefinition } from '../../../models.ts';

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
    defineEmits<{
        'update:modelValue' : [ value : unknown ]
    }>();

    //------------------------------------------------------------------------------------------------------------------
    // Computed Helpers
    //------------------------------------------------------------------------------------------------------------------

    const numberConfig = computed<NumberConfig>(() => (props.stat.config as NumberConfig) ?? {});
</script>

<!--------------------------------------------------------------------------------------------------------------------->
