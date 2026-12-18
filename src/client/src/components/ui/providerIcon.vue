<!----------------------------------------------------------------------------------------------------------------------
  -- Sign-in Provider Icon
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <GoogleLogo v-if="provider === 'google'" />
    <Fa v-else :icon="icon" />
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed } from 'vue';

    // Models
    import { PASSWORD_METHOD_ID } from '@rpgk/core';

    // Components
    import GoogleLogo from './googleLogo.vue';

    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        provider : string;
    }

    const props = defineProps<Props>();

    const BRAND_ICONS : Record<string, string> = {
        discord: 'discord',
    };

    //------------------------------------------------------------------------------------------------------------------

    const icon = computed(() =>
    {
        if(props.provider === PASSWORD_METHOD_ID) { return 'lock'; }

        const brand = BRAND_ICONS[props.provider];
        return brand ? [ 'fab', brand ] : 'sign-in';
    });
</script>

<!--------------------------------------------------------------------------------------------------------------------->
