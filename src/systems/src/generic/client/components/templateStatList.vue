<!----------------------------------------------------------------------------------------------------------------------
  -- Template Stat List - Editable list of stat definitions with inline config
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div class="template-stat-list">
        <div v-for="(stat, index) in modelValue" :key="stat.id" class="stat-item card mb-2">
            <!-- Collapsed header row -->
            <div
                class="card-header d-flex align-items-center gap-2 py-2"
                role="button"
                @click="toggle(index)"
            >
                <BBadge :variant="typeBadgeVariant(stat.type)" class="text-uppercase" style="min-width: 60px;">
                    {{ stat.type }}
                </BBadge>
                <span class="fw-bold flex-grow-1">{{ stat.name || '(unnamed)' }}</span>
                <div v-if="!readonly" class="d-flex gap-1" @click.stop>
                    <BButton
                        variant="outline-secondary"
                        size="sm"
                        :disabled="index === 0"
                        title="Move up"
                        @click="move(index, -1)"
                    >
                        <Fa icon="arrow-up" />
                    </BButton>
                    <BButton
                        variant="outline-secondary"
                        size="sm"
                        :disabled="index === modelValue.length - 1"
                        title="Move down"
                        @click="move(index, 1)"
                    >
                        <Fa icon="arrow-down" />
                    </BButton>
                    <BButton
                        variant="outline-danger"
                        size="sm"
                        title="Remove stat"
                        @click="remove(index)"
                    >
                        <Fa icon="trash" />
                    </BButton>
                </div>
                <Fa :icon="expandedIndex === index ? 'chevron-up' : 'chevron-down'" class="text-muted" />
            </div>

            <!-- Expanded config -->
            <div v-if="expandedIndex === index" class="card-body">
                <div class="row g-3">
                    <div class="col-md-6">
                        <BFormGroup label="Name" label-for="stat-name">
                            <BFormInput
                                id="stat-name"
                                :model-value="stat.name"
                                :disabled="readonly"
                                @update:model-value="updateStat(index, 'name', $event)"
                            />
                        </BFormGroup>
                    </div>
                    <div class="col-md-3">
                        <BFormGroup label="Type" label-for="stat-type">
                            <BFormSelect
                                id="stat-type"
                                :model-value="stat.type"
                                :disabled="readonly"
                                :options="typeOptions"
                                @update:model-value="onTypeChange(index, $event as StatPrimitiveType)"
                            />
                        </BFormGroup>
                    </div>
                    <div class="col-md-3">
                        <BFormGroup label="ID">
                            <code class="text-muted">{{ stat.id }}</code>
                        </BFormGroup>
                    </div>
                </div>

                <!-- Type-specific config -->
                <div class="mt-3">
                    <label class="form-label fw-bold">Configuration</label>
                    <StatConfigEditor
                        :type="stat.type"
                        :model-value="stat.config"
                        :readonly="readonly"
                        @update:model-value="updateStat(index, 'config', $event)"
                    />
                </div>
            </div>
        </div>

        <!-- Add stat button -->
        <BButton v-if="!readonly" variant="outline-primary" size="sm" class="mt-2" @click="addStat">
            <Fa icon="plus" />
            Add Stat
        </BButton>
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .stat-item {
        .card-header {
            cursor: pointer;

            &:hover {
                background-color: rgba(0, 0, 0, 0.03);
            }
        }
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed, ref } from 'vue';

    // Interfaces
    import type { StatDefinition, StatPrimitiveType } from '../../models.ts';

    // Helpers
    import { FLAT_STAT_TYPE_OPTIONS, STAT_TYPE_OPTIONS, defaultConfigForType, typeBadgeVariant, uniqueStatID }
        from '../editorHelpers.ts';

    // Components
    import StatConfigEditor from './statConfigEditor.vue';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        modelValue : StatDefinition[];
        flatOnly ?: boolean;
        readonly ?: boolean;
    }

    const props = withDefaults(defineProps<Props>(), { flatOnly: false, readonly: false });
    const emit = defineEmits<{ 'update:modelValue' : [ value : StatDefinition[] ] }>();

    //------------------------------------------------------------------------------------------------------------------
    // Local State
    //------------------------------------------------------------------------------------------------------------------

    const expandedIndex = ref<number | null>(null);

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const typeOptions = computed(() =>
    {
        return props.flatOnly ? FLAT_STAT_TYPE_OPTIONS : STAT_TYPE_OPTIONS;
    });

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function toggle(index : number) : void
    {
        expandedIndex.value = expandedIndex.value === index ? null : index;
    }

    function updateStat(index : number, field : string, value : unknown) : void
    {
        // The id is generated once at creation and never regenerated — name edits touch only the name.
        const updated = [ ...props.modelValue ];
        updated[index] = { ...updated[index], [field]: value };
        emit('update:modelValue', updated);
    }

    function onTypeChange(index : number, newType : StatPrimitiveType) : void
    {
        const updated = [ ...props.modelValue ];
        updated[index] = {
            ...updated[index],
            type: newType,
            config: defaultConfigForType(newType),
        };
        emit('update:modelValue', updated);
    }

    function move(index : number, direction : -1 | 1) : void
    {
        const target = index + direction;
        if(target < 0 || target >= props.modelValue.length) { return; }

        const updated = [ ...props.modelValue ];
        const temp = updated[index];
        updated[index] = updated[target];
        updated[target] = temp;

        // Track expansion
        if(expandedIndex.value === index) { expandedIndex.value = target; }
        else if(expandedIndex.value === target) { expandedIndex.value = index; }

        emit('update:modelValue', updated);
    }

    function remove(index : number) : void
    {
        const updated = [ ...props.modelValue ];
        updated.splice(index, 1);

        if(expandedIndex.value === index) { expandedIndex.value = null; }
        else if(expandedIndex.value !== null && expandedIndex.value > index) { expandedIndex.value--; }

        emit('update:modelValue', updated);
    }

    function addStat() : void
    {
        const id = uniqueStatID('new-stat', new Set(props.modelValue.map((stat) => stat.id)));
        const newStat : StatDefinition = {
            id,
            name: 'New Stat',
            type: 'number',
            config: {},
            display: { widget: 'default' },
        };

        emit('update:modelValue', [ ...props.modelValue, newStat ]);
        expandedIndex.value = props.modelValue.length;
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
