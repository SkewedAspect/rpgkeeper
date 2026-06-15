<!----------------------------------------------------------------------------------------------------------------------
  -- Generic Character Sheet
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div v-if="char" class="generic-character">
        <div v-if="hasLayout" class="d-flex flex-column gap-2">
            <LayoutRenderer
                v-for="(node, index) in char.details.layout"
                :key="index"
                :node="node"
                :stats="char.details.stats"
                :values="char.details.values"
                :readonly="!isAuthorized"
                @update:value="onStatUpdate"
            />
        </div>
        <div v-else class="text-center text-muted py-5">
            <Fa icon="file-circle-plus" size="3x" class="mb-3 opacity-50" />
            <h5>No Layout Defined</h5>
            <p>
                Get started by applying a template or building a layout from scratch
                in the <strong>Layout Editor</strong> tab.
            </p>

            <!-- Apply Template -->
            <div v-if="isAuthorized && templates.length > 0" class="d-inline-flex gap-2 align-items-center mt-2">
                <BFormSelect
                    v-model="selectedTemplateID"
                    :options="templateOptions"
                    style="max-width: 300px;"
                />
                <BButton
                    variant="primary"
                    :disabled="!selectedTemplateID"
                    @click="applyTemplate"
                >
                    <Fa icon="check" />
                    Apply Template
                </BButton>
            </div>
        </div>
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed, onUnmounted, ref } from 'vue';
    import { storeToRefs } from 'pinia';

    // Interfaces
    import type { Character, Supplement } from '@rpgk/core';
    import type { GenericSystemDetails, GenericTemplateData } from '../../models.ts';

    // Utils
    import { createDetailsFromTemplate } from '../templateUtils.ts';

    // Stores
    import { useCharacterStore } from '@client/lib/resource-access/stores/characters';
    import { useSupplementStore } from '@client/lib/resource-access/stores/supplements';

    // Managers
    import charMan from '@client/lib/managers/character';

    // Components
    import LayoutRenderer from './layoutRenderer.vue';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        isAuthorized : boolean;
    }

    defineProps<Props>();

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    const { current } = storeToRefs(useCharacterStore());
    const supplementStore = useSupplementStore();

    const selectedTemplateID = ref<string | null>(null);

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const char = computed<Character<GenericSystemDetails> | null>(() =>
    {
        return current.value as Character<GenericSystemDetails> | null;
    });

    const hasLayout = computed(() =>
    {
        return char.value && char.value.details.layout && char.value.details.layout.length > 0;
    });

    const templates = computed<(Supplement & GenericTemplateData)[]>(() =>
    {
        return supplementStore.get<Supplement & GenericTemplateData>('generic', 'template');
    });

    const templateOptions = computed(() =>
    {
        return [
            { value: null, text: 'Select a template...', disabled: true },
            ...templates.value.map((tmpl) => ({ value: tmpl.id, text: tmpl.name })),
        ];
    });

    //------------------------------------------------------------------------------------------------------------------
    // Save Debounce
    //------------------------------------------------------------------------------------------------------------------

    // Debounce persistence so every keystroke (numbers, pool fields, etc.) doesn't fire a network request. The local
    // reactive state updates immediately; the server sees the change after 2s of inactivity. Flushed on unmount so
    // navigating away doesn't silently drop the last edit.
    let saveTimer : ReturnType<typeof setTimeout> | null = null;

    onUnmounted(() =>
    {
        if(saveTimer !== null)
        {
            clearTimeout(saveTimer);
            saveTimer = null;
            void charMan.save();
        }
    });

    function scheduleSave() : void
    {
        if(saveTimer !== null) { clearTimeout(saveTimer); }
        saveTimer = setTimeout(() =>
        {
            saveTimer = null;
            void charMan.save();
        }, 2000);
    }

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function onStatUpdate(statID : string, value : unknown) : void
    {
        if(!char.value) { return; }
        char.value.details.values[statID] = value;
        scheduleSave();
    }

    async function applyTemplate() : Promise<void>
    {
        if(!char.value || !selectedTemplateID.value) { return; }

        const template = templates.value.find((tmpl) => tmpl.id === selectedTemplateID.value);
        if(!template) { return; }

        const details = createDetailsFromTemplate(template, template.id);
        char.value.details.stats = details.stats;
        char.value.details.layout = details.layout;
        char.value.details.values = details.values;
        char.value.details.templateID = details.templateID;

        // Cancel any pending debounced save; the full template apply warrants an immediate persist.
        if(saveTimer !== null) { clearTimeout(saveTimer); saveTimer = null; }
        await charMan.save();
        selectedTemplateID.value = null;
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
