<!----------------------------------------------------------------------------------------------------------------------
  -- Login Page
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div id="login-page" class="container p-3">
        <BCard class="login-card mx-auto mt-5">
            <h2 class="text-center mb-2">
                Sign in to RPGKeeper
            </h2>
            <p class="text-center text-muted mb-4">
                <template v-if="options?.local">
                    New here? <RouterLink to="/sign-up">
                        Create an account
                    </RouterLink>
                </template>
                <template v-else>
                    New here? Signing in creates your account.
                </template>
            </p>

            <BAlert v-if="errorMessage" variant="danger" :model-value="true">
                <Fa icon="exclamation-triangle" />
                {{ errorMessage }}
            </BAlert>

            <BAlert v-else-if="successMessage" variant="success" :model-value="true">
                {{ successMessage }}
            </BAlert>

            <div v-if="status === 'loading'" class="text-center py-3">
                <BSpinner label="Loading..." />
            </div>

            <BAlert v-else-if="status === 'error'" variant="warning" :model-value="true">
                The sign-in options could not be loaded. Try reloading the page.
            </BAlert>

            <BAlert v-else-if="providers.length === 0 && !options?.local" variant="warning" :model-value="true">
                No sign-in options are set up on this server.
            </BAlert>

            <div v-if="providers.length > 0" class="d-grid gap-2">
                <BButton
                    v-for="provider in providers"
                    :key="provider.id"
                    variant="secondary"
                    size="lg"
                    :class="`provider-${ provider.id }`"
                    :href="`/auth/login/${ provider.id }`"
                >
                    <ProviderIcon :provider="provider.id" class="me-1" />
                    Continue with {{ provider.name }}
                </BButton>
            </div>

            <template v-if="options?.local">
                <div v-if="providers.length > 0" class="d-flex align-items-center gap-3 my-3 text-muted">
                    <hr class="flex-grow-1">
                    or
                    <hr class="flex-grow-1">
                </div>

                <BForm @submit.prevent="signIn()">
                    <EmailInput id="login-email" v-model="email" :server-error="errors.email" />
                    <AccountField
                        id="login-password"
                        v-model="password"
                        label="Password"
                        type="password"
                        autocomplete="current-password"
                        blank-message="Enter your password."
                    />
                    <div class="d-grid">
                        <BButton type="submit" variant="primary" size="lg" :disabled="isBusy">
                            Sign in
                        </BButton>
                    </div>
                </BForm>

                <p class="text-center mt-3 mb-0">
                    <RouterLink to="/reset-password">
                        Forgot your password?
                    </RouterLink>
                </p>
            </template>
        </BCard>
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .login-card {
        max-width: 26rem;
    }

    // Each provider's own button colors, the same in both color modes. A provider without any gets the secondary
    // button style.
    .provider-google {
        --bs-btn-color: #1f1f1f;
        --bs-btn-bg: #fff;
        --bs-btn-border-color: #747775;
        --bs-btn-hover-color: #1f1f1f;
        --bs-btn-hover-bg: #f2f2f2;
        --bs-btn-hover-border-color: #747775;
        --bs-btn-active-color: #1f1f1f;
        --bs-btn-active-bg: #e3e3e3;
        --bs-btn-active-border-color: #747775;
    }

    .provider-discord {
        --bs-btn-color: #fff;
        --bs-btn-bg: #5865f2;
        --bs-btn-border-color: #5865f2;
        --bs-btn-hover-color: #fff;
        --bs-btn-hover-bg: #4752c4;
        --bs-btn-hover-border-color: #4752c4;
        --bs-btn-active-color: #fff;
        --bs-btn-active-bg: #3c45a5;
        --bs-btn-active-border-color: #3c45a5;
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed, onMounted, ref } from 'vue';
    import { useRoute, useRouter } from 'vue-router';

    // Models
    import type { SignInOptions } from '@rpgk/core';

    // Managers
    import authMan from '../lib/managers/auth';

    // Components
    import AccountField from '../components/account/accountField.vue';
    import EmailInput from '../components/account/emailInput.vue';
    import ProviderIcon from '../components/ui/providerIcon.vue';

    // Utils
    import { type AuthErrors, getAuthErrors } from '../lib/utils/authErrors';

    //------------------------------------------------------------------------------------------------------------------

    type LoadStatus = 'loading' | 'loaded' | 'error';

    // Keyed by the code a failed sign-in comes back with. The text arriving in the URL is never shown: anyone can
    // write a link.
    const ERROR_MESSAGES : Record<string, string> = {
        // eslint-disable-next-line camelcase
        access_denied: 'The sign-in was cancelled.',
        // eslint-disable-next-line camelcase
        account_not_linked: 'An account with that email address already exists. Sign in the way you did before.',
        // eslint-disable-next-line camelcase
        email_not_verified: 'The email address on that account has not been verified. Verify it there, then try again.',
        // eslint-disable-next-line camelcase
        email_not_found: 'That account did not share an email address, and we need one to sign you in.',
        // eslint-disable-next-line camelcase
        signup_disabled: 'New accounts are not being accepted right now.',
        TOKEN_EXPIRED: 'That link has expired. Sign in with your password to get a new one.',
        INVALID_TOKEN: 'That link isn\'t valid. Sign in with your password to get a new one.',
    };

    const DEFAULT_ERROR_MESSAGE = 'Something went wrong while signing you in. Please try again.';

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    const route = useRoute();
    const router = useRouter();

    const options = ref<SignInOptions>();
    const status = ref<LoadStatus>('loading');
    const email = ref('');
    const password = ref('');
    const isBusy = ref(false);
    const errors = ref<AuthErrors>({});

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const providers = computed(() => options.value?.providers ?? []);

    const errorMessage = computed(() =>
    {
        if(errors.value.form) { return errors.value.form; }

        const code = route.query.error;
        if(typeof code !== 'string') { return undefined; }

        // Someone else may have signed up with the address and never proved it was theirs. A reset takes it back.
        if(code === 'account_not_linked' && options.value?.local)
        {
            return 'An account with that email address already exists. Sign in the way you did before, or reset its '
                + 'password if you don\'t remember making it.';
        }

        return ERROR_MESSAGES[code] ?? DEFAULT_ERROR_MESSAGE;
    });

    const successMessage = computed(() =>
    {
        if(route.query.verified !== undefined) { return 'Your email address is verified. You can sign in now.'; }
        if(route.query.reset !== undefined) { return 'Your password has been changed. Sign in with the new one.'; }

        return undefined;
    });

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    async function signIn() : Promise<void>
    {
        errors.value = {};
        isBusy.value = true;

        try
        {
            await authMan.signIn(email.value, password.value);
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

    onMounted(async () =>
    {
        if(authMan.user)
        {
            router.replace('/dashboard');
            return;
        }

        try
        {
            options.value = await authMan.getSignInOptions();
            status.value = 'loaded';
        }
        catch (_error)
        {
            status.value = 'error';
        }
    });
</script>

<!--------------------------------------------------------------------------------------------------------------------->
