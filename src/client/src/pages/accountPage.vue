<!----------------------------------------------------------------------------------------------------------------------
  -- Account Page
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div id="account-page" class="container pt-3">
        <div v-if="user">
            <h1 class="mb-4">
                <Fa icon="user-circle" />
                Account
            </h1>

            <BCard header-bg-variant="dark" header-text-variant="white" class="drop-shadow mb-4">
                <template #header>
                    <h5 class="align-middle mt-2">
                        <Fa icon="id-card" />
                        Profile
                    </h5>
                </template>

                <!-- Giant Avatar Picture of Doom -->
                <div class="text-center">
                    <BImg
                        v-if="user.avatar"
                        rounded="circle"
                        width="128"
                        height="128"
                        :src="user.avatar"
                        :alt="user.name"
                        class="m-1"
                        center
                    />
                    <Fa v-else icon="user-circle" class="default-avatar text-muted m-1" />
                    <h4 class="text-center">
                        {{ user.email }}
                    </h4>
                </div>

                <!-- Display Name -->
                <BFormRow>
                    <BCol offset="1" cols="10" offset-md="3" md="6" offset-lg="4" lg="4">
                        <BInputGroup>
                            <BFormInput v-model="user.name" placeholder="Display Name" />

                            <template #append>
                                <BButton variant="primary" @click="save()">
                                    <Fa icon="save" />
                                    Set Display Name
                                </BButton>
                            </template>
                        </BInputGroup>
                        <small class="text-muted">
                            This is the name that will be displayed to other users.
                        </small>
                    </BCol>
                </BFormRow>
            </BCard>

            <SignInMethods v-if="!isSingleUserMode" class="mb-4" />

            <!-- Preferences -->
            <BCard header-bg-variant="dark" header-text-variant="white" class="drop-shadow mb-4">
                <template #header>
                    <BButton
                        variant="primary"
                        class="float-end"
                        @click="save()"
                    >
                        <Fa icon="save" />
                        Save
                    </BButton>
                    <h5 class="align-middle mt-2">
                        <Fa icon="sliders-h" />
                        Preferences
                    </h5>
                </template>

                <div v-if="user.settings" class="d-flex gap-2">
                    <BCard class="w-100">
                        <BFormGroup
                            label="Theme Colors"
                            label-for="color-mode"
                        >
                            <BFormRadioGroup
                                id="color-mode"
                                v-model="user.settings.colorMode"
                                :options="colorModeOptions"
                            />
                        </BFormGroup>
                    </BCard>
                    <BCard class="w-100">
                        <div class="d-flex gap-2">
                            <div class="w-50">
                                <BFormGroup
                                    label="Development Status Filter"
                                    label-for="sys-filter"
                                    description="By default, we don't display systems that are in early development.
                                    This setting allows you to change how we filter what systems we display for your
                                    user."
                                >
                                    <BFormSelect
                                        id="sys-filter"
                                        v-model="user.settings.systemFilter"
                                        :options="systemFilterOptions"
                                    />
                                </BFormGroup>
                            </div>
                            <div class="w-50">
                                <ul>
                                    <li class="font-xs">
                                        <b>Development (Alpha)</b> - these systems are in early development and may not
                                        be stable. Expect them to be incomplete, buggy, or missing features.
                                    </li>
                                    <li class="font-xs">
                                        <b>Public Preview (Beta)</b> - these systems are in public preview and may have
                                        some bugs or missing features.
                                    </li>
                                    <li class="font-xs">
                                        <b>Production Ready (Stable)</b> - these systems are production-ready and are
                                        considered stable. All features should be present and working.
                                    </li>
                                </ul>
                            </div>
                        </div>
                    </BCard>
                </div>
            </BCard>
        </div>
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss" scoped>
    .default-avatar {
        font-size: 128px;
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>

    import { onBeforeMount } from 'vue';
    import { useRouter } from 'vue-router';
    import { storeToRefs } from 'pinia';

    // Stores
    import { useUserStore } from '../lib/resource-access/stores/user';

    // Managers
    import authMan from '../lib/managers/auth';

    // Components
    import SignInMethods from '../components/account/signInMethods.vue';

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    const colorModeOptions = [
        { text: 'Light', value: 'light' },
        { text: 'Dark', value: 'dark' },
        { text: 'Auto', value: 'auto' },
    ];

    const systemFilterOptions = [
        { text: 'Development (Alpha)', value: 'dev' },
        { text: 'Public Preview (Beta)', value: 'beta' },
        { text: 'Production Ready (Stable)', value: 'stable' },
    ];

    const router = useRouter();
    const userStore = useUserStore();
    const { user, isSingleUserMode } = storeToRefs(userStore);

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    async function save() : Promise<void>
    {
        if(user.value)
        {
            await authMan.saveUser(user.value);
        }
    }

    //------------------------------------------------------------------------------------------------------------------
    // Lifecycle
    //------------------------------------------------------------------------------------------------------------------

    onBeforeMount(() =>
    {
        // The user is loaded before the app mounts, so having none here means nobody is signed in.
        if(!user.value)
        {
            router.replace('/login');
            return;
        }

        user.value.settings = {
            // Default settings
            colorMode: 'auto',
            systemFilter: 'beta',

            // Current settings
            ...user.value.settings || {},
        };

        // Check to see if we have permissions to see disabled systems.
        if(authMan.hasPerm('Systems/viewDisabled'))
        {
            systemFilterOptions.unshift({ text: 'Disabled (Unusable)', value: 'disabled' });
        }
    });
</script>

<!--------------------------------------------------------------------------------------------------------------------->
