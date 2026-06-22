<!----------------------------------------------------------------------------------------------------------------------
  -- Character Portrait
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <BImg
        id="portrait"
        class="shadow-sm"
        :class="portraitClass"
        :src="url"
        :style="{ 'background-color': color }"
        thumbnail
    />
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss">
    #portrait {
        flex: 0 1 auto;
        min-width: 100px;
        min-height: 100px;
        max-width: 100px;
        overflow: hidden;

        object-fit: cover;
        object-position: center top;

        // Auto-sizing
        @media(min-width: 960px)
        {
            min-width: 200px;
            max-width: 200px;
        }

        @media(min-width: 1140px)
        {
            min-width: 300px;
            max-width: 300px;
        }

        // Fixed Sizing
        &.portrait-sm {
            min-width: 100px !important;
            max-width: 100px !important;
        }

        &.portrait-md {
            min-width: 200px !important;
            max-width: 200px !important;

            @media(max-width: 959px)
            {
                min-width: 100px !important;
                max-width: 100px !important;
            }
        }

        // Fill the containing column instead of a fixed size — for generic-system layouts where the portrait
        // sits in a proportional column and a fixed min-width would overflow and swallow the row gap.
        &.portrait-fluid {
            min-width: 0;
            max-width: 100%;
            width: 100%;
        }
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    //------------------------------------------------------------------------------------------------------------------

    import { computed } from 'vue';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        src ?: string;
        color ?: string;
        size ?: string;
    }

    const props = withDefaults(defineProps<Props>(), {
        src: '/images/portraitPlaceholder.png',
        color: '#ffffff',
        size: 'auto',
    });

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const portraitClass = computed<string>(() => `portrait-${ props.size }`);
    const url = computed<string>(() => props.src || '/images/portraitPlaceholder.png');
</script>

<!--------------------------------------------------------------------------------------------------------------------->
