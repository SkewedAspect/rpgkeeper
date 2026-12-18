<!----------------------------------------------------------------------------------------------------------------------
  -- Reset Password Page
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div id="reset-password-page" class="container p-3">
        <BCard class="login-card mx-auto mt-5">
            <h2 class="text-center mb-4">
                {{ token ? 'Choose a new password' : 'Reset your password' }}
            </h2>

            <BAlert v-if="errors.form" variant="danger" :model-value="true">
                <Fa icon="exclamation-triangle" />
                {{ errors.form }}
            </BAlert>

            <!-- Came from the link -->
            <BForm v-if="token" @submit.prevent="reset(token)">
                <NewPasswordInput id="reset-password" v-model="password" :server-error="errors.newPassword" />
                <div class="d-grid">
                    <BButton type="submit" variant="primary" size="lg" :disabled="isBusy">
                        Change password
                    </BButton>
                </div>
                <p class="text-center mt-3 mb-0">
                    <RouterLink to="/reset-password">
                        Get a new link
                    </RouterLink>
                </p>
            </BForm>

            <!-- Asked for the link -->
            <template v-else-if="sentTo">
                <p v-if="sendsMail" class="mb-0">
                    If <b>{{ sentTo }}</b> has an account, we've sent it a link to choose a new password.
                </p>
                <p v-else class="mb-0">
                    This server doesn't send email. If <b>{{ sentTo }}</b> has an account, the link is in the server's
                    log. Ask whoever runs the server to pass it on to you.
                </p>
            </template>

            <BForm v-else @submit.prevent="requestLink()">
                <EmailInput id="reset-email" v-model="email" :server-error="errors.email" />
                <div class="d-grid">
                    <BButton type="submit" variant="primary" size="lg" :disabled="isBusy">
                        Get a reset link
                    </BButton>
                </div>
                <p class="text-center mt-3 mb-0">
                    <RouterLink to="/login">
                        Back to sign in
                    </RouterLink>
                </p>
            </BForm>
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
    import { computed, ref, watch } from 'vue';
    import { useRoute } from 'vue-router';

    // Managers
    import authMan from '../lib/managers/auth';

    // Components
    import EmailInput from '../components/account/emailInput.vue';
    import NewPasswordInput from '../components/account/newPasswordInput.vue';

    // Utils
    import { type AuthErrors, getAuthErrors } from '../lib/utils/authErrors';

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    const route = useRoute();

    const email = ref('');
    const password = ref('');
    const isBusy = ref(false);
    const errors = ref<AuthErrors>({});
    const sentTo = ref<string>();
    const sendsMail = ref(true);

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const token = computed(() =>
    {
        return typeof route.query.token === 'string' ? route.query.token : undefined;
    });

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    async function run(action : () => Promise<void>) : Promise<void>
    {
        errors.value = {};
        isBusy.value = true;

        try
        {
            await action();
        }
        catch (error)
        {
            errors.value = getAuthErrors(error);
        }
        finally
        {
            isBusy.value = false;
        }
    }

    async function requestLink() : Promise<void>
    {
        await run(async () =>
        {
            const options = await authMan.getSignInOptions();
            sendsMail.value = options.local?.sendsMail ?? false;

            await authMan.requestPasswordReset(email.value);
            sentTo.value = email.value;
        });
    }

    async function reset(resetToken : string) : Promise<void>
    {
        await run(async () =>
        {
            await authMan.resetPassword(resetToken, password.value);

            // The reset ended every session, including any this browser had, so the stores have to be cleared too.
            window.location.assign('/login?reset=true');
        });
    }

    //------------------------------------------------------------------------------------------------------------------
    // Watchers
    //------------------------------------------------------------------------------------------------------------------

    // Asking for a new link stays on this page, where the old link's error no longer applies.
    watch(token, () => { errors.value = {}; });
</script>

<!--------------------------------------------------------------------------------------------------------------------->
