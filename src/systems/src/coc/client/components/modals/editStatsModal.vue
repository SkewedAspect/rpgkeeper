<!----------------------------------------------------------------------------------------------------------------------
  -- EditStatsModal
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div class="edit-stats-modal">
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
                    Edit Stats
                    <CloseButton class="float-end" @click="cancel" />
                </h5>
            </template>

            <!-- Modal Content -->
            <div class="d-flex align-items-center gap-2 mb-2">
                <span class="text-muted small flex-fill">
                    Current values only. Maximums, move rate, damage bonus and build follow from the characteristics.
                </span>
                <BButton
                    id="coc-fill-stats-btn"
                    v-b-tooltip.hover
                    variant="outline-secondary"
                    size="sm"
                    class="text-nowrap"
                    title="Full hit points and magic points, and sanity equal to POW"
                    @click="fillStartingStats"
                >
                    <Fa icon="sync" />
                    Starting values
                </BButton>
            </div>
            <div class="d-flex gap-2">
                <BFormGroup
                    label="Hit Points"
                    label-class="fw-bold"
                    label-for="hp-value-input"
                    class="flex-fill"
                >
                    <BFormInput
                        id="hp-value-input"
                        v-model.number="hitPoints"
                        type="number"
                        step="1"
                        min="0"
                        max="999"
                    />
                </BFormGroup>
                <BFormGroup
                    label="Magic Points"
                    label-class="fw-bold"
                    label-for="mp-value-input"
                    class="flex-fill"
                >
                    <BFormInput
                        id="mp-value-input"
                        v-model.number="magicPoints"
                        type="number"
                        step="1"
                        min="0"
                        max="999"
                    />
                </BFormGroup>
                <BFormGroup
                    label="Sanity"
                    label-class="fw-bold"
                    label-for="sanity-value-input"
                    class="flex-fill"
                >
                    <BFormInput
                        id="sanity-value-input"
                        v-model.number="sanity"
                        type="number"
                        step="1"
                        min="0"
                        max="99"
                    />
                </BFormGroup>
            </div>
            <div class="d-flex gap-2 mt-2">
                <BFormGroup
                    label="Luck"
                    label-class="fw-bold"
                    label-for="luck-value-input"
                    class="flex-fill"
                >
                    <BFormInput
                        id="luck-value-input"
                        v-model.number="luck.value"
                        type="number"
                        step="1"
                        min="0"
                        max="99"
                    />
                </BFormGroup>
                <BFormGroup
                    label="Starting Luck"
                    label-class="fw-bold"
                    label-for="luck-starting-input"
                    class="flex-fill"
                >
                    <BFormInput
                        id="luck-starting-input"
                        v-model.number="luck.starting"
                        type="number"
                        step="1"
                        min="0"
                        max="99"
                    />
                </BFormGroup>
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
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { ref } from 'vue';

    // Models
    import type { Character } from '@rpgk/core';
    import type { CoCCharacteristics, CoCLuck, CoCSystemDetails, CoCTrackedStats } from '../../../models.ts';

    // Engines
    import { buildStartingStats } from '../../../engines/derivedStats.ts';

    // Utils
    import { parseInteger } from '@client/lib/utils/misc';

    // Components
    import { BModal } from 'bootstrap-vue-next';
    import CloseButton from '@client/components/ui/closeButton.vue';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    type Events = (e : 'save', stats : CoCTrackedStats) => void;

    const emit = defineEmits<Events>();

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    const hitPoints = ref(0);
    const magicPoints = ref(0);
    const sanity = ref(0);
    const luck = ref<CoCLuck>({ value: 0, starting: 0 });
    const characteristics = ref<CoCCharacteristics | null>(null);

    const innerModal = ref<InstanceType<typeof BModal> | null>(null);

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function show(char : Character<CoCSystemDetails>) : void
    {
        hitPoints.value = char.details.hitPoints;
        magicPoints.value = char.details.magicPoints;
        sanity.value = char.details.sanity;
        luck.value = { ...char.details.luck };
        characteristics.value = char.details.characteristics;

        innerModal.value?.show();
    }

    function hide() : void
    {
        innerModal.value?.hide();
    }

    function fillStartingStats() : void
    {
        if(characteristics.value)
        {
            const starting = buildStartingStats(characteristics.value);
            hitPoints.value = starting.hitPoints;
            magicPoints.value = starting.magicPoints;
            sanity.value = starting.sanity;
        }
    }

    // The inputs' own minimum only stops the spinner, not a typed minus sign.
    function parseTrackerValue(value : unknown) : number
    {
        return Math.max(0, parseInteger(value) ?? 0);
    }

    function onSave() : void
    {
        emit('save', {
            hitPoints: parseTrackerValue(hitPoints.value),
            magicPoints: parseTrackerValue(magicPoints.value),
            sanity: parseTrackerValue(sanity.value),
            luck: {
                value: parseTrackerValue(luck.value.value),
                starting: parseTrackerValue(luck.value.starting),
            },
        });
    }

    function onCancel() : void
    {
        hitPoints.value = 0;
        magicPoints.value = 0;
        sanity.value = 0;
        luck.value = { value: 0, starting: 0 };
    }

    //------------------------------------------------------------------------------------------------------------------

    defineExpose({ show, hide });
</script>

<!--------------------------------------------------------------------------------------------------------------------->
