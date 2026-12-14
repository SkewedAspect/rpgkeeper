<!----------------------------------------------------------------------------------------------------------------------
  -- Skills Card
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <RpgkCard id="coc-skills-block" :class="{ readonly: readonly }" fill no-body>
        <!-- Header -->
        <template #header>
            <div class="d-flex">
                <h5 class="align-items-center d-flex text-nowrap m-0 me-2 flex-grow-0 flex-shrink-0 w-auto">
                    <Fa class="me-1" icon="book" />
                    <span class="d-none d-md-inline">Skills</span>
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
        <div class="skill-columns">
            <table v-for="(column, index) in skillColumns" :key="index" class="table table-sm table-striped mb-0">
                <thead>
                    <tr>
                        <th>
                            Skill
                        </th>
                        <th class="text-center">
                            Value
                        </th>
                        <th class="text-center">
                            Half
                        </th>
                        <th class="text-center">
                            Fifth
                        </th>
                        <th v-if="!readonly" class="text-center">
                            Used
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <tr
                        v-for="skill in column"
                        :key="skill.name"
                        :class="{ 'roll-row': !readonly }"
                        :tabindex="readonly ? undefined : 0"
                        :title="readonly ? undefined : `Roll ${ skill.name }`"
                        @click="onRoll(skill)"
                        @keydown.enter.self="onRoll(skill)"
                    >
                        <td>
                            {{ skill.name }}
                        </td>
                        <td class="text-center fw-bold">
                            {{ getEffectiveValue(skill) }}
                        </td>
                        <td class="text-center text-muted">
                            {{ getHalfValue(skill) }}
                        </td>
                        <td class="text-center text-muted">
                            {{ getFifthValue(skill) }}
                        </td>
                        <td v-if="!readonly" class="text-center" @click.stop>
                            <BFormCheckbox
                                v-model="skill.used"
                                class="d-inline-block"
                                :aria-label="`${ skill.name } used`"
                                @change="emit('save')"
                            />
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>

        <div class="skill-summary small text-muted border-top">
            {{ eraLabel }} era
            &middot;
            {{ pointsSpent }} of {{ pointBudget }} skill points spent
        </div>

        <!-- Edit Modal -->
        <EditSkillsModal ref="editSkillsModal" @save="onEditSave" />
    </RpgkCard>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    #coc-skills-block {
        .skill-summary {
            padding: 0.4rem 0.75rem;
        }

        .skill-columns {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            column-gap: 1rem;
            align-items: start;

            @media screen and (max-width: 767px)
            {
                grid-template-columns: 1fr;

                /* Stacked, the second table reads as a continuation and its header is just noise. */
                table:not(:first-child) thead {
                    display: none;
                }
            }

            /* Fixed widths keep the number columns lined up between the two tables when they stack. */
            table {
                table-layout: fixed;
            }

            th:not(:first-child) {
                width: 3.25rem;
            }

            th:first-child, td:first-child {
                padding-left: 0.75rem;
            }

            /* The whole row is the roll target. The highlight has to go on the cells, which is where Bootstrap
               paints a table's background. */
            .roll-row {
                cursor: pointer;

                &:hover > td, &:focus-visible > td {
                    box-shadow: inset 0 0 0 9999px rgba(var(--bs-primary-rgb), 0.2);
                }
            }
        }
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed, ref } from 'vue';
    import { storeToRefs } from 'pinia';

    // Models
    import type { Character } from '@rpgk/core';
    import type { CoCEra, CoCRollRequest, CoCSkill, CoCSystemDetails } from '../../models.ts';

    // Engines
    import {
        calculateSkillPointBudget,
        calculateSkillPointsSpent,
        calculateSkillValue,
    } from '../../engines/derivedStats.ts';
    import { formatEra } from '../../engines/skills.ts';

    // Stores
    import { useCharacterStore } from '@client/lib/resource-access/stores/characters';

    // Components
    import RpgkCard from '@client/components/ui/rpgkCard.vue';
    import EditSkillsModal from './modals/editSkillsModal.vue';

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

    const { current } = storeToRefs(useCharacterStore());
    const editSkillsModal = ref<InstanceType<typeof EditSkillsModal> | null>(null);

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const character = computed<Character<CoCSystemDetails>>(() => current.value as any);
    const readonly = computed(() => props.readonly);

    const sortedSkills = computed(() =>
    {
        return [ ...character.value.details.skills ]
            .sort((skillA, skillB) => skillA.name.localeCompare(skillB.name));
    });

    const skillColumns = computed(() =>
    {
        const half = Math.ceil(sortedSkills.value.length / 2);
        return [ sortedSkills.value.slice(0, half), sortedSkills.value.slice(half) ];
    });

    const eraLabel = computed(() => formatEra(character.value.details.era));

    const pointsSpent = computed(() =>
    {
        const { skills, characteristics } = character.value.details;
        return calculateSkillPointsSpent(skills, characteristics);
    });

    const pointBudget = computed(() =>
    {
        const budget = calculateSkillPointBudget(character.value.details.characteristics);
        return budget.occupation + budget.personalInterest;
    });

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function openEditModal() : void
    {
        editSkillsModal.value?.show(character.value);
    }

    function onEditSave(skills : CoCSkill[], era : CoCEra) : void
    {
        character.value.details.skills = skills;
        character.value.details.era = era;
        emit('save');
    }

    function getEffectiveValue(skill : CoCSkill) : number
    {
        return calculateSkillValue(skill, character.value.details.characteristics);
    }

    function getHalfValue(skill : CoCSkill) : number
    {
        return Math.floor(getEffectiveValue(skill) / 2);
    }

    function getFifthValue(skill : CoCSkill) : number
    {
        return Math.floor(getEffectiveValue(skill) / 5);
    }

    function onRoll(skill : CoCSkill) : void
    {
        if(props.readonly)
        {
            return;
        }

        emit('roll', { name: skill.name, target: getEffectiveValue(skill), skillName: skill.name });
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
