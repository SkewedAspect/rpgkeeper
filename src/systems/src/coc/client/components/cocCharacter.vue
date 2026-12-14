<!----------------------------------------------------------------------------------------------------------------------
  -- Character Card
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <BContainer v-if="char" id="coc-character" fluid>
        <div class="d-flex gap-2 bio-row">
            <PortraitCard class="d-none d-lg-block" :src="char.portrait" size="lg" />
            <div class="d-flex gap-2 flex-column w-50">
                <BioCard
                    v-model:char="char"
                    :readonly="!isAuthorized"
                    @save="onSave"
                />
                <CharCard :readonly="!isAuthorized" @roll="onRoll" @save="onSave" />
            </div>
            <RollsCard
                ref="roller"
                class="w-50"
                :readonly="!isAuthorized"
                @rolled="onRolled"
            />
        </div>
        <div class="d-flex gap-2 mt-2 body-row">
            <div class="d-flex flex-column gap-2 flex-fill main-column">
                <SkillsCard :readonly="!isAuthorized" @roll="onRoll" @save="onSave" />
                <WeaponsCard
                    :readonly="!isAuthorized"
                    @roll="onRoll"
                    @damage="onDamage"
                    @save="onSave"
                />
                <GearCard :readonly="!isAuthorized" @save="onSave" />
                <BackstoryCard :readonly="!isAuthorized" @save="onSave" />
            </div>
            <div class="d-flex flex-column gap-2 side-column">
                <CombatCard class="flex-grow-0" />
                <StatsCard
                    class="flex-grow-0"
                    :readonly="!isAuthorized"
                    @roll="onRoll"
                    @save="onSave"
                />
            </div>
        </div>
    </BContainer>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    #coc-character {
        max-width: 1200px;

        .main-column {
            min-width: 0;
        }

        .side-column {
            flex: 0 0 300px;
        }

        /* Below the large breakpoint the trackers move above the skills, where a phone can reach them. */
        @media screen and (max-width: 991px)
        {
            .body-row {
                flex-direction: column-reverse;
            }

            .side-column {
                flex-basis: auto;
            }
        }

        @media screen and (max-width: 600px)
        {
            padding: 0 !important;

            .bio-row {
                flex-wrap: wrap;

                & > div {
                    flex-basis: 100%;
                    width: 100% !important;
                }
            }
        }
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed, useTemplateRef } from 'vue';
    import { storeToRefs } from 'pinia';

    // Interfaces
    import type { Character } from '@rpgk/core';
    import type { CoCRollRequest, CoCSystemDetails } from '../../models.ts';

    // Engines
    import { type CoCSuccessLevel, isSkillCheckEarned } from '../../engines/rolls.ts';

    // Stores
    import { useCharacterStore } from '@client/lib/resource-access/stores/characters';

    // Managers
    import charMan from '@client/lib/managers/character';

    // Components
    import BioCard from './bioCard.vue';
    import CharCard from './charCard.vue';
    import CombatCard from './combatCard.vue';
    import RollsCard from './rollsBlock.vue';
    import SkillsCard from './skillsCard.vue';
    import StatsCard from './statsCard.vue';
    import WeaponsCard from './weaponsCard.vue';
    import GearCard from './gearCard.vue';
    import BackstoryCard from './backstoryCard.vue';
    import PortraitCard from '@client/components/character/charPortrait.vue';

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
    const roller = useTemplateRef('roller');

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const char = computed<Character<CoCSystemDetails>>(() => current.value as any);

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    async function onSave() : Promise<void>
    {
        await charMan.save();
    }

    function onRoll(request : CoCRollRequest) : void
    {
        window.scrollTo(0, 0);
        roller.value?.setCheck(request);
    }

    function onDamage(expression : string, name : string) : void
    {
        window.scrollTo(0, 0);
        roller.value?.rollDice(expression, name);
    }

    async function onRolled(roll : { skillName ?: string, level : CoCSuccessLevel, modifier : number }) : Promise<void>
    {
        const skill = char.value.details.skills.find((item) => item.name === roll.skillName);
        if(skill && !skill.used && isSkillCheckEarned(skill.name, roll.level, roll.modifier))
        {
            skill.used = true;
            await onSave();
        }
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
