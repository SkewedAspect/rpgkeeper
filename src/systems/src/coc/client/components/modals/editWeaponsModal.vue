<!----------------------------------------------------------------------------------------------------------------------
  -- EditWeaponsModal
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div class="edit-weapons-modal">
        <BModal
            ref="innerModal"
            header-bg-variant="dark"
            header-text-variant="white"
            no-close-on-esc
            no-close-on-backdrop
            size="xl"
            @ok="onSave"
            @cancel="onCancel"
        >
            <!-- Modal Header -->
            <template #header="{ cancel }">
                <h5 v-b-color-mode="'dark'" class="w-100 mb-0">
                    <Fa icon="file-edit" />
                    Edit Weapons
                    <CloseButton class="float-end" @click="cancel" />
                </h5>
            </template>

            <!-- Modal Content -->
            <div v-if="weapons.length === 0" class="text-center text-muted mb-3">
                No weapons yet. Add one from the library, or make a custom one.
            </div>
            <div
                v-for="(weapon, index) in weapons"
                :key="index"
                class="weapon-row mb-3 pb-3 border-bottom"
            >
                <div class="d-flex align-items-center mb-2">
                    <BFormInput
                        v-model="weapon.name"
                        placeholder="Name"
                        aria-label="Name"
                        class="me-2"
                    />
                    <BFormInput
                        v-model="weapon.skill"
                        placeholder="Skill"
                        aria-label="Skill"
                        list="coc-weapon-skills"
                        autocomplete="off"
                        class="me-2"
                    />
                    <BButton
                        variant="danger"
                        class="ms-2"
                        :title="`Remove ${ weapon.name }`"
                        :aria-label="`Remove ${ weapon.name }`"
                        @click="removeWeapon(weapon)"
                    >
                        <Fa icon="trash-alt" />
                    </BButton>
                </div>
                <div class="d-flex flex-wrap flex-md-nowrap align-items-center gap-2">
                    <BFormInput v-model="weapon.damage" placeholder="Damage" aria-label="Damage" class="wide-field" />
                    <BFormInput v-model="weapon.range" placeholder="Range" aria-label="Range" class="wide-field" />
                    <BFormInput
                        v-model="weapon.attacks"
                        placeholder="Attacks"
                        aria-label="Attacks"
                        class="narrow-field"
                    />
                    <BFormInput v-model="weapon.ammo" placeholder="Ammo" aria-label="Ammo" class="narrow-field" />
                    <BFormInput
                        v-model.number="weapon.malfunction"
                        type="number"
                        placeholder="Malf."
                        aria-label="Malfunction"
                        class="narrow-field"
                        min="0"
                        max="100"
                    />
                    <span v-if="weapon.reference" class="ms-md-auto small text-muted text-nowrap">
                        <ReferenceBlock :reference="weapon.reference" inline />
                    </span>
                </div>
            </div>

            <datalist id="coc-weapon-skills">
                <option v-for="skillName in skillNames" :key="skillName" :value="skillName" />
            </datalist>

            <div class="d-flex gap-2">
                <BButton id="coc-browse-weapons-btn" variant="primary" @click="browseModal?.show()">
                    <Fa icon="search" />
                    Add from Library
                </BButton>
                <BButton id="coc-custom-weapon-btn" variant="secondary" @click="addCustomWeapon">
                    <Fa icon="plus" />
                    Add Custom
                </BButton>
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

        <!-- Browse Weapons Modal -->
        <SupplementBrowserModal
            ref="browseModal"
            title="Browse Weapons"
            :supplements="libraryWeapons"
            @select="onBrowseSelect"
            @add-new="addEditWeaponModal?.show()"
            @edit="(weapon) => addEditWeaponModal?.show(weapon)"
        >
            <template #preview="{ supplement }">
                <div class="d-flex flex-wrap column-gap-4 mb-2">
                    <span><strong>Skill:</strong> {{ supplement.skill }}</span>
                    <span><strong>Damage:</strong> {{ formatDamage(supplement.damage, damageBonus) }}</span>
                    <span><strong>Range:</strong> {{ formatRange(supplement.range, characteristics) }}</span>
                </div>
                <div class="d-flex flex-wrap column-gap-4 mb-2">
                    <span><strong>Attacks:</strong> {{ supplement.attacks }}</span>
                    <span><strong>Ammo:</strong> {{ supplement.ammo ?? '—' }}</span>
                    <span><strong>Malfunction:</strong> {{ supplement.malfunction ?? '—' }}</span>
                </div>
                <div v-if="supplement.notes" class="text-muted">
                    {{ supplement.notes }}
                </div>
                <div class="text-end mt-auto pt-2">
                    <h5 class="mb-1">
                        <ScopeBadge :supplement="supplement" />
                    </h5>
                    <ReferenceBlock :reference="supplement.reference ?? ''" />
                </div>
            </template>
        </SupplementBrowserModal>

        <!-- Add/Edit Library Weapon Modal -->
        <AddEditWeaponModal ref="addEditWeaponModal" @add="onLibraryWeaponAdded" />
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .edit-weapons-modal {
        .wide-field {
            max-width: 12rem;
        }

        .narrow-field {
            max-width: 5.5rem;
        }
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed, ref, useTemplateRef } from 'vue';

    // Models
    import type { Character } from '@rpgk/core';
    import type {
        CoCCharacteristics,
        CoCSystemDetails,
        CoCWeapon,
        CoCWeaponSupplement,
    } from '../../../models.ts';

    // Definitions
    import { cocDefaults } from '../../../definition.ts';

    // Engines
    import { formatDamage, formatRange, getDamageBonus } from '../../../engines/derivedStats.ts';

    // Stores
    import { useSupplementStore } from '@client/lib/resource-access/stores/supplements';

    // Utils
    import { parseInteger } from '@client/lib/utils/misc';

    // Components
    import { BModal } from 'bootstrap-vue-next';
    import ReferenceBlock from '@client/components/character/referenceBlock.vue';
    import ScopeBadge from '@client/components/character/scopeBadge.vue';
    import SupplementBrowserModal from '@client/components/character/supplementBrowserModal.vue';
    import CloseButton from '@client/components/ui/closeButton.vue';
    import AddEditWeaponModal from './addEditWeaponModal.vue';

    //------------------------------------------------------------------------------------------------------------------

    const SYSTEM_ID = 'coc';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    type Events = (e : 'save', weapons : CoCWeapon[]) => void;

    const emit = defineEmits<Events>();

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    const weapons = ref<CoCWeapon[]>([]);
    const skillNames = ref<string[]>([]);
    const characteristics = ref<CoCCharacteristics>({ ...cocDefaults.characteristics });

    const innerModal = ref<InstanceType<typeof BModal> | null>(null);
    const browseModal = useTemplateRef('browseModal');
    const addEditWeaponModal = useTemplateRef('addEditWeaponModal');

    const supplementStore = useSupplementStore();

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const damageBonus = computed(() => getDamageBonus(characteristics.value).bonus);
    const libraryWeapons = computed(() => supplementStore.get<CoCWeaponSupplement>(SYSTEM_ID, 'weapon'));

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function show(char : Character<CoCSystemDetails>) : void
    {
        // Clone the array of weapons
        weapons.value = char.details.weapons.map((weapon) => ({ ...weapon }));
        skillNames.value = char.details.skills
            .map((skill) => skill.name)
            .sort((nameA, nameB) => nameA.localeCompare(nameB));
        characteristics.value = { ...char.details.characteristics };

        // Show the modal
        innerModal.value?.show();
    }

    function hide() : void
    {
        innerModal.value?.hide();
    }

    function onSave() : void
    {
        emit('save', weapons.value
            .filter((weapon) => weapon.name.trim() !== '')
            .map((weapon) => ({
                ...weapon,
                name: weapon.name.trim(),
                ammo: weapon.ammo || null,
                malfunction: parseInteger(weapon.malfunction),
            })));
        weapons.value = [];
    }

    function onCancel() : void
    {
        weapons.value = [];
    }

    // The investigator gets their own copy, free to be renamed or tweaked without touching the library's.
    function onBrowseSelect(supplement : CoCWeaponSupplement) : void
    {
        const { id: _id, ...weapon } = supplement;

        weapons.value.push({
            ...weapon,
            scope: supplement.official ? 'public' : 'user',
        });
    }

    // A weapon made from the browser was made to be carried, so it goes straight onto the sheet.
    function onLibraryWeaponAdded(supplement : CoCWeaponSupplement) : void
    {
        onBrowseSelect(supplement);
        browseModal.value?.hide();
    }

    function addCustomWeapon() : void
    {
        weapons.value.push({
            name: '',
            damage: '',
            range: '',
            attacks: '1',
            ammo: null,
            malfunction: null,
            skill: '',
            notes: '',
            reference: '',
            official: false,
            owner: undefined,
            scope: 'user',
        });
    }

    function removeWeapon(weapon : CoCWeapon) : void
    {
        const idx = weapons.value.findIndex((item) => item === weapon);
        if(idx > -1)
        {
            weapons.value.splice(idx, 1);
        }
    }

    //------------------------------------------------------------------------------------------------------------------

    defineExpose({ show, hide });

    //------------------------------------------------------------------------------------------------------------------
</script>

<!--------------------------------------------------------------------------------------------------------------------->
