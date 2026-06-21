<!----------------------------------------------------------------------------------------------------------------------
  -- List Widget - Card with a row per list item, each rendered via StatRenderer, for a list stat
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div class="stat-list mb-2">
        <RpgkCard :title="stat.name">
            <template v-if="!readonly" #header-right>
                <BButton variant="primary" size="sm" @click="onListAdd">
                    <Fa icon="plus" />
                    Add
                </BButton>
            </template>

            <div v-for="(item, index) in listValue" :key="index" class="d-flex align-items-start gap-2 mb-1">
                <StatRenderer
                    :stat="listItemDef(index)"
                    :model-value="item"
                    :readonly="readonly"
                    class="flex-grow-1"
                    @update:model-value="onListItemUpdate(index, $event)"
                />
                <BButton v-if="!readonly" variant="outline-danger" size="sm" class="mt-1" @click="onListRemove(index)">
                    <Fa icon="times" />
                </BButton>
            </div>

            <div v-if="listValue.length === 0" class="text-muted fst-italic small">
                No items yet.
            </div>
        </RpgkCard>
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed } from 'vue';

    // Models
    import { type ListConfig, type StatDefinition, zeroValue } from '../../../models.ts';

    // Components
    import RpgkCard from '@client/components/ui/rpgkCard.vue';
    import StatRenderer from '../statRenderer.vue';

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

    const listValue = computed<unknown[]>(() => (props.modelValue as unknown[]) ?? []);

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function listItemDef(index : number) : StatDefinition
    {
        const config = props.stat.config as ListConfig;
        return {
            ...config.itemType,
            id: `${ props.stat.id }-${ index }`,
            name: '',
        };
    }

    function onListItemUpdate(index : number, value : unknown) : void
    {
        const newList = [ ...listValue.value ];
        newList[index] = value;
        emit('update:modelValue', newList);
    }

    function onListRemove(index : number) : void
    {
        const newList = [ ...listValue.value ];
        newList.splice(index, 1);
        emit('update:modelValue', newList);
    }

    function onListAdd() : void
    {
        const config = props.stat.config as ListConfig;
        emit('update:modelValue', [ ...listValue.value, zeroValue(config.itemType.type) ]);
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
