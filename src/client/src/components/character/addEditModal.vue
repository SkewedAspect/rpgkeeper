<!----------------------------------------------------------------------------------------------------------------------
  -- AddEditModal
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div class="add-edit-modal">
        <BModal
            ref="innerModal"
            header-bg-variant="dark"
            header-text-variant="white"
            no-close-on-esc
            no-close-on-backdrop
            size="xxl"
            :ok-disabled="/*v$.$errors.length > 0*/false"
            @ok="onSave"
            @hidden="onHidden"
        >
            <!-- Modal Header -->
            <template #header="{ cancel }">
                <h5 v-b-color-mode="'dark'" class="w-100 mb-0">
                    <span v-if="isNew">
                        <Fa icon="user-plus" />
                        Add
                    </span>
                    <span v-else>
                        <Fa icon="user-edit" />
                        Edit
                    </span>
                    Character
                    <CloseButton class="float-end" @click="cancel" />
                </h5>
            </template>

            <!-- Modal Body -->
            <div class="content">
                <BFormRow>
                    <BCol class="flex-grow-0 flex-shrink-0 w-auto">
                        <CharPortrait :src="char.portrait" :color="char.color" size="md" />
                        <div class="text-center">
                            <small class="text-muted">Portrait</small>
                        </div>
                        <div class="text-center mt-4">
                            <CharThumbnail :char="char" />
                            <div>
                                <small class="text-muted">Thumbnail</small>
                            </div>
                        </div>
                    </BCol>
                    <BCol>
                        <BFormRow>
                            <BCol>
                                <BFormGroup
                                    id="char-name-group"
                                    description="Your character's full name."
                                    label="Name"
                                    label-for="char-name"
                                >
                                    <BFormInput
                                        id="char-name"
                                        v-model="char.name"
                                        :state="validateState('name')"
                                        @input="v$.name.$touch()"
                                    />
                                </BFormGroup>
                            </BCol>
                            <BCol>
                                <BFormGroup
                                    id="char-sys-group"
                                    description="The rpg system this character is for."
                                    label="System"
                                    label-for="char-sys"
                                >
                                    <BFormSelect
                                        id="char-sys"
                                        v-model="char.system"
                                        :options="systems"
                                        text-field="name"
                                        value-field="id"
                                        :disabled="!isNew"
                                        :state="validateState('system')"
                                        @change="v$.system.$touch()"
                                    />
                                </BFormGroup>
                            </BCol>
                        </BFormRow>

                        <!-- Generic template picker -->
                        <BFormRow v-if="isNew && char.system === 'generic'">
                            <BCol>
                                <BFormGroup
                                    id="char-template-group"
                                    description="Choose a template to start with, or leave blank for a blank sheet."
                                    label="Template"
                                    label-for="char-template"
                                >
                                    <BFormSelect
                                        id="char-template"
                                        v-model="selectedTemplateId"
                                        :options="templateOptions"
                                    />
                                </BFormGroup>
                            </BCol>
                        </BFormRow>

                        <BFormRow>
                            <BCol class="flex-grow-0 flex-shrink-0 w-auto" style="min-width: 5rem;">
                                <BFormGroup
                                    id="char-color-group"
                                    label="Color"
                                    label-for="char-color"
                                >
                                    <ColorPicker v-model:color="char.color" variant="light" block />
                                </BFormGroup>
                            </BCol>
                            <BCol>
                                <BFormGroup
                                    id="char-portrait-group"
                                    label="Portrait"
                                    label-for="char-portrait"
                                >
                                    <BInputGroup>
                                        <BFormInput
                                            id="char-portrait"
                                            v-model="char.portrait"
                                            :state="validateState('portrait')"
                                            @input="v$.portrait.$touch()"
                                        />
                                        <template #append>
                                            <BButton
                                                title="Choose file from Dropbox"
                                                @click="pickImageDropBox('portrait')"
                                            >
                                                <Fa :icon="[ 'fab', 'dropbox' ]" />
                                            </BButton>
                                        </template>
                                    </BInputGroup>
                                    <template #description>
                                        Any urls are accepted. <br>
                                        Recommend dimensions are <code>600x900px</code>.
                                    </template>
                                </BFormGroup>
                            </BCol>
                            <BCol>
                                <BFormGroup
                                    id="char-thumbnail-group"
                                    label="Thumbnail"
                                    label-for="char-thumbnail"
                                >
                                    <BInputGroup>
                                        <BFormInput
                                            id="char-thumbnail"
                                            v-model="char.thumbnail"
                                            :state="validateState('thumbnail')"
                                            @input="v$.thumbnail.$touch()"
                                        />
                                        <template #append>
                                            <BButton
                                                title="Choose file from Dropbox"
                                                @click="pickImageDropBox('thumbnail')"
                                            >
                                                <Fa :icon="[ 'fab', 'dropbox' ]" />
                                            </BButton>
                                        </template>
                                    </BInputGroup>
                                    <template #description>
                                        Any urls are accepted. <br>
                                        Recommend dimensions are <code>200x200px</code>.
                                    </template>
                                </BFormGroup>
                            </BCol>
                        </BFormRow>
                        <BFormGroup
                            id="char-campaign-group"
                            description="A brief description of the campaign or RP this character is associated with."
                            label="Campaign"
                            label-for="char-campaign"
                        >
                            <BFormInput
                                id="char-campaign"
                                v-model="char.campaign"
                                :state="validateState('campaign')"
                                @input="v$.campaign.$touch()"
                            />
                        </BFormGroup>
                        <BFormGroup
                            id="char-desc-group"
                            description="A brief description of your character. Could be physical or personality."
                            label="Description"
                            label-for="char-desc"
                        >
                            <BFormInput
                                id="char-desc"
                                v-model="char.description"
                                :state="validateState('description')"
                                @input="v$.description.$touch()"
                            />
                        </BFormGroup>
                    </BCol>
                </BFormRow>
            </div>

            <!-- Modal Buttons -->
            <template #ok="{ ok }">
                <BButton variant="primary" @click="ok">
                    <Fa icon="save" />
                    Save
                </BButton>
            </template>
            <template #cancel="{ cancel }">
                <BButton variant="secondary" @click="cancel">
                    <Fa icon="times" />
                    Cancel
                </BButton>
            </template>
        </BModal>
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { get } from 'lodash';
    import { computed, ref, useTemplateRef, watch } from 'vue';
    import { useVuelidate } from '@vuelidate/core';
    import { maxLength, minLength, required } from '@vuelidate/validators';

    // Interfaces
    import type { Character, Supplement } from '@rpgk/core';
    import {
        type GenericSystemDetails,
        type GenericTemplateData,
        GenericTemplateDataSchema,
        type StatDefinition,
        zeroValue,
    } from '@rpgk/systems';

    // Managers
    import systemsMan from '../../lib/managers/systems';

    // Stores
    import { useSystemStore } from '../../lib/resource-access/stores/systems';

    // Resource Access
    import suppRA from '../../lib/resource-access/supplement';

    // Utils
    import dropboxUtil from '../../lib/utils/dropbox';

    // Components
    import ColorPicker from '../ui/colorPicker.vue';
    import CharThumbnail from './charThumbnail.vue';
    import CharPortrait from './charPortrait.vue';
    import { BModal } from 'bootstrap-vue-next';
    import CloseButton from '../ui/closeButton.vue';

    //------------------------------------------------------------------------------------------------------------------
    // Types
    //------------------------------------------------------------------------------------------------------------------

    // Using `any` for generic character handling - the details vary by system.
    // details is optional — included when a generic template is selected.
    type NewChar = Omit<Character<any>, 'details' | 'accountID' | 'noteID' | 'created' | 'updated'>
        & { details ?: object };

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    interface Events
    {
        (e : 'hidden') : void;
        (e : 'save', char : NewChar) : void;
    }

    const emit = defineEmits<Events>();

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    const char = ref<NewChar>({
        id: undefined,
        name: '',
        portrait: '',
        thumbnail: '',
        color: '',
        campaign: '',
        description: '',
        system: '',
    });

    const sysStore = useSystemStore();

    const innerModal = useTemplateRef<InstanceType<typeof BModal>>('innerModal');

    // Generic template selection
    const genericTemplates = ref<Supplement[]>([]);
    const selectedTemplateId = ref<string>('');

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const isNew = computed(() => !char.value.id);

    const systems = computed(() =>
    {
        const systemOptions = sysStore.filteredSystems
            .map((sys) =>
            {
                return {
                    ...sys,
                    name: sys.status !== 'stable'
                        ? `${ sys.name } (${ systemsMan.getStatusDisplay(sys.status) })` : sys.name,
                };
            });

        // Add placeholder option at the beginning
        return [
            { id: '', name: 'Please select a system...', disabled: true },
            ...systemOptions,
        ];
    });

    const templateOptions = computed(() =>
    {
        return [
            { value: '', text: 'Blank (no template)' },
            ...genericTemplates.value.map((tmpl) => ({ value: tmpl.id ?? '', text: tmpl.name })),
        ];
    });

    // Load generic templates when the system is set to 'generic'
    watch(() => char.value.system, async(newSystem) =>
    {
        if(newSystem === 'generic' && isNew.value)
        {
            genericTemplates.value = await suppRA.list('generic', 'template');
        }
        else
        {
            genericTemplates.value = [];
            selectedTemplateId.value = '';
        }
    });

    //------------------------------------------------------------------------------------------------------------------
    // Validation
    //------------------------------------------------------------------------------------------------------------------

    const rules = {
        name: {
            required,
            minLength: minLength(1),
            maxLength: maxLength(255),
        },
        portrait: {
            minLength: minLength(1),
            maxLength: maxLength(255),
        },
        thumbnail: {
            minLength: minLength(1),
            maxLength: maxLength(255),
        },
        campaign: {
            minLength: minLength(1),
            maxLength: maxLength(255),
        },
        description: {
            minLength: minLength(1),
            maxLength: maxLength(255),
        },
        system: {
            required,
        },
    };

    // Vuelidate has known TypeScript inference issues with rules/state matching.
    // Using `any` is the recommended workaround. See: https://github.com/vuelidate/vuelidate/issues/925
    const v$ : any = useVuelidate(rules, char as any);

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function show(selectedChar : Character) : void
    {
        v$.value.$reset();
        selectedTemplateId.value = '';

        // Destructure just the properties we want
        const { id, name, portrait, thumbnail, color, campaign, description, system } = selectedChar;

        // Populate our char variable
        char.value = {
            id,
            name,
            portrait,
            thumbnail,
            color: color || '#999',
            campaign,
            description,
            system,
        };

        // Now show the modal
        innerModal.value?.show();
    }

    function hide() : void
    {
        innerModal.value?.hide();
    }

    function onHidden() : void
    {
        emit('hidden');
    }

    function buildGenericDetails() : GenericSystemDetails | undefined
    {
        if(char.value.system !== 'generic' || !selectedTemplateId.value) { return undefined; }

        const template = genericTemplates.value.find((tmpl) => tmpl.id === selectedTemplateId.value);
        if(!template) { return undefined; }

        // Validate the template data before trusting it
        const parsed = GenericTemplateDataSchema.safeParse(template);
        if(!parsed.success)
        {
            console.error('Invalid generic template data:', parsed.error);
            return undefined;
        }

        const templateData = parsed.data as GenericTemplateData;

        // Build default values from stat configs
        const values : Record<string, unknown> = {};
        for(const stat of templateData.stats as StatDefinition[])
        {
            const config = stat.config as Record<string, unknown>;
            if(config.default !== undefined)
            {
                values[stat.id] = config.default;
            }
            else
            {
                values[stat.id] = zeroValue(stat.type);
            }
        }

        return {
            stats: templateData.stats,
            layout: templateData.layout,
            values,
        };
    }

    function onSave(bvModalEvent : { preventDefault : () => void }) : void
    {
        v$.value.$touch();

        if(v$.value.$errors.length === 0)
        {
            const charData : NewChar = { ...char.value };

            // If this is a new generic character with a template, include the details
            const genericDetails = buildGenericDetails();
            if(genericDetails)
            {
                charData.details = genericDetails;
            }

            emit('save', charData);
        }
        else
        {
            bvModalEvent.preventDefault();
        }
    }

    function validateState(name : string) : boolean | null
    {
        const { $dirty, $error } = get(v$.value, name);
        return $dirty ? !$error : null;
    }

    async function pickImageDropBox(prop : 'portrait' | 'thumbnail') : Promise<void>
    {
        char.value[prop] = await dropboxUtil.chooseDropboxImage();
    }

    //------------------------------------------------------------------------------------------------------------------

    defineExpose({ show, hide });
</script>

<!--------------------------------------------------------------------------------------------------------------------->
