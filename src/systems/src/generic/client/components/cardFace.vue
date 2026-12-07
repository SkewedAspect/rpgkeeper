<!----------------------------------------------------------------------------------------------------------------------
  -- Card Face - Shared framed stat-card chrome (label + divider + big value slot)
  --
  -- Pure presentation: a bordered, centered card with the label positioned above or below a divider and the value
  -- rendered through the default slot. When `clickable`, the face shows a hover pencil affordance and emits `edit` on
  -- click so the parent can open its edit modal. The card OWNS its display; it does not delegate to other widgets.
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div class="card stat-card-face" :class="{ clickable }" @click="onClick">
        <div class="card-body">
            <Fa v-if="clickable" icon="pencil" class="stat-card-edit text-muted" />

            <template v-if="labelPosition === 'bottom'">
                <div class="stat-card-value">
                    <slot />
                </div>
                <hr class="stat-card-divider">
                <div class="stat-card-label">
                    {{ label }}
                </div>
            </template>
            <template v-else>
                <div class="stat-card-label">
                    {{ label }}
                </div>
                <hr class="stat-card-divider">
                <div class="stat-card-value">
                    <slot />
                </div>
            </template>
        </div>
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .stat-card-face {
        position: relative;
        text-align: center;

        .card-body {
            padding: 0.5rem 0.75rem;
        }

        .stat-card-label {
            font-size: 0.85rem;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.03em;
            color: var(--bs-secondary-color, #6c757d);
        }

        .stat-card-divider {
            margin: 0.35rem 0;
            opacity: 0.25;
        }

        .stat-card-value {
            font-size: 1.5rem;
            font-weight: 700;
            line-height: 1.1;
        }

        .stat-card-edit {
            position: absolute;
            top: 0.35rem;
            right: 0.5rem;
            font-size: 0.75rem;
            opacity: 0;
            transition: opacity 0.15s ease-in-out;
        }

        &.clickable {
            cursor: pointer;

            &:hover {
                border-color: var(--bs-primary, #0d6efd);

                .stat-card-edit {
                    opacity: 1;
                }
            }
        }
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        label : string;
        labelPosition ?: 'top' | 'bottom';
        clickable ?: boolean;
    }

    const props = withDefaults(defineProps<Props>(), {
        labelPosition: 'top',
        clickable: false,
    });

    const emit = defineEmits<{
        edit : []
    }>();

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function onClick() : void
    {
        if(props.clickable) { emit('edit'); }
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
