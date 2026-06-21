<!----------------------------------------------------------------------------------------------------------------------
  -- String Widget - Text input / textarea for a string stat
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <BFormGroup :label="stat.name" :label-for="`stat-${ stat.id }`">
        <BFormTextarea
            v-if="isLongString"
            :id="`stat-${ stat.id }`"
            v-model="localString"
            :disabled="readonly"
            rows="3"
            @blur="emit('update:modelValue', localString)"
        />
        <BFormInput
            v-else
            :id="`stat-${ stat.id }`"
            v-model="localString"
            :disabled="readonly"
            @blur="emit('update:modelValue', localString)"
        />
    </BFormGroup>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { ref, watch } from 'vue';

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
    const emit = defineEmits<{
        'update:modelValue' : [ value : unknown ]
    }>();

    //------------------------------------------------------------------------------------------------------------------
    // Local Buffer
    //------------------------------------------------------------------------------------------------------------------

    // Local buffer for string inputs. Syncs in from the committed (parent) value; emits back only on blur.
    // Two reasons this exists:
    //   1. Prevents server-response race: after a debounced save completes, the store replaces the character
    //      object with the server response, which would overwrite localString mid-type if we bound directly.
    //   2. Keeps isLongString stable during typing — the textarea/input decision is locked to the last
    //      committed value, so the control never swaps under the user's cursor and drops focus.
    const localString = ref('');
    const isLongString = ref(false);

    watch(() => props.modelValue, (newVal) =>
    {
        const str = (newVal as string) ?? '';
        localString.value = str;
        isLongString.value = str.length > 80 || str.includes('\n');
    }, { immediate: true });
</script>

<!--------------------------------------------------------------------------------------------------------------------->
