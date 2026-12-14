<!----------------------------------------------------------------------------------------------------------------------
  -- Backstory Card Component
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <RpgkCard id="coc-backstory-block" :class="{ readonly: readonly }" fill>
        <!-- Header -->
        <template #header>
            <div class="d-flex">
                <h5 class="align-items-center d-flex m-0 me-2 flex-grow-0 flex-shrink-0 w-75">
                    <Fa class="me-1" icon="book-open" />
                    <span class="d-none d-md-block">
                        Backstory
                    </span>
                </h5>
                <div v-if="!readonly" class="ms-auto">
                    <BButton size="sm" style="margin-bottom: 1px;" @click="openEditModal()">
                        <Fa icon="edit" fixed-width />
                        <span class="d-none d-md-inline">Edit</span>
                    </BButton>
                </div>
            </div>
        </template>

        <!-- Card Body -->
        <div class="backstory-grid">
            <div v-for="field in fields" :key="field.key">
                <div class="fw-bold">
                    {{ field.label }}
                </div>
                <div :class="{ 'text-muted': !backstory[field.key] }">
                    {{ backstory[field.key] || 'None' }}
                </div>
            </div>
        </div>
        <template v-if="backstory.description">
            <hr class="my-2">
            <div class="fw-bold">
                Description
            </div>
            <MarkdownBlock class="font-sm" :text="backstory.description" inline />
        </template>

        <!-- Edit Modal -->
        <EditBackstoryModal id="editModal" ref="editModal" @save="onEditSave" />
    </RpgkCard>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    #coc-backstory-block {
        .backstory-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
            gap: 0.5rem 1rem;
        }
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed, ref } from 'vue';
    import { storeToRefs } from 'pinia';

    // Interfaces
    import type { Character } from '@rpgk/core';
    import type { CoCBackstory, CoCSystemDetails } from '../../models.ts';

    // Stores
    import { useCharacterStore } from '@client/lib/resource-access/stores/characters';

    // Components
    import EditBackstoryModal from './modals/editBackstoryModal.vue';
    import MarkdownBlock from '@client/components/ui/markdownBlock.vue';
    import RpgkCard from '@client/components/ui/rpgkCard.vue';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        readonly : boolean;
    }

    const props = defineProps<Props>();

    type Events = (e : 'save') => void;

    const emit = defineEmits<Events>();

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    const fields : { key : Exclude<keyof CoCBackstory, 'description'>, label : string }[] = [
        { key: 'ideology', label: 'Ideology & Beliefs' },
        { key: 'significantPeople', label: 'Significant People' },
        { key: 'meaningfulLocations', label: 'Meaningful Locations' },
        { key: 'treasuredPossession', label: 'Treasured Possessions' },
        { key: 'traits', label: 'Traits' },
        { key: 'injuries', label: 'Injuries & Scars' },
        { key: 'phobias', label: 'Phobias & Manias' },
        { key: 'arcaneTomes', label: 'Arcane Tomes & Spells' },
        { key: 'encounters', label: 'Encounters with Strange Entities' },
    ];

    const { current } = storeToRefs(useCharacterStore());
    const editModal = ref<InstanceType<typeof EditBackstoryModal> | null>(null);

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const readonly = computed(() => props.readonly);
    const char = computed<Character<CoCSystemDetails>>(() => current.value as any);

    const backstory = computed(() => char.value.details.backstory);

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function openEditModal() : void
    {
        editModal.value?.show(char.value);
    }

    function onEditSave(editBackstory : CoCBackstory) : void
    {
        char.value.details.backstory = editBackstory;

        emit('save');
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
