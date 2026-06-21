<!----------------------------------------------------------------------------------------------------------------------
  -- Block Widget - Card with title and content fields for a block stat
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div class="stat-block mb-2">
        <RpgkCard :title="stat.name">
            <BFormGroup label="Title" :label-for="`stat-${ stat.id }-title`">
                <BFormInput
                    :id="`stat-${ stat.id }-title`"
                    :model-value="blockValue.title"
                    :disabled="readonly"
                    @update:model-value="onBlockUpdate('title', $event)"
                />
            </BFormGroup>
            <BFormGroup label="Content" :label-for="`stat-${ stat.id }-content`">
                <BFormTextarea
                    :id="`stat-${ stat.id }-content`"
                    :model-value="blockValue.content"
                    :disabled="readonly"
                    rows="3"
                    @update:model-value="onBlockUpdate('content', $event)"
                />
            </BFormGroup>
        </RpgkCard>
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed } from 'vue';

    // Models
    import type { BlockValue, StatDefinition } from '../../../models.ts';

    // Components
    import RpgkCard from '@client/components/ui/rpgkCard.vue';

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

    const blockValue = computed<BlockValue>(() =>
    {
        const val = props.modelValue as BlockValue | undefined;
        return val ?? { title: '', content: '' };
    });

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function onBlockUpdate(field : string, value : unknown) : void
    {
        emit('update:modelValue', { ...blockValue.value, [field]: value });
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
