<!----------------------------------------------------------------------------------------------------------------------
  -- Pool Dots Widget - Spendable filled/empty icons for a pool stat (VtM Willpower/Blood, EotE-style tracks)
  --
  -- The dot COUNT comes from the pool's `max`; clicking a dot sets the pool's `current`. Filled and empty positions are
  -- rendered from two fully independent Font Awesome icon specs (`display.fullIcon` and `display.emptyIcon`), so the two
  -- glyphs need not share a name or even a style family. An optional `display.fixedWidth` flag enables FontAwesome's
  -- fixed-width rendering for clean column alignment. Defaults to a solid/outline circle pair.
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <BFormGroup :label="stat.name">
        <div class="pool-dots" :class="{ readonly }">
            <Fa
                v-for="i in count"
                :key="i"
                class="dot"
                :class="{ filled: i <= poolValue.current }"
                :icon="parseIcon(i <= poolValue.current ? fullIcon : emptyIcon)"
                :fixed-width="fixedWidth"
                @click="toggle(i)"
            />
        </div>
    </BFormGroup>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .pool-dots {
        display: flex;
        flex-wrap: wrap;
        gap: 0.25rem;
        font-size: 1.25rem;
        line-height: 1;

        &:not(.readonly) .dot {
            cursor: pointer;
        }

        .dot {
            user-select: none;
            color: var(--bs-secondary, #6c757d);
            opacity: 0.5;

            &.filled {
                color: var(--bs-primary, #0d6efd);
                opacity: 1;
            }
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
    // Icon Parsing
    //------------------------------------------------------------------------------------------------------------------

    function normalizeStyle(token : string) : string
    {
        switch (token)
        {
            case 'solid':
            case 'fa-solid':
            case 'fas':
                return 'fas';
            case 'regular':
            case 'fa-regular':
            case 'far':
                return 'far';
            case 'brands':
            case 'fa-brands':
            case 'fab':
                return 'fab';
            default:
                return 'fas';
        }
    }

    // Turn a user-typed icon spec (e.g. 'fas circle', 'far diamond', 'skull', 'fab github', 'fa-solid fa-star') into a
    // [ prefix, name ] tuple that <Fa> understands. Unknown styles fall back to the solid family.
    function parseIcon(spec : string) : [ string, string ]
    {
        const tokens = spec.trim()
            .split(/\s+/)
            .filter(Boolean);

        let style = 'fas';
        let name = '';

        if(tokens.length >= 2)
        {
            style = normalizeStyle(tokens[0]);
            name = tokens[1];
        }
        else if(tokens.length === 1)
        {
            name = tokens[0];
        }

        return [ style, name.replace(/^fa-/, '') ];
    }

    //------------------------------------------------------------------------------------------------------------------
    // Computed Helpers
    //------------------------------------------------------------------------------------------------------------------

    const poolConfig = computed<PoolConfig>(() => (props.stat.config as PoolConfig) ?? {});

    const poolValue = computed<PoolValue>(() =>
    {
        const val = props.modelValue as PoolValue | undefined;
        return val ?? { current: 0, max: 0 };
    });

    const fullIcon = computed<string>(() => (props.stat.display.fullIcon as string | undefined) ?? 'fas circle');

    const emptyIcon = computed<string>(() => (props.stat.display.emptyIcon as string | undefined) ?? 'far circle');

    const fixedWidth = computed<boolean>(() => props.stat.display.fixedWidth === true);

    const min = computed<number>(() =>
    {
        const cfgMin = Number(poolConfig.value.min);
        return Number.isFinite(cfgMin) ? cfgMin : 0;
    });

    // The dot count is the pool's max value.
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
