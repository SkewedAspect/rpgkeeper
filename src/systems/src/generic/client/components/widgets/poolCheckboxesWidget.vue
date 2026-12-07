<!----------------------------------------------------------------------------------------------------------------------
  -- Pool Checkboxes Widget - A row of checkboxes for a pool stat (stress, condition tracks, ammo)
  --
  -- The checkbox COUNT comes from the pool's `max`; checking/unchecking sets the pool's `current`.
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <BFormGroup :label="stat.name">
        <div class="pool-checkboxes">
            <BFormCheckbox
                v-for="i in count"
                :key="i"
                :model-value="i <= poolValue.current"
                :disabled="readonly"
                inline
                @update:model-value="toggle(i)"
            />
        </div>
    </BFormGroup>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .pool-checkboxes {
        display: flex;
        flex-wrap: wrap;
        gap: 0.25rem;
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

    // The checkbox count is the pool's max value.
    const count = computed<number>(() => poolValue.value.max);

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function toggle(i : number) : void
    {
        if(props.readonly) { return; }

        const next = poolValue.value.current === i ? i - 1 : i;
        const clamped = Math.min(Math.max(next, min.value), poolValue.value.max);
        emit('update:modelValue', { ...poolValue.value, current: clamped });
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
