<!----------------------------------------------------------------------------------------------------------------------
  -- EditSkillsModal
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div class="edit-skills-modal">
        <BModal
            ref="innerModal"
            header-bg-variant="dark"
            header-text-variant="white"
            no-close-on-esc
            no-close-on-backdrop
            size="lg"
            @ok="onSave"
            @cancel="onCancel"
        >
            <!-- Modal Header -->
            <template #header="{ cancel }">
                <h5 v-b-color-mode="'dark'" class="w-100 mb-0">
                    <Fa icon="file-edit" />
                    Edit Skills
                    <CloseButton class="float-end" @click="cancel" />
                </h5>
            </template>

            <!-- Modal Content -->
            <div class="d-flex flex-wrap align-items-center column-gap-3 row-gap-2 mb-3">
                <BInputGroup prepend="Era" class="era-group">
                    <BFormSelect id="coc-skills-era" v-model="era" :options="eraOptions" />
                </BInputGroup>
                <div class="points-summary">
                    <div>
                        <strong>{{ pointsSpent }}</strong> of {{ budget.occupation + budget.personalInterest }}
                        skill points spent
                    </div>
                    <div class="small text-muted">
                        Occupation {{ budget.occupation }} (EDU &times; 4, some occupations differ) +
                        personal interest {{ budget.personalInterest }} (INT &times; 2)
                    </div>
                </div>
            </div>

            <div
                v-for="skill in skills"
                :key="getRowKey(skill)"
                class="skill-row d-flex align-items-center mb-2"
            >
                <BFormInput
                    v-model="skill.name"
                    placeholder="Skill name"
                    class="me-2"
                />
                <BFormInput
                    v-model.number="skill.value"
                    type="number"
                    step="1"
                    min="0"
                    :placeholder="`${ getBase(skill) }`"
                    :aria-label="`${ skill.name } value`"
                    class="value-input me-2"
                />
                <span class="base-label small text-muted text-nowrap me-2">
                    Base {{ getBase(skill) }}
                </span>
                <BFormCheckbox
                    v-model="skill.used"
                    class="me-2"
                >
                    Used
                </BFormCheckbox>
                <BButton
                    variant="danger"
                    class="ms-2"
                    :title="`Remove ${ skill.name }`"
                    :aria-label="`Remove ${ skill.name }`"
                    @click="removeSkill(skill)"
                >
                    <Fa icon="trash-alt" />
                </BButton>
            </div>

            <hr>

            <BCard
                header="Add Skill"
                header-bg-variant="dark"
                header-text-variant="white"
            >
                <div class="d-flex">
                    <select
                        id="coc-add-skill-select"
                        v-model="selectedSkillName"
                        class="form-select me-2"
                        aria-label="Skill to add"
                    >
                        <option value="">
                            Choose a skill&hellip;
                        </option>
                        <optgroup v-for="group in availableGroups" :key="group.label" :label="group.label">
                            <option v-for="skill in group.skills" :key="skill.name" :value="skill.name">
                                {{ skill.name }} ({{ getBase(skill) }}%)
                            </option>
                        </optgroup>
                        <option :value="CUSTOM_OPTION">
                            Custom skill&hellip;
                        </option>
                    </select>
                    <BButton
                        id="coc-add-skill-btn"
                        variant="primary"
                        class="text-nowrap"
                        :disabled="!canAdd"
                        @click="addSkill"
                    >
                        <Fa icon="plus" />
                        Add
                    </BButton>
                </div>

                <div v-if="isCustom" class="d-flex flex-wrap flex-md-nowrap gap-2 mt-2">
                    <BFormSelect
                        v-model="customFamilyName"
                        :options="familyOptions"
                        class="family-select"
                        aria-label="Specialization of"
                    />
                    <BFormInput
                        v-model="customName"
                        :placeholder="customFamily ? 'Specialization, e.g. French' : 'Skill name'"
                    />
                    <BFormInput
                        v-model.number="customDefault"
                        type="number"
                        step="1"
                        min="0"
                        placeholder="Base"
                        aria-label="Base value"
                        class="value-input"
                    />
                </div>
            </BCard>

            <div v-if="nameError" class="name-error text-danger mt-3" role="alert">
                {{ nameError }}
            </div>

            <!-- Modal Buttons -->
            <template #ok="{ ok }">
                <BButton variant="primary" :disabled="!!nameError" @click="ok">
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

