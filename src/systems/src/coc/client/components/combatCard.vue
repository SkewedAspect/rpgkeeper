<!----------------------------------------------------------------------------------------------------------------------
  -- Combat Card
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <RpgkCard id="coc-combat-block" icon="running" title="Combat" fill>
        <div v-if="hasCharacteristics" class="d-flex gap-2">
            <BCard v-for="stat in stats" :key="stat.label" class="flex-fill" no-body>
                <div class="p-2 text-center">
                    <b class="text-nowrap">{{ stat.label }}</b>
                    <hr class="m-1">
                    <h5 class="m-0">
                        {{ stat.value }}
                    </h5>
                </div>
            </BCard>
        </div>
        <div v-else class="text-muted small">
            Move rate, damage bonus and build appear once the characteristics are filled in.
        </div>
    </RpgkCard>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed } from 'vue';
    import { storeToRefs } from 'pinia';

    // Models
    import type { Character } from '@rpgk/core';
    import type { CoCSystemDetails } from '../../models.ts';

    // Engines
    import { buildDerivedStats } from '../../engines/derivedStats.ts';

    // Stores
    import { useCharacterStore } from '@client/lib/resource-access/stores/characters';

    // Components
    import RpgkCard from '@client/components/ui/rpgkCard.vue';

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const { current } = storeToRefs(useCharacterStore());

    const char = computed<Character<CoCSystemDetails>>(() => current.value as any);
    const derived = computed(() => buildDerivedStats(char.value.details));

    const hasCharacteristics = computed(() =>
    {
        return Object.values(char.value.details.characteristics).some((value) => value > 0);
    });

    const stats = computed(() =>
    {
        const { moveRate, damageBonus, build } = derived.value;
        const isSigned = damageBonus.startsWith('-');
        const bonusLabel = isSigned ? damageBonus : `+${ damageBonus }`;

        return [
            { label: 'Move', value: `${ moveRate }` },
            { label: 'Dmg Bonus', value: damageBonus === '0' ? 'None' : bonusLabel },
            { label: 'Build', value: build > 0 ? `+${ build }` : `${ build }` },
        ];
    });
</script>

<!--------------------------------------------------------------------------------------------------------------------->
