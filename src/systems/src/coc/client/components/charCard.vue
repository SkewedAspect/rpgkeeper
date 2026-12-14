<!----------------------------------------------------------------------------------------------------------------------
  -- Characteristics Card
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <RpgkCard id="coc-chars-block" :class="{ readonly: readonly }" fill no-body>
        <!-- Header -->
        <template #header>
            <div class="d-flex">
                <h5 class="align-items-center d-flex text-nowrap m-0 me-2 flex-grow-0 flex-shrink-0 w-auto">
                    <Fa class="me-1" icon="fist-raised" />
                    <span class="d-none d-md-inline">Characteristics</span>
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
        <div class="char-grid m-2">
            <BCard v-for="char in characteristics" :key="char" no-body>
                <component
                    :is="readonly ? 'div' : 'button'"
                    class="char-tile p-2 text-center"
                    :type="readonly ? undefined : 'button'"
                    :title="readonly ? undefined : `Roll ${ formatCharName(char) }`"
                    @click="onRoll(char)"
                >
                    <h4 class="m-0">
                        {{ getCharacteristic(char) }}
                    </h4>
                    <div class="text-muted small" title="Half / Fifth">
                        {{ getHalfCharacteristic(char) }} / {{ getFifthCharacteristic(char) }}
                    </div>
                    <hr class="m-1">
                    <b>{{ formatCharName(char) }}</b>
                </component>
            </BCard>
        </div>

        <!-- Edit Modal -->
        <EditModal ref="editModal" @save="onEditSave" />
    </RpgkCard>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    #coc-chars-block {
        .char-grid {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 0.5rem;
        }

        .char-tile {
            display: block;
            width: 100%;
            border: none;
            border-radius: inherit;
            background: none;
            color: inherit;
        }

        button.char-tile:hover, button.char-tile:focus-visible {
            background: var(--bs-secondary-bg);
        }
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed, ref } from 'vue';
    import { storeToRefs } from 'pinia';

    // Models
    import type { Character } from '@rpgk/core';
    import {
        type CoCCharacteristics,
        type CoCRollRequest,
        type CoCSystemDetails,
        validCoCCharacteristicNames,
    } from '../../models.ts';

    // Stores
    import { useCharacterStore } from '@client/lib/resource-access/stores/characters';

    // Components
    import RpgkCard from '@client/components/ui/rpgkCard.vue';
    import EditModal from './modals/editCharacteristicsModal.vue';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        readonly : boolean;
    }

    const props = defineProps<Props>();

    interface Events
    {
        (e : 'save') : void;
        (e : 'roll', request : CoCRollRequest) : void;
    }

    const emit = defineEmits<Events>();

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    const characteristics = validCoCCharacteristicNames;

    const { current } = storeToRefs(useCharacterStore());
    const editModal = ref<InstanceType<typeof EditModal> | null>(null);

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const character = computed<Character<CoCSystemDetails>>(() => current.value as any);
    const readonly = computed(() => props.readonly);

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function openEditModal() : void
    {
        editModal.value?.show(character.value);
    }

    function onEditSave(chars : CoCCharacteristics) : void
    {
        character.value.details.characteristics = {
            ...character.value.details.characteristics,
            ...chars,
        };

        emit('save');
    }

    function formatCharName(text : string) : string
    {
        return text.slice(0, 3).toUpperCase();
    }

    function getCharacteristic(charKey : keyof CoCCharacteristics) : number
    {
        return character.value.details.characteristics[charKey];
    }

    function getHalfCharacteristic(charKey : keyof CoCCharacteristics) : number
    {
        return Math.floor(character.value.details.characteristics[charKey] / 2);
    }

    function getFifthCharacteristic(charKey : keyof CoCCharacteristics) : number
    {
        return Math.floor(character.value.details.characteristics[charKey] / 5);
    }

    function onRoll(charKey : keyof CoCCharacteristics) : void
    {
        if(!props.readonly)
        {
            emit('roll', { name: formatCharName(charKey), target: getCharacteristic(charKey) });
        }
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
