<!----------------------------------------------------------------------------------------------------------------------
  -- New Password Input
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <AccountField
        :id="id"
        v-model="password"
        :label="label"
        type="password"
        autocomplete="new-password"
        :description="description"
        blank-message="Enter a password."
        :find-problem="findPasswordProblem"
        :server-error="serverError"
        shows-valid
    />
    <AccountField
        :id="`${ id }-confirm`"
        v-model="confirmation"
        :label="`Confirm ${ label.toLowerCase() }`"
        type="password"
        autocomplete="new-password"
        blank-message="Enter the password again."
        :find-problem="findConfirmationProblem"
        :is-eager="isTypo"
        shows-valid
    />
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed, ref } from 'vue';

    // Models
    import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '@rpgk/core';

    // Components
    import AccountField from './accountField.vue';

    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        id : string;
        label ?: string;
        description ?: string;

        /** The password being replaced, which the new one has to differ from. */
        currentPassword ?: string;
        serverError ?: string;
    }

    const {
        label = 'New password',
        description = `At least ${ MIN_PASSWORD_LENGTH } characters.`,
        currentPassword = undefined,
        serverError = undefined,
    } = defineProps<Props>();

    const password = defineModel<string>({ required: true });

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    const confirmation = ref('');

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    // Someone partway through typing the right password hasn't made a mistake.
    const isTypo = computed(() => !password.value.startsWith(confirmation.value));

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function findPasswordProblem(value : string) : string | undefined
    {
        if(value.length < MIN_PASSWORD_LENGTH)
        {
            return `Too short: ${ value.length } of at least ${ MIN_PASSWORD_LENGTH } characters.`;
        }

        if(value.length > MAX_PASSWORD_LENGTH)
        {
            return `Too long: ${ value.length } of at most ${ MAX_PASSWORD_LENGTH } characters.`;
        }

        return value === currentPassword ? 'That\'s the same as your current password.' : undefined;
    }

    function findConfirmationProblem(value : string) : string | undefined
    {
        return value === password.value ? undefined : 'The passwords don\'t match.';
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
