<!----------------------------------------------------------------------------------------------------------------------
  -- Stat Renderer - Dispatches on stat type to render appropriate input/display
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div class="stat-renderer">
        <!-- Number -->
        <BFormGroup v-if="stat.type === 'number'" :label="stat.name" :label-for="`stat-${ stat.id }`">
            <BFormInput
                :id="`stat-${ stat.id }`"
                type="number"
                :model-value="(modelValue as number) ?? 0"
                :min="numberConfig.min"
                :max="numberConfig.max"
                :disabled="readonly"
                @update:model-value="onUpdate(Number($event))"
            />
        </BFormGroup>

        <!-- String (buffered locally, saves on blur) -->
        <BFormGroup v-else-if="stat.type === 'string'" :label="stat.name" :label-for="`stat-${ stat.id }`">
            <BFormTextarea
                v-if="isLongString"
                :id="`stat-${ stat.id }`"
                v-model="localString"
                :disabled="readonly"
                rows="3"
                @blur="onUpdate(localString)"
            />
            <BFormInput
                v-else
                :id="`stat-${ stat.id }`"
                v-model="localString"
                :disabled="readonly"
                @blur="onUpdate(localString)"
            />
        </BFormGroup>

        <!-- Boolean -->
        <BFormCheckbox
            v-else-if="stat.type === 'boolean'"
            :model-value="(modelValue as boolean) ?? false"
            :disabled="readonly"
            @update:model-value="onUpdate($event)"
        >
            {{ stat.name }}
        </BFormCheckbox>

        <!-- Pool -->
        <BFormGroup v-else-if="stat.type === 'pool'" :label="stat.name">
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

        <!-- Choice -->
        <BFormGroup v-else-if="stat.type === 'choice'" :label="stat.name" :label-for="`stat-${ stat.id }`">
            <BFormSelect
                :id="`stat-${ stat.id }`"
                :model-value="(modelValue as string) ?? ''"
                :options="choiceOptions"
                :disabled="readonly"
                @update:model-value="onUpdate($event)"
            />
        </BFormGroup>

        <!-- Block -->
        <div v-else-if="stat.type === 'block'" class="stat-block mb-2">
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

        <!-- List -->
        <div v-else-if="stat.type === 'list'" class="stat-list mb-2">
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

        <!-- Blank (spacer) -->
        <div v-else-if="stat.type === 'blank'" class="stat-blank" />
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
    import { computed, ref, watch } from 'vue';

    // Interfaces
    import {
        type BlockValue,
        type ChoiceConfig,
        type ListConfig,
        type NumberConfig,
        type PoolConfig,
        type PoolValue,
        type StatDefinition,
        zeroValue,
    } from '../../models.ts';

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

    const numberConfig = computed<NumberConfig>(() => (props.stat.config as NumberConfig) ?? {});
    const poolConfig = computed<PoolConfig>(() => (props.stat.config as PoolConfig) ?? {});

    const choiceOptions = computed(() =>
    {
        const config = props.stat.config as ChoiceConfig;
        return (config.options ?? []).map((opt) => ({ value: opt, text: opt }));
    });

    const poolValue = computed<PoolValue>(() =>
    {
        const val = props.modelValue as PoolValue | undefined;
        return val ?? { current: 0, max: 0 };
    });

    const blockValue = computed<BlockValue>(() =>
    {
        const val = props.modelValue as BlockValue | undefined;
        return val ?? { title: '', content: '' };
    });

    const listValue = computed<unknown[]>(() =>
    {
        return (props.modelValue as unknown[]) ?? [];
    });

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
        if(props.stat.type === 'string')
        {
            const str = (newVal as string) ?? '';
            localString.value = str;
            isLongString.value = str.length > 80 || str.includes('\n');
        }
    }, { immediate: true });

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function onUpdate(value : unknown) : void
    {
        emit('update:modelValue', value);
    }

    function onPoolUpdate(field : 'current' | 'max', value : number) : void
    {
        emit('update:modelValue', { ...poolValue.value, [field]: value });
    }

    function onBlockUpdate(field : string, value : unknown) : void
    {
        emit('update:modelValue', { ...blockValue.value, [field]: value });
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

    function listItemDef(index : number) : StatDefinition
    {
        const config = props.stat.config as ListConfig;
        return {
            ...config.itemType,
            id: `${ props.stat.id }-${ index }`,
            name: '',
        };
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
