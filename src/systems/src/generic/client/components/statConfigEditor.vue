<!----------------------------------------------------------------------------------------------------------------------
  -- Stat Config Editor - Type-specific configuration fields for stat definitions
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div class="stat-config-editor">
        <!-- Number -->
        <template v-if="type === 'number'">
            <div class="d-flex gap-3">
                <BFormGroup label="Min" label-for="cfg-min" class="flex-fill">
                    <BFormInput
                        id="cfg-min"
                        type="number"
                        :model-value="num.min"
                        :disabled="readonly"
                        @update:model-value="updateField('min', toNum($event))"
                    />
                </BFormGroup>
                <BFormGroup label="Max" label-for="cfg-max" class="flex-fill">
                    <BFormInput
                        id="cfg-max"
                        type="number"
                        :model-value="num.max"
                        :disabled="readonly"
                        @update:model-value="updateField('max', toNum($event))"
                    />
                </BFormGroup>
                <BFormGroup label="Default" label-for="cfg-default" class="flex-fill">
                    <BFormInput
                        id="cfg-default"
                        type="number"
                        :model-value="num.default"
                        :disabled="readonly"
                        @update:model-value="updateField('default', toNum($event))"
                    />
                </BFormGroup>
            </div>
        </template>

        <!-- String -->
        <template v-else-if="type === 'string'">
            <BFormGroup label="Default" label-for="cfg-str-default">
                <BFormInput
                    id="cfg-str-default"
                    :model-value="str.default ?? ''"
                    :disabled="readonly"
                    @update:model-value="updateField('default', $event)"
                />
            </BFormGroup>
        </template>

        <!-- Boolean -->
        <template v-else-if="type === 'boolean'">
            <BFormCheckbox
                :model-value="bool.default ?? false"
                :disabled="readonly"
                @update:model-value="updateField('default', $event)"
            >
                Default value
            </BFormCheckbox>
        </template>

        <!-- Pool -->
        <template v-else-if="type === 'pool'">
            <div class="d-flex gap-3">
                <BFormGroup label="Min" label-for="cfg-pool-min" class="flex-fill">
                    <BFormInput
                        id="cfg-pool-min"
                        type="number"
                        :model-value="pool.min"
                        :disabled="readonly"
                        @update:model-value="updateField('min', toNum($event))"
                    />
                </BFormGroup>
                <BFormGroup label="Default Current" label-for="cfg-pool-cur" class="flex-fill">
                    <BFormInput
                        id="cfg-pool-cur"
                        type="number"
                        :model-value="pool.default?.current"
                        :disabled="readonly"
                        @update:model-value="updatePoolDefault('current', toNum($event))"
                    />
                </BFormGroup>
                <BFormGroup label="Default Max" label-for="cfg-pool-max" class="flex-fill">
                    <BFormInput
                        id="cfg-pool-max"
                        type="number"
                        :model-value="pool.default?.max"
                        :disabled="readonly"
                        @update:model-value="updatePoolDefault('max', toNum($event))"
                    />
                </BFormGroup>
            </div>
            <BFormCheckbox
                :model-value="pool.overflow ?? false"
                :disabled="readonly"
                class="mt-2"
                @update:model-value="updateField('overflow', $event)"
            >
                Allow overflow (current can exceed max)
            </BFormCheckbox>
        </template>

        <!-- Choice -->
        <template v-else-if="type === 'choice'">
            <BFormGroup label="Options">
                <div class="d-flex flex-wrap gap-1 mb-2">
                    <BBadge
                        v-for="(opt, i) in choice.options"
                        :key="i"
                        variant="secondary"
                        class="d-flex align-items-center gap-1"
                    >
                        {{ opt }}
                        <BCloseButton
                            v-if="!readonly"
                            variant="white"
                            class="ms-1"
                            style="font-size: 0.65rem;"
                            @click="removeOption(i)"
                        />
                    </BBadge>
                </div>
                <div v-if="!readonly" class="d-flex gap-2">
                    <BFormInput
                        v-model="newOption"
                        placeholder="New option..."
                        size="sm"
                        @keydown.enter.prevent="addOption"
                    />
                    <BButton variant="outline-secondary" size="sm" @click="addOption">
                        <Fa icon="plus" />
                    </BButton>
                </div>
            </BFormGroup>
            <BFormGroup label="Default" label-for="cfg-choice-default" class="mt-2">
                <BFormSelect
                    id="cfg-choice-default"
                    :model-value="choice.default ?? ''"
                    :disabled="readonly"
                    :options="choiceDefaultOptions"
                    @update:model-value="updateField('default', $event)"
                />
            </BFormGroup>
        </template>

        <!-- Block -->
        <template v-else-if="type === 'block'">
            <label class="form-label fw-bold">Extra Properties</label>
            <TemplateStatList
                :model-value="block.extraProps ?? []"
                :flat-only="true"
                :readonly="readonly"
                @update:model-value="updateField('extraProps', $event)"
            />
        </template>

        <!-- List -->
        <template v-else-if="type === 'list'">
            <BFormGroup label="Item Type" label-for="cfg-list-type">
                <BFormSelect
                    id="cfg-list-type"
                    :model-value="listItemType"
                    :disabled="readonly"
                    :options="listTypeOptions"
                    @update:model-value="onListTypeChange($event as StatPrimitiveType)"
                />
            </BFormGroup>
            <div v-if="list.itemType" class="ms-3 mt-2">
                <StatConfigEditor
                    :type="list.itemType.type"
                    :model-value="list.itemType.config"
                    :readonly="readonly"
                    @update:model-value="updateListItemConfig($event)"
                />
            </div>
        </template>
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .stat-config-editor {
        min-width: 0;
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed, ref } from 'vue';

    // Interfaces
    import type {
        BlockConfig,
        BooleanConfig,
        ChoiceConfig,
        ListConfig,
        NumberConfig,
        PoolConfig,
        StatConfig,
        StatPrimitiveType,
        StringConfig,
    } from '../../models.ts';

    // Helpers
    import { defaultConfigForType } from '../editorHelpers.ts';

    // Components — StatConfigEditor and TemplateStatList mutually reference each other; block configs embed a stat
    // list that can itself carry per-stat configs. The bundler handles this cycle without any lazy wrappers.
    import TemplateStatList from './templateStatList.vue';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        type : StatPrimitiveType;
        modelValue : StatConfig;
        readonly ?: boolean;
    }

    const props = withDefaults(defineProps<Props>(), { readonly: false });
    const emit = defineEmits<{ 'update:modelValue' : [ value : StatConfig ] }>();

    //------------------------------------------------------------------------------------------------------------------
    // Local State
    //------------------------------------------------------------------------------------------------------------------

    const newOption = ref('');

    //------------------------------------------------------------------------------------------------------------------
    // Computed Helpers
    //------------------------------------------------------------------------------------------------------------------

    const num = computed<NumberConfig>(() => (props.modelValue as NumberConfig) ?? {});
    const str = computed<StringConfig>(() => (props.modelValue as StringConfig) ?? {});
    const bool = computed<BooleanConfig>(() => (props.modelValue as BooleanConfig) ?? {});
    const pool = computed<PoolConfig>(() => (props.modelValue as PoolConfig) ?? {});
    const choice = computed<ChoiceConfig>(() =>
    {
        const val = props.modelValue as ChoiceConfig;
        return val?.options ? val : { ...val, options: [] };
    });
    const block = computed<BlockConfig>(() => (props.modelValue as BlockConfig) ?? {});
    const list = computed<ListConfig>(() =>
    {
        const val = props.modelValue as ListConfig;
        const defaultItem = {
            id: 'item', name: 'Item', type: 'string' as const, config: {}, display: { widget: 'default' },
        };
        return val?.itemType ? val : { itemType: defaultItem };
    });

    const listItemType = computed<StatPrimitiveType>(() => list.value.itemType?.type ?? 'string');

    const choiceDefaultOptions = computed(() =>
    {
        return [
            { value: '', text: '(none)' },
            ...choice.value.options.map((opt) => ({ value: opt, text: opt })),
        ];
    });

    // List items can be any non-recursive type (exclude list to prevent infinite nesting)
    const listTypeOptions = [
        { value: 'number', text: 'Number' },
        { value: 'string', text: 'String' },
        { value: 'boolean', text: 'Boolean' },
        { value: 'pool', text: 'Pool' },
        { value: 'choice', text: 'Choice' },
    ];

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function toNum(val : unknown) : number | undefined
    {
        if(val === '' || val === null || val === undefined) { return undefined; }
        const parsed = Number(val);
        return Number.isNaN(parsed) ? undefined : parsed;
    }

    function updateField(field : string, value : unknown) : void
    {
        emit('update:modelValue', { ...props.modelValue, [field]: value });
    }

    function updatePoolDefault(field : 'current' | 'max', value : number | undefined) : void
    {
        const current = pool.value.default ?? { current: 0, max: 0 };
        emit('update:modelValue', {
            ...props.modelValue,
            default: { ...current, [field]: value ?? 0 },
        });
    }

    function addOption() : void
    {
        const trimmed = newOption.value.trim();
        if(!trimmed) { return; }

        const opts = [ ...choice.value.options, trimmed ];
        emit('update:modelValue', { ...props.modelValue, options: opts });
        newOption.value = '';
    }

    function removeOption(index : number) : void
    {
        const opts = [ ...choice.value.options ];
        opts.splice(index, 1);
        emit('update:modelValue', { ...props.modelValue, options: opts });
    }

    function onListTypeChange(newType : StatPrimitiveType) : void
    {
        emit('update:modelValue', {
            itemType: {
                id: 'item',
                name: 'Item',
                type: newType,
                config: defaultConfigForType(newType),
                display: { widget: 'default' },
            },
        });
    }

    function updateListItemConfig(config : StatConfig) : void
    {
        emit('update:modelValue', {
            itemType: { ...list.value.itemType, config },
        });
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
