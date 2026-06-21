<!----------------------------------------------------------------------------------------------------------------------
  -- Choice Widget - Select dropdown for a choice stat
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <BFormGroup :label="stat.name" :label-for="`stat-${ stat.id }`">
        <BFormSelect
            :id="`stat-${ stat.id }`"
            :model-value="(modelValue as string) ?? ''"
            :options="choiceOptions"
            :disabled="readonly"
            @update:model-value="$emit('update:modelValue', $event)"
        />
    </BFormGroup>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed } from 'vue';

    // Models
    import type { ChoiceConfig, StatDefinition } from '../../../models.ts';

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

    const choiceOptions = computed(() =>
    {
        const config = props.stat.config as ChoiceConfig;
        return (config.options ?? []).map((opt) => ({ value: opt, text: opt }));
    });
</script>

<!--------------------------------------------------------------------------------------------------------------------->
