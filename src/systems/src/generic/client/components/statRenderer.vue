<!----------------------------------------------------------------------------------------------------------------------
  -- Stat Renderer - Dispatches on stat type to render appropriate input/display
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div class="stat-renderer">
        <component
            :is="resolveWidget(stat.type, stat.display?.widget)"
            :stat="stat"
            :model-value="modelValue"
            :readonly="readonly"
            @update:model-value="$emit('update:modelValue', $event)"
        />
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .stat-renderer {
        min-width: 0;
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    // Models
    import type { StatDefinition } from '../../models.ts';

    // Widgets
    import { resolveWidget } from './widgets/index.ts';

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
