<!----------------------------------------------------------------------------------------------------------------------
  -- Sign-up Page
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div id="sign-up-page" class="container p-3">
        <BCard class="login-card mx-auto mt-5">
            <template v-if="sentTo">
                <h2 class="text-center mb-3">
                    Check your email
                </h2>
                <p>
                    We've sent a link to <b>{{ sentTo }}</b>. Open it to verify your address, then sign in.
                </p>
                <p class="text-muted mb-0">
                    Nothing there? Check your spam folder, or <RouterLink to="/login">
                        sign in
                    </RouterLink> to get a new link.
                </p>
            </template>

            <template v-else>
                <h2 class="text-center mb-2">
                    Create an account
                </h2>
                <p class="text-center text-muted mb-4">
                    Already have one? <RouterLink to="/login">
                        Sign in
                    </RouterLink>
                </p>

                <BAlert v-if="errors.form" variant="danger" :model-value="true">
                    <Fa icon="exclamation-triangle" />
                    {{ errors.form }}
                </BAlert>

                <BForm @submit.prevent="signUp()">
                    <AccountField
                        id="sign-up-name"
                        v-model="name"
                        label="Display name"
                        autocomplete="nickname"
                        description="Other users see this."
                        blank-message="Enter a display name."
                    />
                    <EmailInput id="sign-up-email" v-model="email" :server-error="errors.email" />
                    <NewPasswordInput
                        id="sign-up-password"
                        v-model="password"
                        label="Password"
                        :server-error="errors.newPassword"
                    />
                    <div class="d-grid">
                        <BButton type="submit" variant="primary" size="lg" :disabled="isBusy">
                            Create account
                        </BButton>
                    </div>
                </BForm>
            </template>
        </BCard>
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .login-card {
        max-width: 26rem;
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { onMounted, ref } from 'vue';
    import { useRouter } from 'vue-router';

    // Managers
    import authMan from '../lib/managers/auth';

    // Components
    import AccountField from '../components/account/accountField.vue';
    import EmailInput from '../components/account/emailInput.vue';
    import NewPasswordInput from '../components/account/newPasswordInput.vue';

    // Utils
    import { type AuthErrors, getAuthErrors } from '../lib/utils/authErrors';

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    const router = useRouter();

    const name = ref('');
    const email = ref('');
    const password = ref('');
    const isBusy = ref(false);
    const errors = ref<AuthErrors>({});
    const sentTo = ref<string>();

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    async function signUp() : Promise<void>
    {
        errors.value = {};
        isBusy.value = true;

        try
        {
            const isSignedIn = await authMan.signUp(name.value.trim(), email.value, password.value);
            if(!isSignedIn) { sentTo.value = email.value; }
        }
        catch (error)
        {
            errors.value = getAuthErrors(error);
            isBusy.value = false;
        }
    }

    //------------------------------------------------------------------------------------------------------------------
    // Lifecycle Hooks
    //------------------------------------------------------------------------------------------------------------------

    onMounted(() =>
    {
        if(authMan.user) { router.replace('/dashboard'); }
    });
</script>

<!--------------------------------------------------------------------------------------------------------------------->
