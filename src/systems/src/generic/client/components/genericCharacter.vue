<!----------------------------------------------------------------------------------------------------------------------
  -- Generic Character Sheet
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <BContainer v-if="char" id="generic-character" fluid>
        <div v-if="hasLayout" class="d-flex flex-column gap-2">
            <LayoutRenderer
                v-for="(node, index) in char.details.layout"
                :key="index"
                :node="node"
                :stats="char.details.stats"
                :values="char.details.values"
                :readonly="!isAuthorized"
                @update:value="onStatUpdate"
            />
        </div>
        <div v-else class="text-center text-muted py-5">
            <h5>No template applied</h5>
            <p>This character has no layout defined. Create a template and apply it to get started.</p>
        </div>
    </BContainer>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss">
    #generic-character {
        max-width: 1200px;
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed } from 'vue';
    import { storeToRefs } from 'pinia';

    // Interfaces
    import type { Character } from '@rpgk/core';
    import type { GenericSystemDetails } from '../../models.ts';

    // Stores
    import { useCharacterStore } from '@client/lib/resource-access/stores/characters';

    // Managers
    import charMan from '@client/lib/managers/character';

    // Components
    import LayoutRenderer from './layoutRenderer.vue';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        isAuthorized : boolean;
    }

    defineProps<Props>();

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    const { current } = storeToRefs(useCharacterStore());

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const char = computed<Character<GenericSystemDetails> | null>(() =>
    {
        return current.value as Character<GenericSystemDetails> | null;
    });

    const hasLayout = computed(() =>
    {
        return char.value && char.value.details.layout && char.value.details.layout.length > 0;
    });

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    async function onStatUpdate(statId : string, value : unknown) : Promise<void>
    {
        if(!char.value) { return; }

        char.value.details.values[statId] = value;
        await charMan.save();
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
