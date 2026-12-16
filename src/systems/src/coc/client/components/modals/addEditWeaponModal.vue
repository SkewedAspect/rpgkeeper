<!----------------------------------------------------------------------------------------------------------------------
  -- AddEditWeaponModal
  --
  -- Creates or edits a homebrew weapon in the library. The copies investigators carry are edited on the sheet.
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div class="add-edit-weapon-modal">
        <BModal
            ref="innerModal"
            header-bg-variant="dark"
            header-text-variant="white"
            no-close-on-esc
            no-close-on-backdrop
            size="lg"
            :ok-disabled="!name.trim()"
            @ok="onSave"
            @hidden="clearForm"
        >
            <!-- Modal Header -->
            <template #header="{ cancel }">
                <h5 v-b-color-mode="'dark'" class="w-100 mb-0">
                    <Fa icon="file-edit" />
                    {{ isEdit ? 'Edit' : 'Add' }} Weapon
                    <CloseButton class="float-end" @click="cancel" />
                </h5>
            </template>

            <!-- Modal Content -->
            <BFormRow>
                <BCol cols="12" md="7">
                    <BFormGroup label="Name" label-class="fw-bold" label-for="coc-weapon-name">
                        <BFormInput id="coc-weapon-name" v-model="name" autocomplete="off" />
                    </BFormGroup>
                </BCol>
                <BCol cols="12" md="5">
                    <BFormGroup label="Skill" label-class="fw-bold" label-for="coc-weapon-skill">
                        <BFormInput
                            id="coc-weapon-skill"
                            v-model="skill"
                            list="coc-library-weapon-skills"
                            autocomplete="off"
                        />
                        <datalist id="coc-library-weapon-skills">
                            <option v-for="skillName in WEAPON_SKILL_NAMES" :key="skillName" :value="skillName" />
                        </datalist>
                    </BFormGroup>
                </BCol>
            </BFormRow>

            <BFormRow>
                <BCol cols="6" md="4">
                    <BFormGroup
                        label="Damage"
                        label-class="fw-bold"
                        label-for="coc-weapon-damage"
                        description="Use {damageBonus} where the damage bonus applies."
                    >
                        <BFormInput id="coc-weapon-damage" v-model="damage" autocomplete="off" />
                    </BFormGroup>
                </BCol>
                <BCol cols="6" md="3">
                    <BFormGroup label="Range" label-class="fw-bold" label-for="coc-weapon-range">
                        <BFormInput id="coc-weapon-range" v-model="range" autocomplete="off" />
                    </BFormGroup>
                </BCol>
                <BCol cols="4" md="2">
                    <BFormGroup label="Attacks" label-class="fw-bold" label-for="coc-weapon-attacks">
                        <BFormInput id="coc-weapon-attacks" v-model="attacks" autocomplete="off" />
                    </BFormGroup>
                </BCol>
                <BCol cols="4" md="1">
                    <BFormGroup label="Ammo" label-class="fw-bold" label-for="coc-weapon-ammo">
                        <BFormInput id="coc-weapon-ammo" v-model="ammo" autocomplete="off" />
                    </BFormGroup>
                </BCol>
                <BCol cols="4" md="2">
                    <BFormGroup label="Malfunction" label-class="fw-bold" label-for="coc-weapon-malfunction">
                        <BFormInput
                            id="coc-weapon-malfunction"
                            v-model.number="malfunction"
                            type="number"
                            min="0"
                            max="100"
                            step="1"
                        />
                    </BFormGroup>
                </BCol>
            </BFormRow>

            <BFormGroup label="Notes" label-class="fw-bold" label-for="coc-weapon-notes">
                <BFormInput id="coc-weapon-notes" v-model="notes" autocomplete="off" placeholder="Era, rarity..." />
            </BFormGroup>

            <EditReference v-model:reference="reference" />

            <!-- Modal Buttons -->
            <template #ok="{ ok }">
                <BButton variant="primary" :disabled="!name.trim()" @click="ok">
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
    import { computed, ref } from 'vue';

    // Models
    import type { CoCWeaponSupplement } from '../../../models.ts';

    // Definitions
    import { baseSkills, specializations } from '../../../definition.ts';

    // Stores
    import { useSupplementStore } from '@client/lib/resource-access/stores/supplements';

    // Utils
    import { parseInteger } from '@client/lib/utils/misc';

    // Components
    import { BModal } from 'bootstrap-vue-next';
    import EditReference from '@client/components/character/editReference.vue';
    import CloseButton from '@client/components/ui/closeButton.vue';

    //------------------------------------------------------------------------------------------------------------------

    const SYSTEM_ID = 'coc';
    const WEAPON_SKILL_PATTERN = /^(Fighting|Firearms) \(|^(Throw|Artillery|Demolitions)$/;

    const WEAPON_SKILL_NAMES = [ ...baseSkills, ...specializations ]
        .map((knownSkill) => knownSkill.name)
        .filter((skillName) => WEAPON_SKILL_PATTERN.test(skillName))
        .sort((nameA, nameB) => nameA.localeCompare(nameB));

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    const emit = defineEmits<{
        add : [weapon : CoCWeaponSupplement];
        edit : [weapon : CoCWeaponSupplement];
    }>();

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    const id = ref<string | undefined>(undefined);
    const name = ref('');
    const skill = ref('');
    const damage = ref('');
    const range = ref('');
    const attacks = ref('1');
    const ammo = ref('');
    const malfunction = ref<number | string | null>(null);
    const notes = ref('');
    const reference = ref('');

    const innerModal = ref<InstanceType<typeof BModal> | null>(null);
    const supplementStore = useSupplementStore();

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const isEdit = computed(() => id.value !== undefined);

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function clearForm() : void
    {
        id.value = undefined;
        name.value = '';
        skill.value = '';
        damage.value = '';
        range.value = '';
        attacks.value = '1';
        ammo.value = '';
        malfunction.value = null;
        notes.value = '';
        reference.value = '';
    }

    function show(weapon ?: CoCWeaponSupplement) : void
    {
        clearForm();

        if(weapon)
        {
            id.value = weapon.id;
            name.value = weapon.name;
            skill.value = weapon.skill;
            damage.value = weapon.damage;
            range.value = weapon.range;
            attacks.value = weapon.attacks;
            ammo.value = weapon.ammo ?? '';
            malfunction.value = weapon.malfunction;
            notes.value = weapon.notes ?? '';
            reference.value = Array.isArray(weapon.reference) ? weapon.reference[0] ?? '' : weapon.reference ?? '';
        }

        innerModal.value?.show();
    }

    function hide() : void
    {
        innerModal.value?.hide();
    }

    async function onSave() : Promise<void>
    {
        const weaponData = {
            name: name.value.trim(),
            skill: skill.value.trim(),
            damage: damage.value.trim(),
            range: range.value.trim(),
            attacks: attacks.value.trim() || '1',
            ammo: ammo.value.trim() || null,
            malfunction: parseInteger(malfunction.value),
            notes: notes.value.trim(),
            reference: reference.value,
            official: false,
        };

        if(id.value === undefined)
        {
            const weapon = await supplementStore.add<CoCWeaponSupplement>(
                SYSTEM_ID,
                'weapon',
                weaponData as Omit<CoCWeaponSupplement, 'id'>
            );

            emit('add', weapon);
        }
        else
        {
            const weapon = await supplementStore.update<CoCWeaponSupplement>(
                SYSTEM_ID,
                'weapon',
                { id: id.value, ...weaponData } as CoCWeaponSupplement
            );

            emit('edit', weapon);
        }
    }

    //------------------------------------------------------------------------------------------------------------------

    defineExpose({ show, hide });
</script>

<!--------------------------------------------------------------------------------------------------------------------->
