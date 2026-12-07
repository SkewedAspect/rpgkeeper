<!----------------------------------------------------------------------------------------------------------------------
  -- Boolean Toggle Widget - Switch-style toggle for a boolean stat
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <BFormCheckbox
        :model-value="(modelValue as boolean) ?? false"
        :disabled="readonly"
        switch
        @update:model-value="$emit('update:modelValue', $event)"
    >
        {{ stat.name }}
    </BFormCheckbox>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    // Models
    import type { StatDefinition } from '../../../models.ts';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        stat : StatDefinition;
        modelValue : unknown;
        readonly : boolean;
    }

    defineProps<Props>();
    defineEmits<{
        'update:modelValue' : [ value : unknown ]
    }>();
</script>

<!--------------------------------------------------------------------------------------------------------------------->
