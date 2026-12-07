<!----------------------------------------------------------------------------------------------------------------------
  -- Pool Bar Widget - Horizontal current/max progress bar for a pool stat (HP/resource bars)
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <BFormGroup :label="stat.name">
        <div class="d-flex align-items-center gap-2">
            <BButton
                v-if="!readonly"
                variant="outline-secondary"
                size="sm"
                title="Decrease"
                @click="setCurrent(poolValue.current - 1)"
            >
                <Fa icon="minus" />
            </BButton>

            <div class="pool-bar flex-grow-1">
                <div class="pool-bar-fill" :style="{ width: `${ percent }%` }" />
                <span class="pool-bar-label">{{ poolValue.current }} / {{ poolValue.max }}</span>
            </div>

            <BButton
                v-if="!readonly"
                variant="outline-secondary"
                size="sm"
                title="Increase"
                @click="setCurrent(poolValue.current + 1)"
            >
                <Fa icon="plus" />
            </BButton>

            <BFormInput
                v-if="!readonly"
                type="number"
                title="Max"
                :model-value="poolValue.max"
                :min="min"
                style="max-width: 70px;"
                @update:model-value="setMax(Number($event))"
            />
        </div>
    </BFormGroup>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .pool-bar {
        position: relative;
        height: 1.5rem;
        border: 1px solid var(--bs-border-color, #dee2e6);
        border-radius: 0.25rem;
        background-color: var(--bs-secondary-bg, #e9ecef);
        overflow: hidden;

        .pool-bar-fill {
            position: absolute;
            inset: 0 auto 0 0;
            background-color: var(--bs-primary, #0d6efd);
            transition: width 0.15s ease-in-out;
        }

        .pool-bar-label {
            position: absolute;
            inset: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 0.85rem;
            font-weight: 600;
        }
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed } from 'vue';

    // Models
    import type { PoolConfig, PoolValue, StatDefinition } from '../../../models.ts';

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
    const emit = defineEmits<{
        'update:modelValue' : [ value : unknown ]
    }>();

    //------------------------------------------------------------------------------------------------------------------
    // Computed Helpers
    //------------------------------------------------------------------------------------------------------------------

    const poolConfig = computed<PoolConfig>(() => (props.stat.config as PoolConfig) ?? {});

    const poolValue = computed<PoolValue>(() =>
    {
        const val = props.modelValue as PoolValue | undefined;
        return val ?? { current: 0, max: 0 };
    });

    const min = computed<number>(() =>
    {
        const cfgMin = Number(poolConfig.value.min);
        return Number.isFinite(cfgMin) ? cfgMin : 0;
    });

    const percent = computed<number>(() =>
    {
        const { current, max } = poolValue.value;
        if(max <= 0) { return 0; }
        return Math.min(100, Math.max(0, (current / max) * 100));
    });

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function setCurrent(value : number) : void
    {
        const clamped = Math.min(Math.max(value, min.value), poolValue.value.max);
        emit('update:modelValue', { ...poolValue.value, current: clamped });
    }

    function setMax(value : number) : void
    {
        emit('update:modelValue', { ...poolValue.value, max: value });
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
