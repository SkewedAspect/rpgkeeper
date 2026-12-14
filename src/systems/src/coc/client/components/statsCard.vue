<!----------------------------------------------------------------------------------------------------------------------
  -- Stats Card Component
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <RpgkCard id="coc-stats-block" :class="{ readonly: readonly }" fill>
        <!-- Header -->
        <template #header>
            <div class="d-flex">
                <h5 class="align-items-center d-flex text-nowrap m-0 me-2 flex-grow-0 flex-shrink-0 w-auto">
                    <Fa class="me-1" icon="heartbeat" />
                    <span class="d-none d-md-inline">Stats</span>
                </h5>
                <div v-if="!readonly" class="ms-auto">
                    <BButton size="sm" style="margin-bottom: 1px;" @click="openEditModal()">
                        <Fa icon="edit" fixed-width />
                        <span class="d-none d-md-inline">Edit</span>
                    </BButton>
                </div>
            </div>
        </template>

        <template v-for="(group, index) in groups" :key="group.key">
            <hr v-if="index > 0" class="mt-2 mb-2">

            <!-- Tiles -->
            <div class="d-flex gap-2">
                <BCard
                    v-for="tracker in group.trackers"
                    :id="`coc-${ tracker.key }-tracker`"
                    :key="tracker.key"
                    class="flex-fill w-50"
                    no-body
                >
                    <component
                        :is="tracker.rollable && !readonly ? 'button' : 'div'"
                        class="tracker-tile p-2 text-center"
                        :type="tracker.rollable && !readonly ? 'button' : undefined"
                        :title="tracker.rollable && !readonly ? `Roll ${ tracker.label }` : undefined"
                        @click="onRoll(tracker)"
                    >
                        <b>
                            <Fa v-if="tracker.rollable && !readonly" icon="dice" size="xs" class="text-muted" />
                            {{ tracker.label }}
                        </b>
                        <hr class="m-1">
                        <h5 class="m-0">
                            <span :class="tracker.textClass">{{ tracker.value }}</span>
                            /
                            <small class="text-muted">{{ tracker.max }}</small>
                        </h5>
                    </component>
                </BCard>
            </div>

            <!-- Amounts -->
            <template v-if="!readonly">
                <BInputGroup v-for="tracker in group.trackers" :key="tracker.key" class="mt-1 flex-nowrap">
                    <BFormInput
                        v-model.number="amounts[tracker.key]"
                        type="number"
                        min="0"
                        step="1"
                        :placeholder="tracker.label"
                        autocomplete="off"
                        :aria-label="`${ tracker.label } amount`"
                    />
                    <template #append>
                        <BButton
                            variant="outline-secondary"
                            :title="tracker.loseTitle"
                            :aria-label="tracker.loseTitle"
                            @click="lose(tracker.key)"
                        >
                            <Fa icon="minus" fixed-width />
                        </BButton>
                        <BButton
                            variant="outline-secondary"
                            :title="tracker.gainTitle"
                            :aria-label="tracker.gainTitle"
                            @click="gain(tracker.key)"
                        >
                            <Fa icon="plus" fixed-width />
                        </BButton>
                    </template>
                </BInputGroup>
            </template>

            <!-- Conditions -->
            <BButtonGroup class="w-100 mt-2">
                <BButton
                    v-for="condition in group.conditions"
                    :key="condition.key"
                    :title="condition.title"
                    :pressed="details.status[condition.key]"
                    :variant="details.status[condition.key] ? condition.variant : 'outline-secondary'"
                    size="sm"
                    :disabled="readonly"
                    @click="toggleCondition(condition.key)"
                >
                    {{ condition.label }}
                </BButton>
            </BButtonGroup>
        </template>

        <!-- Edit Modal -->
        <EditStatsModal ref="editModal" @save="onEditSave" />
    </RpgkCard>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    #coc-stats-block {
        .tracker-tile {
            display: block;
            width: 100%;
            border: none;
            border-radius: inherit;
            background: none;
            color: inherit;
        }

        button.tracker-tile:hover, button.tracker-tile:focus-visible {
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
    import type { CoCRollRequest, CoCStatus, CoCSystemDetails, CoCTrackedStats } from '../../models.ts';

    // Engines
    import { applyDamage, buildDerivedStats } from '../../engines/derivedStats.ts';

    // Stores
    import { useCharacterStore } from '@client/lib/resource-access/stores/characters';

    // Utils
    import { parseInteger } from '@client/lib/utils/misc';

    // Components
    import RpgkCard from '@client/components/ui/rpgkCard.vue';
    import EditStatsModal from './modals/editStatsModal.vue';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    type TrackerKey = keyof CoCTrackedStats;

    interface Tracker
    {
        key : TrackerKey;
        label : string;
        value : number;
        max : number;
        textClass : string | undefined;
        rollable : boolean;
        loseTitle : string;
        gainTitle : string;
    }

    interface Condition
    {
        key : keyof CoCStatus;
        label : string;
        title : string;
        variant : 'warning' | 'danger';
    }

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

    const healthConditions : Condition[] = [
        { key: 'majorWound', label: 'Major Wnd.', title: 'Major Wound', variant: 'warning' },
        { key: 'unconscious', label: 'Uncon.', title: 'Unconscious', variant: 'danger' },
        { key: 'dying', label: 'Dying', title: 'Dying', variant: 'danger' },
    ];

    const sanityConditions : Condition[] = [
        { key: 'temporaryInsanity', label: 'Temp. Insane', title: 'Temporary Insanity', variant: 'warning' },
        { key: 'indefiniteInsanity', label: 'Indef. Insane', title: 'Indefinite Insanity', variant: 'danger' },
    ];

    const { current } = storeToRefs(useCharacterStore());
    const editModal = ref<InstanceType<typeof EditStatsModal> | null>(null);

    const amounts = ref<Record<TrackerKey, number | string | undefined>>({
        hitPoints: undefined,
        magicPoints: undefined,
        sanity: undefined,
        luck: undefined,
    });

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const readonly = computed(() => props.readonly);
    const char = computed<Character<CoCSystemDetails>>(() => current.value as any);
    const details = computed(() => char.value.details);
    const derived = computed(() => buildDerivedStats(details.value));

    const hasCharacteristics = computed(() =>
    {
        return Object.values(details.value.characteristics).some((value) => value > 0);
    });

    const trackers = computed<Tracker[]>(() =>
    {
        const { hitPoints, magicPoints, sanity, luck } = details.value;
        const { maxHitPoints, maxMagicPoints, maxSanity, maxLuck } = derived.value;

        // Half of maximum is the size of hit that makes a major wound, so it is where hit points start to worry.
        let hitPointsClass = hitPoints <= Math.floor(maxHitPoints / 2) ? 'text-warning' : undefined;
        if(hitPoints <= 0)
        {
            hitPointsClass = 'text-danger';
        }

        return [
            {
                key: 'hitPoints',
                rollable: false,
                label: 'Hit Points',
                value: hitPoints,
                max: maxHitPoints,
                textClass: hasCharacteristics.value ? hitPointsClass : undefined,
                loseTitle: 'Take damage from a single hit',
                gainTitle: 'Heal hit points',
            },
            {
                key: 'magicPoints',
                rollable: false,
                label: 'Magic Points',
                value: magicPoints,
                max: maxMagicPoints,
                textClass: undefined,
                loseTitle: 'Spend magic points',
                gainTitle: 'Regain magic points',
            },
            {
                key: 'sanity',
                rollable: true,
                label: 'Sanity',
                value: sanity,
                max: maxSanity,
                textClass: hasCharacteristics.value && sanity <= 0 ? 'text-danger' : undefined,
                loseTitle: 'Lose sanity',
                gainTitle: 'Regain sanity',
            },
            {
                key: 'luck',
                rollable: true,
                label: 'Luck',
                value: luck.value,
                max: maxLuck,
                textClass: undefined,
                loseTitle: 'Spend luck',
                gainTitle: 'Regain luck',
            },
        ];
    });

    const groups = computed(() =>
    {
        const [ hitPoints, magicPoints, sanity, luck ] = trackers.value;

        return [
            { key: 'health', trackers: [ hitPoints, magicPoints ], conditions: healthConditions },
            { key: 'mind', trackers: [ sanity, luck ], conditions: sanityConditions },
        ];
    });

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function onRoll(tracker : Tracker) : void
    {
        if(tracker.rollable && !props.readonly)
        {
            const request : CoCRollRequest = { name: tracker.label, target: tracker.value };
            emit('roll', request);
        }
    }

    function openEditModal() : void
    {
        editModal.value?.show(char.value);
    }

    function onEditSave(stats : CoCTrackedStats) : void
    {
        details.value.hitPoints = stats.hitPoints;
        details.value.magicPoints = stats.magicPoints;
        details.value.sanity = stats.sanity;
        details.value.luck = stats.luck;

        emit('save');
    }

    function getTracker(key : TrackerKey) : Tracker | undefined
    {
        return trackers.value.find((tracker) => tracker.key === key);
    }

    function setValue(key : TrackerKey, value : number) : void
    {
        if(key === 'luck')
        {
            details.value.luck.value = value;
        }
        else
        {
            details.value[key] = value;
        }
    }

    // Reads and clears the amount typed for a tracker. An empty or zero amount changes nothing.
    function takeAmount(key : TrackerKey) : number
    {
        const amount = Math.max(0, parseInteger(amounts.value[key]) ?? 0);
        amounts.value[key] = undefined;

        return amount;
    }

    function lose(key : TrackerKey) : void
    {
        const tracker = getTracker(key);
        const amount = takeAmount(key);
        if(!tracker || amount === 0)
        {
            return;
        }

        if(key === 'hitPoints')
        {
            const result = applyDamage(tracker.value, details.value.status, amount, tracker.max);
            details.value.hitPoints = result.hitPoints;
            details.value.status = result.status;
        }
        else
        {
            setValue(key, Math.max(0, tracker.value - amount));
        }

        emit('save');
    }

    function gain(key : TrackerKey) : void
    {
        const tracker = getTracker(key);
        const amount = takeAmount(key);
        if(!tracker || amount === 0)
        {
            return;
        }

        // A value already over its maximum (set by hand in the edit modal) is left where it is, not pulled down.
        setValue(key, Math.max(tracker.value, Math.min(tracker.max, tracker.value + amount)));
        emit('save');
    }

    function toggleCondition(key : keyof CoCStatus) : void
    {
        details.value.status[key] = !details.value.status[key];
        emit('save');
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
