<!----------------------------------------------------------------------------------------------------------------------
  -- Sign-in Methods
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <BCard id="sign-in-methods" header-bg-variant="dark" header-text-variant="white" class="drop-shadow">
        <template #header>
            <h5 class="align-middle mt-2">
                <Fa icon="key" />
                Sign-in methods
            </h5>
        </template>

        <p class="text-muted">
            Any linked method signs you in to this account.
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
            Your sign-in methods could not be loaded. Try reloading the page.
        </BAlert>

        <BListGroup v-else>
            <BListGroupItem v-for="method in methods" :key="method.id" :data-provider="method.id">
                <div class="d-flex align-items-center gap-3">
                    <ProviderIcon :provider="method.id" class="fs-4" />
                    <div class="flex-grow-1">
                        <div>{{ method.name }}</div>
                        <small class="text-muted">{{ describe(method) }}</small>
                    </div>

                    <BButton
                        v-if="isPassword(method) && !isEditingPassword"
                        :variant="method.linkedOn ? 'secondary' : 'primary'"
                        :disabled="isBusy"
                        @click="isEditingPassword = true"
                    >
                        {{ method.linkedOn ? 'Change password' : 'Set a password' }}
                    </BButton>
                    <BButton
                        v-else-if="!isPassword(method) && !method.linkedOn"
                        variant="primary"
                        :disabled="isBusy"
                        :aria-label="`Link ${ method.name }`"
                        @click="link(method)"
                    >
                        Link
                    </BButton>

                    <BButton
                        v-if="method.canUnlink"
                        variant="outline-danger"
                        :disabled="isBusy"
                        :aria-label="`${ isPassword(method) ? 'Remove' : 'Unlink' } ${ method.name }`"
                        @click="unlink(method)"
                    >
                        {{ isPassword(method) ? 'Remove' : 'Unlink' }}
                    </BButton>
                </div>

                <PasswordForm
                    v-if="isPassword(method) && isEditingPassword"
                    :has-password="method.linkedOn !== undefined"
                    @saved="onPasswordSaved()"
                    @cancel="isEditingPassword = false"
                />
            </BListGroupItem>
        </BListGroup>
    </BCard>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { onMounted, ref } from 'vue';
    import { useRoute } from 'vue-router';
    import axios from 'axios';

    // Models
    import { PASSWORD_METHOD_ID, type SignInMethod } from '@rpgk/core';

    // Managers
    import authMan from '../../lib/managers/auth';

    // Components
    import PasswordForm from './passwordForm.vue';
    import ProviderIcon from '../ui/providerIcon.vue';

    //------------------------------------------------------------------------------------------------------------------

    type LoadStatus = 'loading' | 'loaded' | 'error';

    // Keyed by the code a failed link or unlink comes back with. Text arriving in the URL is never shown: anyone can
    // write a link.
    const ERROR_MESSAGES = new Map<string, string>([
        [ 'access_denied', 'Linking was cancelled.' ],
        [
            'account_already_linked_to_different_user',
            'That login already belongs to a different RPGKeeper account, so it can\'t be linked to this one.',
        ],
        [
            'unable_to_link_account',
            'That login could not be linked. Check that its email address is verified, then try again.',
        ],
        [ 'SESSION_NOT_FRESH', 'For your security, sign out and back in before unlinking a sign-in method.' ],
        [ 'LAST_SIGN_IN_METHOD', 'That is your only way to sign in. Link another one before unlinking it.' ],
    ]);

    const DEFAULT_ERROR_MESSAGE = 'Something went wrong. Please try again.';

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    const route = useRoute();

    const methods = ref<SignInMethod[]>([]);
    const status = ref<LoadStatus>('loading');
    const isBusy = ref(false);
    const isEditingPassword = ref(false);
    const successMessage = ref<string>();
    const errorMessage = ref<string>();

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function getErrorMessage(code : unknown) : string
    {
        return (typeof code === 'string' ? ERROR_MESSAGES.get(code) : undefined) ?? DEFAULT_ERROR_MESSAGE;
    }

    function formatDate(date : string) : string
    {
        return new Date(date).toLocaleDateString(undefined, { dateStyle: 'medium' });
    }

    function isPassword(method : SignInMethod) : boolean
    {
        return method.id === PASSWORD_METHOD_ID;
    }

    function describe(method : SignInMethod) : string
    {
        if(!method.linkedOn) { return isPassword(method) ? 'Not set' : 'Not linked'; }

        const linked = `${ isPassword(method) ? 'Set' : 'Linked' } ${ formatDate(method.linkedOn) }`;
        return method.canUnlink ? linked : `${ linked }. Your only way to sign in.`;
    }

    async function load() : Promise<void>
    {
        try
        {
            methods.value = await authMan.getSignInMethods();
            status.value = 'loaded';
        }
        catch (_error)
        {
            status.value = 'error';
        }
    }

    async function run(action : () => Promise<void>) : Promise<void>
    {
        errorMessage.value = undefined;
        successMessage.value = undefined;
        isBusy.value = true;

        try
        {
            await action();
        }
        catch (error)
        {
            errorMessage.value = getErrorMessage(axios.isAxiosError(error) ? error.response?.data?.code : undefined);
        }
        finally
        {
            isBusy.value = false;
        }
    }

    async function link(method : SignInMethod) : Promise<void>
    {
        await run(() => authMan.linkProvider(method.id));
    }

    async function unlink(method : SignInMethod) : Promise<void>
    {
        await run(async () =>
        {
            await authMan.unlinkProvider(method.id);
            await load();
        });
    }

    async function onPasswordSaved() : Promise<void>
    {
        errorMessage.value = undefined;
        successMessage.value = 'Your password has been saved.';
        isEditingPassword.value = false;
        await load();
    }

    //------------------------------------------------------------------------------------------------------------------
    // Lifecycle Hooks
    //------------------------------------------------------------------------------------------------------------------

    onMounted(async () =>
    {
        if(route.query.error !== undefined)
        {
            errorMessage.value = getErrorMessage(route.query.error);
        }

        await load();
    });
</script>

<!--------------------------------------------------------------------------------------------------------------------->
