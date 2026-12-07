<!----------------------------------------------------------------------------------------------------------------------
  -- Number Range Widget - Horizontal gauge/slider for a single number within [config.min, config.max]
  --
  -- Shows a proportional fill plus the numeric value. When editable it exposes a range slider; readonly renders a
  -- static gauge. Bounds default to 0..100 when the stat's config omits them.
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <BFormGroup :label="stat.name">
        <div class="number-range d-flex align-items-center gap-2">
            <div class="range-gauge flex-grow-1">
                <div class="range-fill" :style="{ width: `${ percent }%` }" />
            </div>
            <span class="range-value">{{ value }}</span>
        </div>
        <BFormInput
            v-if="!readonly"
            type="range"
            class="mt-1"
            :model-value="value"
            :min="min"
            :max="max"
            @update:model-value="$emit('update:modelValue', Number($event))"
        />
    </BFormGroup>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .number-range {
        .range-gauge {
            position: relative;
            height: 1.25rem;
            border: 1px solid var(--bs-border-color, #dee2e6);
            border-radius: 0.25rem;
            background-color: var(--bs-secondary-bg, #e9ecef);
            overflow: hidden;

            .range-fill {
                position: absolute;
                inset: 0 auto 0 0;
                background-color: var(--bs-primary, #0d6efd);
                transition: width 0.15s ease-in-out;
            }
        }

        .range-value {
            min-width: 2.5rem;
            text-align: right;
            font-weight: 600;
            font-variant-numeric: tabular-nums;
        }
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed } from 'vue';

    // Models
    import type { NumberConfig, StatDefinition } from '../../../models.ts';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        stat : StatDefinition;
        modelValue : unknown;
        readonly : boolean;
    }

    const props = defineProps<Props>();
    defineEmits<{
        'update:modelValue' : [ value : unknown ]
    }>();

    //------------------------------------------------------------------------------------------------------------------
    // Computed Helpers
    //------------------------------------------------------------------------------------------------------------------

    const config = computed<NumberConfig>(() => (props.stat.config as NumberConfig) ?? {});

    const min = computed<number>(() =>
    {
        const cfgMin = Number(config.value.min);
        return Number.isFinite(cfgMin) ? cfgMin : 0;
    });

    const max = computed<number>(() =>
    {
        const cfgMax = Number(config.value.max);
        return Number.isFinite(cfgMax) ? cfgMax : 100;
    });

    const value = computed<number>(() =>
    {
        const raw = Number(props.modelValue ?? 0);
        const safe = Number.isFinite(raw) ? raw : 0;
        return Math.min(Math.max(safe, min.value), max.value);
    });

    const percent = computed<number>(() =>
    {
        const span = max.value - min.value;
        if(span <= 0) { return 0; }
        return Math.min(100, Math.max(0, ((value.value - min.value) / span) * 100));
    });
</script>

<!--------------------------------------------------------------------------------------------------------------------->
