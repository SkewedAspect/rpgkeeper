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

        <div v-if="status === 'loading'" class="text-center py-3">
            <BSpinner label="Loading..." />
        </div>

        <BAlert v-else-if="status === 'error'" variant="warning" :model-value="true">
            Your sign-in methods could not be loaded. Try reloading the page.
        </BAlert>

        <BListGroup v-else>
            <BListGroupItem
                v-for="method in methods"
                :key="method.id"
                class="d-flex align-items-center gap-3"
                :data-provider="method.id"
            >
                <ProviderIcon :provider="method.id" class="fs-4" />
                <div class="flex-grow-1">
                    <div>{{ method.name }}</div>
                    <small class="text-muted">
                        <template v-if="method.linkedOn">Linked {{ formatDate(method.linkedOn) }}</template>
                        <template v-else>Not linked</template>
                    </small>
                </div>

                <BButton
                    v-if="!method.linkedOn"
                    variant="primary"
                    :disabled="isBusy"
                    :aria-label="`Link ${ method.name }`"
                    @click="link(method)"
                >
                    Link
                </BButton>
                <BButton
                    v-else-if="method.canUnlink"
                    variant="outline-danger"
                    :disabled="isBusy"
                    :aria-label="`Unlink ${ method.name }`"
                    @click="unlink(method)"
                >
                    Unlink
                </BButton>
                <small v-else class="text-muted">
                    Your only way to sign in
                </small>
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
    import type { SignInMethod } from '@rpgk/core';

    // Managers
    import authMan from '../../lib/managers/auth';

    // Components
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
