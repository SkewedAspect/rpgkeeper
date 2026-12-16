<!----------------------------------------------------------------------------------------------------------------------
  -- Rolls Card
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <RpgkCard id="coc-rolls-block" icon="dice" title="Rolls" fill>
        <!-- Check -->
        <div class="d-flex gap-2">
            <BInputGroup class="flex-fill flex-nowrap">
                <BInputGroupText class="check-name">
                    <span class="text-truncate">{{ checkName ?? 'Target' }}</span>
                </BInputGroupText>
                <BFormInput
                    id="coc-roll-target"
                    :model-value="checkTarget"
                    type="number"
                    min="0"
                    max="999"
                    step="1"
                    placeholder="1 - 100"
                    autocomplete="off"
                    aria-label="Target value"
                    :disabled="readonly"
                    @update:model-value="onTargetEdited"
                    @keyup.enter="rollCheck()"
                />
            </BInputGroup>
            <BButton
                id="coc-roll-check-btn"
                variant="primary"
                class="text-nowrap"
                :disabled="readonly || !hasTarget"
                @click="rollCheck()"
            >
                <Fa icon="dice" />
                Roll
            </BButton>
        </div>
        <div class="extra-dice d-flex align-items-center gap-2 mt-1">
            <BButton
                id="coc-penalty-die-btn"
                size="sm"
                variant="outline-secondary"
                class="text-nowrap"
                title="Penalty die: roll an extra tens die and keep the worst"
                :disabled="readonly || modifier <= -MAX_ROLL_MODIFIER"
                @click="modifier -= 1"
            >
                <Fa icon="minus" />
                Penalty
            </BButton>
            <div class="extra-dice-label flex-fill text-center small" :class="modifierClass" aria-live="polite">
                {{ modifierLabel }}
            </div>
            <BButton
                id="coc-bonus-die-btn"
                size="sm"
                variant="outline-secondary"
                class="text-nowrap"
                title="Bonus die: roll an extra tens die and keep the best"
                :disabled="readonly || modifier >= MAX_ROLL_MODIFIER"
                @click="modifier += 1"
            >
                Bonus
                <Fa icon="plus" />
            </BButton>
        </div>

        <hr class="my-2">

        <!-- Roll History -->
        <div class="roll-history flex-fill mb-2 overflow-auto">
            <div v-if="history.length === 0" class="text-muted small">
                Click a skill, a characteristic, a weapon or a stat to roll against it, or type a target.
            </div>
            <div v-for="entry in history" :key="entry.id" class="roll-entry d-flex align-items-center gap-2">
                <h4 class="roll-result m-0 text-center">
                    {{ entry.result }}
                </h4>
                <div class="flex-fill">
                    <div>
                        <BBadge v-if="entry.level" :variant="LEVEL_VARIANTS[entry.level]">
                            {{ LEVEL_LABELS[entry.level] }}
                        </BBadge>
                        <span :class="{ 'ms-1': entry.level }">{{ entry.name }}</span>
                    </div>
                    <div class="text-muted small">
                        {{ entry.detail }}
                    </div>
                </div>
            </div>
        </div>

        <!-- Other Dice -->
        <div class="d-flex gap-2">
            <BInputGroup class="flex-fill">
                <BFormInput
                    v-model="diceExpression"
                    placeholder="Other dice, like 1d6 + 2"
                    autocomplete="off"
                    aria-label="Dice to roll"
                    :disabled="readonly"
                    @keyup.enter="rollDice(diceExpression)"
                />
                <BButton
                    variant="outline-secondary"
                    aria-label="Roll these dice"
                    :disabled="readonly || !diceExpression.trim()"
                    @click="rollDice(diceExpression)"
                >
                    <Fa icon="dice-d6" />
                </BButton>
            </BInputGroup>
            <BButton class="text-nowrap" :disabled="readonly || history.length === 0" @click="clearRolls()">
                <Fa icon="times" />
                Clear
            </BButton>
        </div>
    </RpgkCard>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    #coc-rolls-block {
        :deep(.card-body) {
            display: flex;
            flex-direction: column;
        }

        /* Long skill names give way to the number, which is the part that has to stay readable. */
        .check-name {
            min-width: 0;
            max-width: 65%;
        }

        /* The history takes whatever height the card has left and scrolls inside it, so a long session
           doesn't stretch the top row of the sheet. */
        .roll-history {
            height: 0;
            min-height: 6rem;
        }

        .roll-entry {
            padding: 0.25rem 0;

            &:not(:last-child) {
                border-bottom: 1px solid var(--bs-border-color);
            }

            .roll-result {
                flex: 0 0 3rem;
            }
        }
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed, ref } from 'vue';

    // Models
    import type { BaseColorVariant } from 'bootstrap-vue-next';
    import type { CoCRollRequest } from '../../models.ts';

    // Engines
    import {
        type CoCPercentileRoll,
        type CoCSuccessLevel,
        MAX_ROLL_MODIFIER,
        SuccessLevel,
        getSuccessLevel,
        rollPercentile,
    } from '../../engines/rolls.ts';

    // Utils
    import diceUtil from '@client/lib/utils/dice';
    import { parseInteger } from '@client/lib/utils/misc';

    // Components
    import RpgkCard from '@client/components/ui/rpgkCard.vue';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    interface HistoryEntry
    {
        id : number;
        result : number | string;
        name : string;
        detail : string;
        level ?: CoCSuccessLevel;
    }

    interface RolledPayload
    {
        skillName ?: string;
        level : CoCSuccessLevel;
        modifier : number;
    }

    interface Props
    {
        readonly : boolean;
    }

    const props = defineProps<Props>();

    type Events = (e : 'rolled', payload : RolledPayload) => void;

    const emit = defineEmits<Events>();

    //------------------------------------------------------------------------------------------------------------------
    // Constants
    //------------------------------------------------------------------------------------------------------------------

    const MAX_HISTORY = 50;
    const DICE_GROUP_PATTERN = /\{ ([^{}:]+): \[ ([^\]]*) \] \}/g;

    const LEVEL_LABELS : Record<CoCSuccessLevel, string> = {
        [SuccessLevel.FUMBLE]: 'Fumble',
        [SuccessLevel.FAILURE]: 'Failure',
        [SuccessLevel.REGULAR]: 'Success',
        [SuccessLevel.HARD]: 'Hard Success',
        [SuccessLevel.EXTREME]: 'Extreme Success',
        [SuccessLevel.CRITICAL]: 'Critical',
    };

    const LEVEL_VARIANTS : Record<CoCSuccessLevel, keyof BaseColorVariant> = {
        [SuccessLevel.FUMBLE]: 'danger',
        [SuccessLevel.FAILURE]: 'secondary',
        [SuccessLevel.REGULAR]: 'success',
        [SuccessLevel.HARD]: 'success',
        [SuccessLevel.EXTREME]: 'info',
        [SuccessLevel.CRITICAL]: 'warning',
    };

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    // The name and skill are only ever set from the sheet. A target typed by hand has neither.
    const checkName = ref<string | undefined>(undefined);
    const checkTarget = ref<number | string | undefined>(undefined);
    const checkSkillName = ref<string | undefined>(undefined);
    const modifier = ref(0);

    const diceExpression = ref('');
    const history = ref<HistoryEntry[]>([]);

    let nextEntryID = 0;

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const readonly = computed(() => props.readonly);
    const hasTarget = computed(() => parseInteger(checkTarget.value) !== null);

    const modifierLabel = computed(() =>
    {
        const count = Math.abs(modifier.value);
        if(count === 0)
        {
            return 'Normal roll';
        }

        const dice = count === 1 ? 'die' : 'dice';
        return modifier.value > 0
            ? `${ count } bonus ${ dice }, keeping the best tens`
            : `${ count } penalty ${ dice }, keeping the worst tens`;
    });

    const modifierClass = computed(() =>
    {
        if(modifier.value === 0)
        {
            return 'text-muted';
        }

        return modifier.value > 0 ? 'text-success' : 'text-danger';
    });

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function addEntry(entry : Omit<HistoryEntry, 'id'>) : void
    {
        history.value.unshift({ ...entry, id: nextEntryID });
        history.value.splice(MAX_HISTORY);
        nextEntryID += 1;
    }

    function formatCheckDetail(roll : CoCPercentileRoll, target : number, diceModifier : number) : string
    {
        const thresholds = `${ target } / ${ Math.floor(target / 2) } / ${ Math.floor(target / 5) }`;
        if(diceModifier === 0)
        {
            return `vs ${ thresholds }`;
        }

        const kind = diceModifier > 0 ? 'bonus' : 'penalty';
        const tens = roll.tens.map((die) => `${ die }0`).join(', ');
        return `vs ${ thresholds } · ${ Math.abs(diceModifier) } ${ kind } · tens ${ tens }`;
    }

    /** Line up a roll from the sheet. Nothing is thrown until the player has had the chance to add dice. */
    function setCheck(request : CoCRollRequest) : void
    {
        checkName.value = request.name;
        checkTarget.value = request.target;
        checkSkillName.value = request.skillName;
        modifier.value = 0;
    }

    function onTargetEdited(value : number | string | null | undefined) : void
    {
        checkTarget.value = value ?? undefined;

        // A different number is a different roll, so it stops being the skill's and can't earn it a check.
        checkName.value = undefined;
        checkSkillName.value = undefined;
    }

    function rollCheck() : void
    {
        const target = parseInteger(checkTarget.value);
        if(props.readonly || target === null)
        {
            return;
        }

        const roll = rollPercentile(modifier.value);
        const level = getSuccessLevel(roll.result, target);

        addEntry({
            result: roll.result,
            name: checkName.value ?? 'Roll',
            detail: formatCheckDetail(roll, target, modifier.value),
            level,
        });

        emit('rolled', { skillName: checkSkillName.value, level, modifier: modifier.value });
    }

    // The dice library writes each group of dice as `{ 2d6: [ 3, 5 ] }`, which reads better as `2d6 [3, 5]`.
    function formatDiceDetail(rendered : string) : string
    {
        return rendered.replace(DICE_GROUP_PATTERN, '$1 [$2]');
    }

    function rollDice(expression : string, name ?: string) : void
    {
        const diceText = expression.trim();
        if(props.readonly || !diceText)
        {
            return;
        }

        try
        {
            const roll = diceUtil.roll(diceText);
            addEntry({ result: roll.value, name: name ?? diceText, detail: formatDiceDetail(roll.render()) });
        }
        catch
        {
            addEntry({ result: '?', name: name ?? diceText, detail: `Could not roll "${ diceText }"` });
        }
    }

    function clearRolls() : void
    {
        history.value = [];
    }

    //------------------------------------------------------------------------------------------------------------------

    defineExpose({ setCheck, rollDice, clearRolls });
</script>

<!--------------------------------------------------------------------------------------------------------------------->
