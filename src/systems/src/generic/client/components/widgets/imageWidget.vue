<!----------------------------------------------------------------------------------------------------------------------
  -- Image Widget - Character portrait rendered via the stock CharPortrait component (display-only)
  --
  -- Editing happens via the add/edit-character modal (portrait is base-bound to character.portrait).
  -- On-sheet URL editing is intentionally omitted; add a dedicated URL widget if that's ever needed.
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <CharPortrait :src="(modelValue as string) || undefined" :size="size" />
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed } from 'vue';

    // Client Components
    import CharPortrait from '@client/components/character/charPortrait.vue';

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

    const props = defineProps<Props>();

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    // Default to 'fluid' so the portrait fits whatever layout column it's placed in (the stock fixed sizes have a
    // min-width that overflows a narrow proportional column and eats the row gap).
    const size = computed<string>(() => (props.stat.display['size'] as string | undefined) ?? 'fluid');
</script>

<!--------------------------------------------------------------------------------------------------------------------->