<style lang="scss" scoped>
    .era-group {
        width: auto;
    }

    .value-input {
        max-width: 100px;
    }

    /* Wide enough for "Base 100", so the checkboxes line up down the list. */
    .base-label {
        flex: 0 0 4.5rem;
    }

    .family-select {
        flex: 0 0 12rem;
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed, ref, toRaw, watch } from 'vue';

    // Models
    import type { Character } from '@rpgk/core';
    import {
        type CoCCharacteristics,
        type CoCEra,
        type CoCSkill,
        type CoCSystemDetails,
        cocEras,
    } from '../../../models.ts';

    // Definitions
    import { cocDefaults, skillFamilies } from '../../../definition.ts';

    // Engines
    import {
        calculateSkillBase,
        calculateSkillPointBudget,
        calculateSkillPointsSpent,
    } from '../../../engines/derivedStats.ts';
    import { applyEra, formatEra, formatSkillName, listAvailableSkills } from '../../../engines/skills.ts';

    // Utils
    import { parseInteger } from '@client/lib/utils/misc';

    // Components
    import { BModal } from 'bootstrap-vue-next';
    import CloseButton from '@client/components/ui/closeButton.vue';

    //------------------------------------------------------------------------------------------------------------------

    const CUSTOM_OPTION = '__custom__';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    type Events = (e : 'save', skills : CoCSkill[], era : CoCEra) => void;

    const emit = defineEmits<Events>();

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    const skills = ref<CoCSkill[]>([]);

    const rowKeys = new WeakMap<CoCSkill, number>();
    let nextRowKey = 0;
    const characteristics = ref<CoCCharacteristics>({ ...cocDefaults.characteristics });

    // `era` follows the select; `appliedEra` is the era the skill list was last moved to.
    const era = ref<CoCEra>('1920s');
    const appliedEra = ref<CoCEra>('1920s');

    const selectedSkillName = ref<string>('');
    const customFamilyName = ref<string>('');
    const customName = ref<string>('');
    const customDefault = ref<number | null>(null);

    const innerModal = ref<InstanceType<typeof BModal> | null>(null);

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const eraOptions = cocEras.map((value) => ({ value, text: formatEra(value) }));

    const familyOptions = [
        { value: '', text: 'Not a specialization' },
        ...skillFamilies.map((family) => ({ value: family.name, text: family.name })),
    ];

    // The rows hold whatever the inputs last gave them, which for a cleared number input is an empty string.
    const parsedSkills = computed<CoCSkill[]>(() =>
    {
        return skills.value.map((skill) => ({ ...skill, name: skill.name.trim(), value: parseInteger(skill.value) }));
    });

    // Rolls find their skill by name, so two rows with one name would tick each other's boxes.
    const nameError = computed<string | null>(() =>
    {
        const names = parsedSkills.value.map((skill) => skill.name.toLowerCase());
        if(names.includes(''))
        {
            return 'Every skill needs a name.';
        }

        const duplicate = parsedSkills.value.find((skill, index) => names.indexOf(skill.name.toLowerCase()) !== index);
        return duplicate ? `There are two skills named "${ duplicate.name }".` : null;
    });

    const availableGroups = computed(() => listAvailableSkills(skills.value, era.value));
    const pointsSpent = computed(() => calculateSkillPointsSpent(parsedSkills.value, characteristics.value));
    const budget = computed(() => calculateSkillPointBudget(characteristics.value));

    const isCustom = computed(() => selectedSkillName.value === CUSTOM_OPTION);
    const customFamily = computed(() =>
    {
        return skillFamilies.find((family) => family.name === customFamilyName.value) ?? null;
    });

    const newSkill = computed<CoCSkill | null>(() =>
    {
        if(isCustom.value)
        {
            const name = formatSkillName(customFamily.value, customName.value);
            if(!name)
            {
                return null;
            }

            return { name, defaultValue: parseInteger(customDefault.value) ?? 0, value: null, used: false };
        }

        const known = availableGroups.value
            .flatMap((group) => group.skills)
            .find((skill) => skill.name === selectedSkillName.value);

        return known ? { ...known } : null;
    });

    const canAdd = computed(() =>
    {
        const name = newSkill.value?.name.toLowerCase();
        return !!name && !skills.value.some((skill) => skill.name.trim().toLowerCase() === name);
    });

    //------------------------------------------------------------------------------------------------------------------
    // Helpers
    //------------------------------------------------------------------------------------------------------------------

    // Rows can be renamed and a new one goes in at the top, so neither the name nor the position can be the key.
    function getRowKey(skill : CoCSkill) : number
    {
        const row = toRaw(skill);
        let key = rowKeys.get(row);
        if(key === undefined)
        {
            key = nextRowKey;
            nextRowKey += 1;
            rowKeys.set(row, key);
        }

        return key;
    }

    function sortSkills(unsorted : CoCSkill[]) : CoCSkill[]
    {
        return [ ...unsorted ].sort((skillA, skillB) => skillA.name.localeCompare(skillB.name));
    }

    //------------------------------------------------------------------------------------------------------------------
    // Watchers
    //------------------------------------------------------------------------------------------------------------------

    watch(era, (newEra) =>
    {
        skills.value = sortSkills(applyEra(skills.value, appliedEra.value, newEra));
        appliedEra.value = newEra;
    });

    watch(customFamily, (family) =>
    {
        customDefault.value = family?.defaultValue ?? null;
    });

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function resetNewSkill() : void
    {
        selectedSkillName.value = '';
        customFamilyName.value = '';
        customName.value = '';
        customDefault.value = null;
    }

    function getBase(skill : CoCSkill) : number
    {
        return calculateSkillBase(skill, characteristics.value);
    }

    function show(char : Character<CoCSystemDetails>) : void
    {
        // Sorted once, here. Sorting live would move a row out from under the cursor while its name is being typed.
        skills.value = sortSkills(char.details.skills.map((skill) => ({ ...skill })));
        characteristics.value = { ...char.details.characteristics };
        era.value = char.details.era;
        appliedEra.value = char.details.era;
        resetNewSkill();

        // Show the modal
        innerModal.value?.show();
    }

    function hide() : void
    {
        innerModal.value?.hide();
    }

    function onSave() : void
    {
        emit('save', parsedSkills.value, era.value);
        skills.value = [];
    }

    function onCancel() : void
    {
        skills.value = [];
    }

    function addSkill() : void
    {
        if(!newSkill.value || !canAdd.value)
        {
            return;
        }

        // Added at the top, where it can be seen and given a value without hunting for it.
        skills.value.unshift(newSkill.value);
        resetNewSkill();
    }

    function removeSkill(skill : CoCSkill) : void
    {
        const idx = skills.value.findIndex((item) => item === skill);
        if(idx > -1)
        {
            skills.value.splice(idx, 1);
        }
    }

    //------------------------------------------------------------------------------------------------------------------

    defineExpose({ show, hide });

    //------------------------------------------------------------------------------------------------------------------
</script>

<!--------------------------------------------------------------------------------------------------------------------->
