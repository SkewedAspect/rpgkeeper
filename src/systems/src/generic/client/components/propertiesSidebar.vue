<!----------------------------------------------------------------------------------------------------------------------
  -- Properties Sidebar - Context-sensitive property inspector for the WYSIWYG schema editor
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div class="properties-sidebar card">
        <div class="card-header fw-bold">
            {{ panelTitle }}
        </div>
        <div class="card-body">
            <!-- Row selected -->
            <template v-if="selectedRow">
                <p class="text-muted small">
                    A horizontal row of columns.
                </p>
                <BButton
                    v-if="!ctx.readonly.value"
                    variant="outline-danger"
                    size="sm"
                    @click="ctx.removeNode(selectedRow.nodeID)"
                >
                    <Fa icon="trash" />
                    Remove Row
                </BButton>
            </template>

            <!-- Column selected -->
            <template v-else-if="selectedColumn">
                <BFormGroup label="Width (flex)" label-for="col-width">
                    <BFormInput
                        id="col-width"
                        type="number"
                        :model-value="selectedColumn.width"
                        :disabled="ctx.readonly.value"
                        :min="1"
                        @update:model-value="ctx.setColumnWidth(selectedColumn.nodeID, Number($event))"
                    />
                </BFormGroup>
                <BButton
                    v-if="!ctx.readonly.value"
                    variant="outline-danger"
                    size="sm"
                    class="mt-3"
                    @click="ctx.removeNode(selectedColumn.nodeID)"
                >
                    <Fa icon="trash" />
                    Remove Column
                </BButton>
            </template>

            <!-- Grid selected -->
            <template v-else-if="selectedGrid">
                <BFormGroup label="Grid columns" label-for="grid-cols">
                    <BFormInput
                        id="grid-cols"
                        type="number"
                        :model-value="selectedGrid.columns"
                        :disabled="ctx.readonly.value"
                        :min="1"
                        :max="12"
                        @update:model-value="ctx.setGridColumns(selectedGrid.nodeID, Number($event))"
                    />
                </BFormGroup>
                <BButton
                    v-if="!ctx.readonly.value"
                    variant="outline-secondary"
                    size="sm"
                    class="mt-3 me-2"
                    @click="ctx.unwrapGrid(selectedGrid.nodeID)"
                >
                    <Fa icon="object-ungroup" />
                    Unwrap Grid
                </BButton>
                <BButton
                    v-if="!ctx.readonly.value"
                    variant="outline-danger"
                    size="sm"
                    class="mt-3"
                    @click="ctx.removeNode(selectedGrid.nodeID)"
                >
                    <Fa icon="trash" />
                    Remove Grid
                </BButton>
            </template>

            <!-- Group selected -->
            <template v-else-if="selectedGroup">
                <BFormGroup label="Label" label-for="grp-label">
                    <BFormInput
                        id="grp-label"
                        :model-value="selectedGroup.label"
                        :disabled="ctx.readonly.value"
                        @update:model-value="ctx.setGroupLabel(selectedGroup.nodeID, String($event))"
                    />
                </BFormGroup>

                <BFormGroup label="Variant" label-for="grp-variant" class="mt-2">
                    <BFormSelect
                        id="grp-variant"
                        :model-value="groupVariant"
                        :disabled="ctx.readonly.value"
                        :options="groupVariantOptions"
                        @update:model-value="onGroupDisplayChange(selectedGroup, 'variant', String($event))"
                    />
                </BFormGroup>

                <template v-if="groupVariant === 'stat-card'">
                    <BFormGroup label="Joiner" label-for="grp-joiner" class="mt-2">
                        <BFormInput
                            id="grp-joiner"
                            :model-value="groupJoiner"
                            :disabled="ctx.readonly.value"
                            placeholder="/"
                            @update:model-value="onGroupDisplayChange(selectedGroup, 'joiner', String($event))"
                        />
                    </BFormGroup>
                    <BFormGroup label="Label position" label-for="grp-label-position" class="mt-2">
                        <BFormSelect
                            id="grp-label-position"
                            :model-value="groupLabelPosition"
                            :disabled="ctx.readonly.value"
                            :options="labelPositionOptions"
                            @update:model-value="onGroupDisplayChange(selectedGroup, 'labelPosition', String($event))"
                        />
                    </BFormGroup>
                </template>

                <BFormCheckbox
                    v-if="groupVariant !== 'stat-card'"
                    :model-value="gridEnabled"
                    :disabled="ctx.readonly.value"
                    switch
                    class="mt-3"
                    @update:model-value="onToggleGrid($event as boolean)"
                >
                    Grid layout
                </BFormCheckbox>
                <BFormGroup
                    v-if="innerGrid"
                    label="Grid columns"
                    label-for="grp-grid-cols"
                    class="mt-2"
                >
                    <BFormInput
                        id="grp-grid-cols"
                        type="number"
                        :model-value="innerGrid.columns"
                        :disabled="ctx.readonly.value"
                        :min="1"
                        :max="12"
                        @update:model-value="ctx.setGridColumns(innerGrid.nodeID, Number($event))"
                    />
                </BFormGroup>
                <BButton
                    v-if="!ctx.readonly.value"
                    variant="outline-danger"
                    size="sm"
                    class="mt-3"
                    @click="ctx.removeNode(selectedGroup.nodeID)"
                >
                    <Fa icon="trash" />
                    Remove Section
                </BButton>
            </template>

            <!-- Stat selected -->
            <template v-else-if="selectedStatNode">
                <div v-if="selectedStat">
                    <BFormGroup label="Name" label-for="stat-name">
                        <BFormInput
                            id="stat-name"
                            :model-value="selectedStat.name"
                            :disabled="ctx.readonly.value"
                            @update:model-value="ctx.updateStatDef(selectedStat.id, 'name', $event)"
                        />
                    </BFormGroup>

                    <BFormGroup label="ID" class="mt-2">
                        <code class="text-muted">{{ selectedStat.id }}</code>
                    </BFormGroup>

                    <BFormGroup label="Type" label-for="stat-type" class="mt-2">
                        <BFormSelect
                            id="stat-type"
                            :model-value="selectedStat.type"
                            :disabled="ctx.readonly.value"
                            :options="typeOptions"
                            @update:model-value="ctx.changeStatType(selectedStat.id, $event as StatPrimitiveType)"
                        />
                    </BFormGroup>

                    <BFormGroup label="Widget" label-for="stat-widget" class="mt-2">
                        <BFormSelect
                            id="stat-widget"
                            :model-value="selectedStat.display?.widget"
                            :disabled="ctx.readonly.value"
                            :options="widgetOptions(selectedStat.type)"
                            @update:model-value="onWidgetChange(selectedStat, String($event))"
                        />
                    </BFormGroup>

                    <template v-if="selectedStat.display?.widget === 'dots'">
                        <BFormGroup label="Filled icon" label-for="stat-full-icon" class="mt-2">
                            <BFormInput
                                id="stat-full-icon"
                                :model-value="(selectedStat.display?.fullIcon as string | undefined)"
                                :disabled="ctx.readonly.value"
                                placeholder="fas circle"
                                @update:model-value="onDisplayChange(selectedStat, 'fullIcon', String($event))"
                            />
                        </BFormGroup>
                        <BFormGroup label="Empty icon" label-for="stat-empty-icon" class="mt-2">
                            <BFormInput
                                id="stat-empty-icon"
                                :model-value="(selectedStat.display?.emptyIcon as string | undefined)"
                                :disabled="ctx.readonly.value"
                                placeholder="far circle"
                                @update:model-value="onDisplayChange(selectedStat, 'emptyIcon', String($event))"
                            />
                        </BFormGroup>
                        <BFormCheckbox
                            :model-value="selectedStat.display?.fixedWidth === true"
                            :disabled="ctx.readonly.value"
                            switch
                            class="mt-2"
                            @update:model-value="onDisplayChange(selectedStat, 'fixedWidth', $event as boolean)"
                        >
                            Fixed width
                        </BFormCheckbox>
                    </template>

                    <template v-if="selectedStat.display?.widget === 'card'">
                        <BFormGroup label="Label position" label-for="stat-label-position" class="mt-2">
                            <BFormSelect
                                id="stat-label-position"
                                :model-value="(selectedStat.display?.labelPosition as string | undefined) ?? 'top'"
                                :disabled="ctx.readonly.value"
                                :options="labelPositionOptions"
                                @update:model-value="onDisplayChange(selectedStat, 'labelPosition', String($event))"
                            />
                        </BFormGroup>
                    </template>

                    <BFormCheckbox
                        :model-value="selectedStat.base === true"
                        :disabled="ctx.readonly.value"
                        switch
                        class="mt-3"
                        @update:model-value="ctx.updateStatDef(selectedStat.id, 'base', $event as boolean)"
                    >
                        Base character field
                    </BFormCheckbox>
                    <p v-if="baseIDInvalid" class="text-warning small mt-1 mb-0">
                        id must be one of: {{ bindableFieldList }}
                    </p>

                    <!-- Type-specific config -->
                    <div class="mt-3">
                        <label class="form-label fw-bold">Configuration</label>
                        <StatConfigEditor
                            :type="selectedStat.type"
                            :model-value="selectedStat.config"
                            :readonly="ctx.readonly.value"
                            @update:model-value="ctx.updateStatDef(selectedStat.id, 'config', $event)"
                        />
                    </div>
                </div>
                <p v-else class="text-danger small">
                    Missing stat: <code>{{ selectedStatNode.statID }}</code>
                </p>

                <BButton
                    v-if="!ctx.readonly.value"
                    variant="outline-danger"
                    size="sm"
                    class="mt-3"
                    @click="ctx.removeNode(selectedStatNode.nodeID)"
                >
                    <Fa icon="trash" />
                    Remove Stat
                </BButton>
            </template>

            <!-- Nothing selected -->
            <p v-else class="text-muted small mb-0">
                Select an element in the layout to edit its properties.
            </p>
        </div>
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .properties-sidebar {
        height: 100%;

        :deep(.form-label),
        :deep(label) {
            white-space: nowrap;
        }
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed } from 'vue';

    // Interfaces
    import { BINDABLE_CHARACTER_FIELDS } from '@rpgk/core';
    import type {
        GroupDisplay,
        LayoutColumn,
        LayoutGrid,
        LayoutNode,
        LayoutRow,
        StatDefinition,
        StatGroup,
        StatPrimitiveType,
        StatRef,
    } from '../../models.ts';

    // Context
    import { useEditorContext } from '../editorContext.ts';

    // Helpers
    import { STAT_TYPE_OPTIONS } from '../editorHelpers.ts';

    // Components
    import StatConfigEditor from './statConfigEditor.vue';

    // Widgets
    import { widgetOptions } from './widgets/index.ts';

    //------------------------------------------------------------------------------------------------------------------
    // Setup
    //------------------------------------------------------------------------------------------------------------------

    const ctx = useEditorContext();

    //------------------------------------------------------------------------------------------------------------------
    // Computed — Selected Node Resolution
    //------------------------------------------------------------------------------------------------------------------

    const selectedNode = computed<LayoutNode | null>(() =>
    {
        return ctx.selectedNodeID.value ? ctx.findNode(ctx.selectedNodeID.value) : null;
    });

    const selectedRow = computed<LayoutRow | null>(() =>
    {
        return selectedNode.value?.type === 'row' ? selectedNode.value : null;
    });

    const selectedColumn = computed<LayoutColumn | null>(() =>
    {
        return selectedNode.value?.type === 'column' ? selectedNode.value : null;
    });

    const selectedGrid = computed<LayoutGrid | null>(() =>
    {
        return selectedNode.value?.type === 'grid' ? selectedNode.value : null;
    });

    const selectedGroup = computed<StatGroup | null>(() =>
    {
        return selectedNode.value?.type === 'group' ? selectedNode.value : null;
    });

    const selectedStatNode = computed<StatRef | null>(() =>
    {
        return selectedNode.value?.type === 'stat' ? selectedNode.value : null;
    });

    const selectedStat = computed<StatDefinition | null>(() =>
    {
        return selectedStatNode.value ? ctx.findStat(selectedStatNode.value.statID) : null;
    });

    const innerGrid = computed<LayoutGrid | null>(() =>
    {
        const group = selectedGroup.value;
        if(group && group.children.length === 1 && group.children[0].type === 'grid')
        {
            return group.children[0];
        }
        return null;
    });

    const gridEnabled = computed<boolean>(() =>
    {
        return !!selectedGroup.value && ctx.isGridContainer(selectedGroup.value.nodeID);
    });

    const panelTitle = computed<string>(() =>
    {
        switch (selectedNode.value?.type)
        {
            case 'row': return 'Row Properties';
            case 'column': return 'Column Properties';
            case 'grid': return 'Grid Properties';
            case 'group': return 'Section Properties';
            case 'stat': return 'Stat Properties';
            default: return 'Properties';
        }
    });

    const typeOptions = STAT_TYPE_OPTIONS;

    const groupVariantOptions = [
        { value: 'section', text: 'Section' },
        { value: 'stat-card', text: 'Stat Card' },
    ];

    const labelPositionOptions = [
        { value: 'top', text: 'Top' },
        { value: 'bottom', text: 'Bottom' },
    ];

    const groupVariant = computed<string>(() => selectedGroup.value?.display?.variant ?? 'section');

    const groupJoiner = computed<string>(() => selectedGroup.value?.display?.joiner ?? '/');

    const groupLabelPosition = computed<string>(() => selectedGroup.value?.display?.labelPosition ?? 'top');

    const bindableFieldList = BINDABLE_CHARACTER_FIELDS.join(', ');

    // Warn when a stat is flagged base-bound but its id isn't an allow-listed field — the binding will silently fall
    // back to details.values until the id matches.
    const baseIDInvalid = computed<boolean>(() =>
    {
        const stat = selectedStat.value;
        return !!stat && stat.base === true && !(BINDABLE_CHARACTER_FIELDS as readonly string[]).includes(stat.id);
    });

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function onWidgetChange(stat : StatDefinition, widget : string) : void
    {
        ctx.updateStatDef(stat.id, 'display', { ...stat.display, widget });
    }

    function onDisplayChange(stat : StatDefinition, key : string, value : unknown) : void
    {
        ctx.updateStatDef(stat.id, 'display', { ...stat.display, [key]: value });
    }

    function onGroupDisplayChange(group : StatGroup, key : keyof GroupDisplay, value : unknown) : void
    {
        ctx.setGroupDisplay(group.nodeID, { ...group.display, [key]: value } as GroupDisplay);
    }

    function onToggleGrid(enabled : boolean) : void
    {
        const group = selectedGroup.value;
        if(!group) { return; }

        if(enabled)
        {
            ctx.wrapChildrenInGrid(group.nodeID, 3);
        }
        else if(innerGrid.value)
        {
            ctx.unwrapGrid(innerGrid.value.nodeID);
        }
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
