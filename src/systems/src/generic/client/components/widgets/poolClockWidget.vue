<!----------------------------------------------------------------------------------------------------------------------
  -- Pool Clock Widget - A segmented progress clock for a pool stat (Blades/PbtA progress clocks)
  --
  -- The segment COUNT comes from the pool's `max`; clicking a wedge sets the pool's `current`.
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <BFormGroup :label="stat.name">
        <svg
            class="clock"
            :class="{ readonly }"
            :width="SIZE"
            :height="SIZE"
            viewBox="0 0 64 64"
        >
            <path
                v-for="i in count"
                :key="i"
                :d="wedgePath(i - 1)"
                class="wedge"
                :class="{ filled: (i - 1) < poolValue.current }"
                @click="toggle(i)"
            />
        </svg>
    </BFormGroup>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .clock {
        .wedge {
            fill: transparent;
            stroke: var(--bs-secondary, #6c757d);
            stroke-width: 1;

            &.filled {
                fill: var(--bs-primary, #0d6efd);
            }
        }

        &:not(.readonly) .wedge {
            cursor: pointer;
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
    // Constants
    //------------------------------------------------------------------------------------------------------------------

    const SIZE = 64;
    const CENTER = 32;
    const RADIUS = 30;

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

    // The wedge count is the pool's max value.
    const count = computed<number>(() => poolValue.value.max);

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    // Builds the SVG path for the wedge at the given zero-based index, sweeping clockwise from 12 o'clock.
    function wedgePath(index : number) : string
    {
        const total = count.value || 1;
        const start = ((index / total) * 2 * Math.PI) - (Math.PI / 2);
        const end = (((index + 1) / total) * 2 * Math.PI) - (Math.PI / 2);

        const x1 = CENTER + (RADIUS * Math.cos(start));
        const y1 = CENTER + (RADIUS * Math.sin(start));
        const x2 = CENTER + (RADIUS * Math.cos(end));
        const y2 = CENTER + (RADIUS * Math.sin(end));

        const largeArc = (end - start) > Math.PI ? 1 : 0;

        const arc = `A ${ RADIUS } ${ RADIUS } 0 ${ largeArc } 1 ${ x2 } ${ y2 }`;
        return `M ${ CENTER } ${ CENTER } L ${ x1 } ${ y1 } ${ arc } Z`;
    }

    function toggle(i : number) : void
    {
        if(props.readonly) { return; }

        const next = poolValue.value.current === i ? i - 1 : i;
        const clamped = Math.min(Math.max(next, min.value), poolValue.value.max);
        emit('update:modelValue', { ...poolValue.value, current: clamped });
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
