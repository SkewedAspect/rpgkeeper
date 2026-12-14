<!----------------------------------------------------------------------------------------------------------------------
  -- CoC Character Sheet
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
                <CharacteristicsCard :readonly="!isAuthorized" @roll="onRoll" @save="onSave" />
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
    import { useTemplateRef } from 'vue';

    // Interfaces
    import type { CoCRollRequest } from '../../models.ts';

    // Engines
    import { type CoCSuccessLevel, isSkillCheckEarned } from '../../engines/rolls.ts';

    // Managers
    import charMan from '@client/lib/managers/character';

    // Composables
    import { useCoCCharacter } from '../composables/character.ts';

    // Components
    import BioCard from './bioCard.vue';
    import CharacteristicsCard from './characteristicsCard.vue';
    import CombatCard from './combatCard.vue';
    import RollsCard from './rollsCard.vue';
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

    const roller = useTemplateRef('roller');

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const char = useCoCCharacter();

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    async function onSave() : Promise<void>
    {
        await charMan.save();
    }

    // The roller is at the top of a wide page but a card or two down a narrow one, so it is the card that gets
    // scrolled to and not the top of the page.
    function showRoller() : void
    {
        const rollerElem : unknown = roller.value?.$el;
        if(rollerElem instanceof HTMLElement)
        {
            rollerElem.scrollIntoView({ block: 'center' });
        }
    }

    function onRoll(request : CoCRollRequest) : void
    {
        showRoller();
        roller.value?.setCheck(request);
    }

    function onDamage(expression : string, name : string) : void
    {
        showRoller();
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
