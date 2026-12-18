<!----------------------------------------------------------------------------------------------------------------------
  -- Password Form
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <BForm class="mt-3" @submit.prevent="save()">
        <BAlert v-if="errors.form" variant="danger" :model-value="true">
            <Fa icon="exclamation-triangle" />
            {{ errors.form }}
        </BAlert>

        <AccountField
            v-if="hasPassword"
            id="current-password"
            v-model="currentPassword"
            label="Current password"
            type="password"
            autocomplete="current-password"
            blank-message="Enter your current password."
            :server-error="errors.currentPassword"
        />
        <NewPasswordInput
            id="new-password"
            v-model="newPassword"
            :description="description"
            :current-password="hasPassword ? currentPassword : undefined"
            :server-error="errors.newPassword"
        />
        <div class="d-flex gap-2 justify-content-end">
            <BButton variant="secondary" :disabled="isBusy" @click="emit('cancel')">
                Cancel
            </BButton>
            <BButton type="submit" variant="primary" :disabled="isBusy">
                Save password
            </BButton>
        </div>
    </BForm>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed, ref } from 'vue';

    // Models
    import { MIN_PASSWORD_LENGTH } from '@rpgk/core';

    // Managers
    import authMan from '../../lib/managers/auth';

    // Components
    import AccountField from './accountField.vue';
    import NewPasswordInput from './newPasswordInput.vue';

    // Utils
    import { type AuthErrors, getAuthErrors } from '../../lib/utils/authErrors';

    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        hasPassword : boolean;
    }

    const props = defineProps<Props>();

    const emit = defineEmits<{
        saved : [];
        cancel : [];
    }>();

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    const currentPassword = ref('');
    const newPassword = ref('');
    const isBusy = ref(false);
    const errors = ref<AuthErrors>({});

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const description = computed(() =>
    {
        const length = `At least ${ MIN_PASSWORD_LENGTH } characters.`;
        return props.hasPassword ? `${ length } Changing it signs you out everywhere else.` : length;
    });

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    async function save() : Promise<void>
    {
        errors.value = {};
        isBusy.value = true;

        try
        {
            await authMan.savePassword(newPassword.value, props.hasPassword ? currentPassword.value : undefined);
            emit('saved');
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
</script>

<!--------------------------------------------------------------------------------------------------------------------->
