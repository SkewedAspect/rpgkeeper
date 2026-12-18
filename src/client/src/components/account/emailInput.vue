<!----------------------------------------------------------------------------------------------------------------------
  -- Email Input
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <AccountField
        :id="id"
        v-model="email"
        label="Email"
        type="email"
        autocomplete="email"
        blank-message="Enter your email address."
        :find-problem="findProblem"
        :server-error="serverError"
    />
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    // Components
    import AccountField from './accountField.vue';

    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        id : string;
        serverError ?: string;
    }

    defineProps<Props>();

    const email = defineModel<string>({ required: true });

    // Catches slips like a missing domain. Whether the address is real is the server's business.
    const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function findProblem(value : string) : string | undefined
    {
        return EMAIL_PATTERN.test(value.trim())
            ? undefined
            : 'That doesn\'t look like an email address. It should be like name@example.com.';
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->
