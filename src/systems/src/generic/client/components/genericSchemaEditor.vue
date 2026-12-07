<!----------------------------------------------------------------------------------------------------------------------
  -- Generic Schema Editor - WYSIWYG layout editor for generic character schemas
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div v-if="char" class="generic-schema-editor mt-2">
        <!-- Toolbar -->
        <div class="d-flex justify-content-between align-items-center mb-3">
            <div class="d-flex align-items-center gap-3">
                <h5 class="mb-0">
                    Schema Editor
                </h5>
                <BButton
                    v-if="isAuthorized"
                    variant="outline-primary"
                    size="sm"
                    @click="editorContext.addRow(null)"
                >
                    <Fa icon="plus" />
                    Row
                </BButton>
                <BButton
                    v-if="isAuthorized"
                    variant="outline-primary"
                    size="sm"
                    @click="editorContext.addGroup(null)"
                >
                    <Fa icon="plus" />
                    Section
                </BButton>
            </div>
            <div class="d-flex gap-2">
                <BButton
                    variant="outline-secondary"
                    size="sm"
                    :disabled="!dirty || !isAuthorized"
                    @click="onDiscard"
                >
                    Discard Changes
                </BButton>
                <BButton
                    v-if="isAuthorized"
                    variant="outline-secondary"
                    size="sm"
                    @click="openApplyTemplate"
                >
                    <Fa icon="file-import" />
                    Apply Template
                </BButton>
                <BButton
                    variant="outline-info"
                    size="sm"
                    :disabled="!isAuthorized"
                    @click="showSaveAsTemplate = true"
                >
                    <Fa icon="file-export" />
                    Save as Template
                </BButton>
                <BButton
                    variant="primary"
                    size="sm"
                    :disabled="!dirty || !isAuthorized"
                    @click="onSave"
                >
                    <Fa icon="save" />
                    Save
                </BButton>
            </div>
        </div>

        <!-- Two-panel layout -->
        <div class="d-flex gap-3">
            <!-- Left: editable layout canvas -->
            <div class="editor-canvas flex-grow-1" style="min-width: 0;">
                <LayoutEditorCanvas />
            </div>

            <!-- Right: properties sidebar -->
            <div class="sidebar-container" style="width: 320px; flex-shrink: 0;">
                <PropertiesSidebar />
            </div>
        </div>

        <!-- Save as Template Modal -->
        <BModal
            v-model="showSaveAsTemplate"
            title="Save as Template"
            ok-title="Save"
            :ok-disabled="!templateName.trim()"
            @ok="onSaveAsTemplate"
            @hidden="templateName = ''"
        >
            <BFormGroup label="Template Name" label-for="template-name">
                <BFormInput
                    id="template-name"
                    v-model="templateName"
                    placeholder="My Template..."
                    autofocus
                />
            </BFormGroup>
        </BModal>

        <!-- Apply Template Modal -->
        <BModal
            v-model="showApplyTemplate"
            title="Apply Template"
            ok-title="Apply"
            ok-variant="danger"
            :ok-disabled="!selectedApplyTemplateID"
            @ok="onApplyTemplate"
        >
            <BFormGroup label="Template" label-for="apply-template-select">
                <BFormSelect
                    id="apply-template-select"
                    v-model="selectedApplyTemplateID"
                    :options="applyTemplateOptions"
                />
            </BFormGroup>

            <div class="alert alert-warning mt-3 mb-0">
                <div>
                    Applying a template replaces this character's sheet structure (stats and layout) and discards
                    any unsaved layout edits. It takes effect when you click <strong>Save</strong>.
                </div>
                <div class="mt-2">
                    Keeps {{ applyImpact.kept }} of your {{ applyImpact.filled }} current values.
                    <span class="text-danger fw-bold">{{ applyImpact.lost }} will be permanently lost.</span>
                </div>
            </div>
        </BModal>
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .generic-schema-editor {
        // The editor needs the full fluid page width for its canvas + sidebar; just give it breathing room.
        padding-left: 1rem;
        padding-right: 1rem;
    }

    .sidebar-container {
        position: sticky;
        top: 0;
        align-self: stretch;
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed, onBeforeUnmount, provide, ref, watch } from 'vue';
    import { storeToRefs } from 'pinia';

    // Interfaces
    import type { Character, Supplement } from '@rpgk/core';
    import {
        type DisplayConfig,
        type GenericSystemDetails,
        type GenericTemplateData,
        type GroupDisplay,
        type LayoutNode,
        type StatConfig,
        type StatDefinition,
        type StatPrimitiveType,
        zeroValue,
    } from '../../models.ts';

    // Schema
    import { GenericTemplateDataSchema } from '../../schema.ts';

    // Layout helpers
    import {
        collectReferencedStatIDs,
        ensureNodeIDs,
        findNodeByID,
        findParentOf,
        isContainer,
        makeColumn,
        makeGrid,
        makeGroup,
        makeRow,
        makeStatRef,
    } from '../../layout.ts';

    // Stores
    import { useCharacterStore } from '@client/lib/resource-access/stores/characters';
    import { useSupplementStore } from '@client/lib/resource-access/stores/supplements';

    // Resource Access
    import suppRA from '@client/lib/resource-access/supplement';

    // Managers
    import charMan from '@client/lib/managers/character';

    // Utils
    import { deepClone } from '@client/lib/utils';

    // Context
    import { EDITOR_CONTEXT_KEY, type SchemaEditorContext, type Selection } from '../editorContext.ts';

    // Draft stash
    import { clearDraftStash, setDraftStash, takeDraftStash } from '../editorDraftStash.ts';

    // Helpers
    import { defaultConfigForType, toIdentifier, uniqueStatID } from '../editorHelpers.ts';

    // Components
    import LayoutEditorCanvas from './layoutEditorCanvas.vue';
    import PropertiesSidebar from './propertiesSidebar.vue';

    // Widgets
    import { WIDGETS } from './widgets/index.ts';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        isAuthorized : boolean;
    }

    const props = defineProps<Props>();

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    const { current } = storeToRefs(useCharacterStore());
    const supplementStore = useSupplementStore();

    const draftStats = ref<StatDefinition[]>([]);
    const draftLayout = ref<LayoutNode[]>([]);
    const draftTemplateID = ref<string | undefined>(undefined);
    const selectedNodeID = ref<Selection>(null);

    const showSaveAsTemplate = ref(false);
    const templateName = ref('');

    const showApplyTemplate = ref(false);
    const applyTemplates = ref<(Supplement & GenericTemplateData)[]>([]);
    const selectedApplyTemplateID = ref<string>('');

    // Snapshot for dirty detection
    const savedSnapshot = ref('');

    //------------------------------------------------------------------------------------------------------------------
    // Helpers
    //------------------------------------------------------------------------------------------------------------------

    function defaultValueForStat(stat : StatDefinition) : unknown
    {
        const cfg = stat.config as Record<string, unknown>;
        if(cfg && 'default' in cfg && cfg.default !== undefined)
        {
            return cfg.default;
        }
        return zeroValue(stat.type);
    }

    // Single source of truth for "will this value survive a reconcile?" — used by both the apply-template impact
    // preview and onSave's reconcile so the preview can never lie. A value is kept iff the same stat id exists on
    // both sides with the same primitive type.
    function valueIsKept(currentStat : StatDefinition | undefined, candidateStat : StatDefinition | undefined) : boolean
    {
        return currentStat !== undefined
            && candidateStat !== undefined
            && currentStat.type === candidateStat.type;
    }

    // Serializes the full draft (including the origin template id) for dirty detection. templateID participates so
    // that applying a template — even one that only changes the recorded origin — enables Save.
    function draftSnapshot() : string
    {
        return JSON.stringify({
            stats: draftStats.value,
            layout: draftLayout.value,
            templateID: draftTemplateID.value,
        });
    }

    function resetDraft(character : Character<GenericSystemDetails>) : void
    {
        draftStats.value = deepClone(character.details.stats ?? []);
        draftLayout.value = ensureNodeIDs(deepClone(character.details.layout ?? []));
        draftTemplateID.value = character.details.templateID;
        savedSnapshot.value = draftSnapshot();
        selectedNodeID.value = null;
    }

    function capitalize(value : string) : string
    {
        return value.charAt(0).toUpperCase() + value.slice(1);
    }

    // Drops stat definitions that are no longer referenced anywhere after a subtree was removed.
    function gcOrphansFrom(removed : LayoutNode) : void
    {
        const removedIDs = removed.type === 'stat'
            ? new Set([ removed.statID ])
            : collectReferencedStatIDs(removed.children);

        if(removedIDs.size === 0) { return; }

        const stillReferenced = collectReferencedStatIDs(draftLayout.value);
        draftStats.value = draftStats.value.filter(
            (stat) => !removedIDs.has(stat.id) || stillReferenced.has(stat.id)
        );
    }

    function removeRefsByStatID(nodes : LayoutNode[], statID : string) : void
    {
        for(let i = nodes.length - 1; i >= 0; i--)
        {
            const node = nodes[i];
            if(node.type === 'stat')
            {
                if(node.statID === statID)
                {
                    if(selectedNodeID.value === node.nodeID) { selectedNodeID.value = null; }
                    nodes.splice(i, 1);
                }
            }
            else
            {
                removeRefsByStatID(node.children, statID);
            }
        }
    }

    function childrenArrayFor(parentNodeID : string | null) : LayoutNode[] | null
    {
        if(parentNodeID === null) { return draftLayout.value; }
        const node = findNodeByID(draftLayout.value, parentNodeID);
        return node && isContainer(node) ? node.children : null;
    }

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const char = computed<Character<GenericSystemDetails> | null>(() =>
    {
        return current.value as Character<GenericSystemDetails> | null;
    });

    const readonly = computed<boolean>(() => !props.isAuthorized);

    const dirty = computed(() =>
    {
        return draftSnapshot() !== savedSnapshot.value;
    });

    const applyTemplateOptions = computed(() =>
    {
        const options = applyTemplates.value.map((tmpl) =>
        {
            const isCurrent = tmpl.id === draftTemplateID.value;
            const officialTag = tmpl.official ? ' (official)' : '';
            const currentTag = isCurrent ? '  (current)' : '';
            return { value: tmpl.id, text: `${ tmpl.name }${ officialTag }${ currentTag }`, isCurrent };
        });

        // Current origin first, then alphabetical.
        options.sort((left, right) =>
        {
            if(left.isCurrent !== right.isCurrent) { return left.isCurrent ? -1 : 1; }
            return left.text.localeCompare(right.text);
        });

        return options.map(({ value, text }) => ({ value, text }));
    });

    // Honest, quantified impact of applying the selected template, measured against the SAVED character (what
    // onSave will actually reconcile against) — not the in-progress draft.
    const applyImpact = computed(() =>
    {
        const currentValues = char.value?.details.values ?? {};
        const currentStats = char.value?.details.stats ?? [];
        const filled = Object.keys(currentValues).length;

        const tmpl = applyTemplates.value.find((entry) => entry.id === selectedApplyTemplateID.value);
        if(!tmpl) { return { filled, kept: 0, lost: filled }; }

        const currentStatByID = new Map(currentStats.map((entry) => [ entry.id, entry ]));
        const templateStatByID = new Map(tmpl.stats.map((entry) => [ entry.id, entry ]));

        let kept = 0;
        for(const valueID of Object.keys(currentValues))
        {
            if(valueIsKept(currentStatByID.get(valueID), templateStatByID.get(valueID))) { kept++; }
        }

        return { filled, kept, lost: filled - kept };
    });

    //------------------------------------------------------------------------------------------------------------------
    // Watch — sync draft state from character
    //------------------------------------------------------------------------------------------------------------------

    watch(char, (newChar, oldChar) =>
    {
        if(!newChar) { return; }

        // oldChar is undefined on the initial immediate call; null when no character was previously loaded.
        const sameChar = oldChar != null && newChar.id === oldChar.id;

        if(sameChar && dirty.value)
        {
            // Save echo or co-editor push arrived for the same character while we have unsaved edits.
            // Do not wipe the draft — the user's pending work takes priority.
            return;
        }

        // On (re)mount (oldChar is undefined only on the immediate call), restore an unsaved draft stashed when this
        // editor last unmounted — e.g. a tab switch. A clean or stale-character stash is dropped, falling through to a
        // fresh reset so external changes are picked up.
        if(oldChar === undefined)
        {
            const stashed = takeDraftStash(newChar.id ?? '');
            if(stashed && stashed.dirty)
            {
                draftStats.value = stashed.stats;
                draftLayout.value = stashed.layout;
                draftTemplateID.value = stashed.templateID;
                savedSnapshot.value = stashed.savedSnapshot;
                selectedNodeID.value = stashed.selectedNodeID;
                return;
            }
        }

        // For same-character refreshes (clean draft), try to keep the current selection alive.
        const prevSelection = sameChar ? selectedNodeID.value : null;

        resetDraft(newChar);

        if(prevSelection !== null && findNodeByID(draftLayout.value, prevSelection) !== null)
        {
            selectedNodeID.value = prevSelection;
        }
    }, { immediate: true });

    // The editor tab unmounts when the character page switches to another tab (so only the active pane is in the DOM).
    // Stash the current draft so remounting restores unsaved layout edits instead of resetting to the saved state.
    onBeforeUnmount(() =>
    {
        const character = char.value;
        if(!character?.id)
        {
            clearDraftStash();
            return;
        }

        setDraftStash({
            charID: character.id,
            stats: draftStats.value,
            layout: draftLayout.value,
            templateID: draftTemplateID.value,
            savedSnapshot: savedSnapshot.value,
            selectedNodeID: selectedNodeID.value,
            dirty: dirty.value,
        });
    });

    //------------------------------------------------------------------------------------------------------------------
    // Context Mutations — Lookups
    //------------------------------------------------------------------------------------------------------------------

    function findNode(nodeID : string) : LayoutNode | null
    {
        return findNodeByID(draftLayout.value, nodeID);
    }

    function findStat(statID : string) : StatDefinition | null
    {
        return draftStats.value.find((stat) => stat.id === statID) ?? null;
    }

    function orphanStats() : StatDefinition[]
    {
        const referenced = collectReferencedStatIDs(draftLayout.value);
        return draftStats.value.filter((stat) => !referenced.has(stat.id));
    }

    //------------------------------------------------------------------------------------------------------------------
    // Context Mutations — Selection
    //------------------------------------------------------------------------------------------------------------------

    function select(nodeID : Selection) : void
    {
        selectedNodeID.value = nodeID;
    }

    function clearSelection() : void
    {
        selectedNodeID.value = null;
    }

    //------------------------------------------------------------------------------------------------------------------
    // Context Mutations — Structure
    //------------------------------------------------------------------------------------------------------------------

    function setChildren(parentNodeID : string | null, children : LayoutNode[]) : void
    {
        const target = childrenArrayFor(parentNodeID);
        if(!target) { return; }
        target.splice(0, target.length, ...children);
    }

    function removeNode(nodeID : string) : void
    {
        const loc = findParentOf(draftLayout.value, nodeID);
        if(!loc) { return; }

        const [ removed ] = loc.siblings.splice(loc.index, 1);
        gcOrphansFrom(removed);

        if(selectedNodeID.value === nodeID) { selectedNodeID.value = null; }
    }

    function addRow(parentNodeID : string | null) : string
    {
        const target = childrenArrayFor(parentNodeID);
        const row = makeRow();
        if(target) { target.push(row); }
        selectedNodeID.value = row.nodeID;
        return row.nodeID;
    }

    function addColumn(rowNodeID : string) : string
    {
        const row = findNodeByID(draftLayout.value, rowNodeID);
        const column = makeColumn(1);
        if(row && isContainer(row)) { row.children.push(column); }
        selectedNodeID.value = column.nodeID;
        return column.nodeID;
    }

    function addGroup(parentNodeID : string | null) : string
    {
        const target = childrenArrayFor(parentNodeID);
        const group = makeGroup('');
        if(target) { target.push(group); }
        selectedNodeID.value = group.nodeID;
        return group.nodeID;
    }

    //------------------------------------------------------------------------------------------------------------------
    // Context Mutations — Grid
    //------------------------------------------------------------------------------------------------------------------

    function wrapChildrenInGrid(containerNodeID : string, columns = 3) : void
    {
        const node = findNodeByID(draftLayout.value, containerNodeID);
        if(!node || !isContainer(node)) { return; }

        const existing = node.children.splice(0, node.children.length);
        node.children.push(makeGrid(columns, existing));
    }

    function unwrapGrid(gridNodeID : string) : void
    {
        const loc = findParentOf(draftLayout.value, gridNodeID);
        const grid = findNodeByID(draftLayout.value, gridNodeID);
        if(!loc || !grid || grid.type !== 'grid') { return; }

        loc.siblings.splice(loc.index, 1, ...grid.children);
    }

    function setGridColumns(gridNodeID : string, columns : number) : void
    {
        const grid = findNodeByID(draftLayout.value, gridNodeID);
        if(grid && grid.type === 'grid') { grid.columns = Math.max(1, columns || 1); }
    }

    function isGridContainer(containerNodeID : string) : boolean
    {
        const node = findNodeByID(draftLayout.value, containerNodeID);
        return !!node && isContainer(node) && node.children.length === 1 && node.children[0].type === 'grid';
    }

    //------------------------------------------------------------------------------------------------------------------
    // Context Mutations — Container Properties
    //------------------------------------------------------------------------------------------------------------------

    function setColumnWidth(columnNodeID : string, width : number) : void
    {
        const column = findNodeByID(draftLayout.value, columnNodeID);
        if(column && column.type === 'column') { column.width = Math.max(1, width || 1); }
    }

    function setGroupLabel(groupNodeID : string, label : string) : void
    {
        const group = findNodeByID(draftLayout.value, groupNodeID);
        if(group && group.type === 'group') { group.label = label; }
    }

    function setGroupDisplay(groupNodeID : string, display : GroupDisplay) : void
    {
        const group = findNodeByID(draftLayout.value, groupNodeID);
        if(group && group.type === 'group') { group.display = display; }
    }

    //------------------------------------------------------------------------------------------------------------------
    // Context Mutations — Stats
    //------------------------------------------------------------------------------------------------------------------

    function addStat(parentNodeID : string, type : StatPrimitiveType) : void
    {
        const node = findNodeByID(draftLayout.value, parentNodeID);
        if(!node || !isContainer(node)) { return; }

        // Stat IDs are generated once at creation and never regenerated.
        const id = uniqueStatID(toIdentifier(`new ${ type }`), new Set(draftStats.value.map((stat) => stat.id)));
        const newStat : StatDefinition = {
            id,
            name: `New ${ capitalize(type) }`,
            type,
            config: defaultConfigForType(type),
            display: { widget: 'default' },
        };

        draftStats.value.push(newStat);

        const statRef = makeStatRef(id);
        node.children.push(statRef);
        selectedNodeID.value = statRef.nodeID;
    }

    function addStatRef(parentNodeID : string, statID : string) : void
    {
        const node = findNodeByID(draftLayout.value, parentNodeID);
        if(!node || !isContainer(node)) { return; }

        const statRef = makeStatRef(statID);
        node.children.push(statRef);
        selectedNodeID.value = statRef.nodeID;
    }

    function updateStatDef(statID : string, field : 'name' | 'config' | 'display' | 'base', value : unknown) : void
    {
        const stat = draftStats.value.find((entry) => entry.id === statID);
        if(!stat) { return; }

        // Never touches id — name edits change only the display name.
        if(field === 'name') { stat.name = value as string; }
        else if(field === 'config') { stat.config = value as StatConfig; }
        else if(field === 'display') { stat.display = value as DisplayConfig; }
        else if(field === 'base') { stat.base = value as boolean; }
    }

    function changeStatType(statID : string, newType : StatPrimitiveType) : void
    {
        const stat = draftStats.value.find((entry) => entry.id === statID);
        if(!stat) { return; }

        stat.type = newType;
        stat.config = defaultConfigForType(newType);

        // The previous widget likely isn't valid for the new type; reset to the new type's default so the picker and
        // renderer stay consistent. (resolveWidget already falls back, but this keeps the stored value honest.)
        stat.display = { ...stat.display, widget: WIDGETS[newType].default };
    }

    function removeStat(statID : string) : void
    {
        removeRefsByStatID(draftLayout.value, statID);
        draftStats.value = draftStats.value.filter((stat) => stat.id !== statID);
    }

    //------------------------------------------------------------------------------------------------------------------
    // Provide Context
    //------------------------------------------------------------------------------------------------------------------

    const editorContext : SchemaEditorContext = {
        layout: draftLayout,
        stats: draftStats,
        selectedNodeID,
        readonly,

        findNode,
        findStat,
        orphanStats,

        select,
        clearSelection,

        setChildren,
        removeNode,

        addRow,
        addColumn,
        addGroup,

        wrapChildrenInGrid,
        unwrapGrid,
        setGridColumns,
        isGridContainer,

        setColumnWidth,
        setGroupLabel,
        setGroupDisplay,

        addStat,
        addStatRef,
        updateStatDef,
        changeStatType,
        removeStat,
    };

    provide(EDITOR_CONTEXT_KEY, editorContext);

    //------------------------------------------------------------------------------------------------------------------
    // Methods — Save / Discard / Template
    //------------------------------------------------------------------------------------------------------------------

    function onDiscard() : void
    {
        if(char.value)
        {
            resetDraft(char.value);
        }
    }

    async function onSave() : Promise<void>
    {
        if(!char.value) { return; }

        const newStats = deepClone(draftStats.value);
        const newLayout = deepClone(draftLayout.value);

        // Reconcile values: keep existing only when stat id AND type are unchanged; default everything else.
        const oldValues = char.value.details.values ?? {};
        const savedStats = char.value.details.stats ?? [];
        const savedStatByID = new Map(savedStats.map((entry) => [ entry.id, entry ]));
        const newValues : Record<string, unknown> = {};

        for(const stat of newStats)
        {
            // Base-bound stats store their value on the character root, not details.values — skip them entirely.
            if(stat.base !== true)
            {
                const keepValue = stat.id in oldValues && valueIsKept(savedStatByID.get(stat.id), stat);
                newValues[stat.id] = keepValue ? oldValues[stat.id] : defaultValueForStat(stat);
            }
        }

        char.value.details.stats = newStats;
        char.value.details.layout = newLayout;
        char.value.details.values = newValues;
        char.value.details.templateID = draftTemplateID.value;

        await charMan.save();

        // Re-snapshot after save
        savedSnapshot.value = draftSnapshot();
    }

    async function onSaveAsTemplate() : Promise<void>
    {
        const name = templateName.value.trim();
        if(!name) { return; }

        await supplementStore.add<Supplement & GenericTemplateData>('generic', 'template', {
            name,
            official: false,
            stats: deepClone(draftStats.value),
            layout: deepClone(draftLayout.value),
        });

        showSaveAsTemplate.value = false;
        templateName.value = '';
    }

    async function openApplyTemplate() : Promise<void>
    {
        showApplyTemplate.value = true;
        applyTemplates.value = await suppRA.list<Supplement & GenericTemplateData>('generic', 'template');

        // Default the selection to the current origin template when it's still available, otherwise force a choice.
        const hasCurrent = draftTemplateID.value !== undefined
            && applyTemplates.value.some((tmpl) => tmpl.id === draftTemplateID.value);
        selectedApplyTemplateID.value = hasCurrent ? (draftTemplateID.value ?? '') : '';
    }

    function onApplyTemplate() : void
    {
        const tmpl = applyTemplates.value.find((entry) => entry.id === selectedApplyTemplateID.value);
        if(!tmpl) { return; }

        const parsed = GenericTemplateDataSchema.safeParse(tmpl);
        if(!parsed.success)
        {
            // Don't corrupt the draft with garbage — bail and leave the existing sheet untouched.
            console.error('Invalid generic template data:', parsed.error);
            return;
        }

        const data = parsed.data as GenericTemplateData;

        // Replace structure only. Values are reconciled by onSave (the single source of truth), so we leave the
        // draft dirty and let the user review the new layout before committing.
        draftStats.value = deepClone(data.stats);
        draftLayout.value = ensureNodeIDs(deepClone(data.layout));
        draftTemplateID.value = tmpl.id;

        clearSelection();
        showApplyTemplate.value = false;
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
