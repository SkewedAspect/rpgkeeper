<!----------------------------------------------------------------------------------------------------------------------
  -- Character Page
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <BContainer id="character-page" class="mt-2 mb-3" fluid>
        <!-- Error Handling -->
        <BContainer v-if="pageError">
            <BAlert variant="danger" :model-value="true">
                <h4>
                    <Fa icon="exclamation-triangle" />
                    Error loading character
                </h4>
                <div v-for="(line, index) in pageError?.stack?.split('\n')" :key="index">
                    {{ line }}
                </div>
                <div class="text-end">
                    <BButton to="/dashboard" variant="danger">
                        <Fa icon="arrow-left" />
                        Back to Dashboard
                    </BButton>
                </div>
            </BAlert>
        </BContainer>

        <!-- Loading -->
        <LoadingWidget v-else-if="!char" />

        <!-- Main Sheet Tabs -->
        <BTabs v-else class="main-tabs" pills>
            <template v-if="system" #tabs-start>
                <li style="position: absolute; left: 18px; padding-top: 10px;">
                    <h4 class="text-muted">
                        <span class="d-none d-md-inline">{{ system.name }}</span>
                        <Fa v-if="saving" icon="save" class="flash text-success ms-2" />
                    </h4>
                </li>
            </template>
            <!-- Unknown-system warning tab -->
            <BTab v-if="!systemDef" active>
                <template #title>
                    <Fa icon="file-user" />
                    Character
                </template>

                <BContainer>
                    <!-- We put a warning here, mostly for the developer. -->
                    <BAlert variant="warning" show>
                        <h4>
                            <Fa icon="exclamation-triangle" />
                            Unknown system "{{ char.system }}"
                        </h4>
                        <div>
                            This is an internal error, and you never be seen in normal operation. If you are a
                            developer, you done messed up. If you're a user, then please report this as a bug.
                        </div>
                        <div class="text-end">
                            <BButton
                                :href="bugLink"
                                target="_blank"
                                variant="warning"
                            >
                                <Fa icon="bug" />
                                Report Bug
                            </BButton>
                            <BButton to="/dashboard" variant="warning">
                                <Fa icon="arrow-left" />
                                Back to Dashboard
                            </BButton>
                        </div>
                    </BAlert>
                </BContainer>
            </BTab>

            <!-- System view tabs. lazy + unmount-lazy so only the active pane is mounted: two panes (e.g. the sheet and
                 the layout editor) rendering the same stat ids at once would emit duplicate DOM ids. -->
            <BTab
                v-for="(view, index) in systemViews"
                :key="view.id"
                :active="index === 0"
                lazy
                unmount-lazy
            >
                <template #title>
                    <Fa :icon="view.icon" />
                    {{ view.title }}
                </template>
                <BContainer :fluid="view.width === 'fluid'">
                    <Component :is="view.component" :is-authorized="isAuthorized" />
                </BContainer>
            </BTab>

            <!-- Notes always last -->
            <BTab>
                <template #title>
                    <Fa icon="book" />
                    Notes
                </template>

                <BContainer>
                    <NoteBook />
                </BContainer>
            </BTab>
        </BTabs>
    </BContainer>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<style lang="scss">
    #character-page {
        .main-tabs {
            position: relative;

            // Keep the tabs + system name at the page reading width, even when the active pane (e.g. the layout
            // editor) is fluid and spans the full viewport. The nav is a full-width flex row capped and centered,
            // with the pills pushed right and the absolute system-name anchored to this same band.
            .nav.nav-pills {
                position: relative;
                max-width: 1200px;
                margin-left: auto;
                margin-right: auto;
                justify-content: flex-end;
            }

            // When the active pane is fluid (its wrapper is a .container-fluid), drop the chrome's cap so the
            // tabs + system name track the content to full width. Degrades to the capped chrome where :has()
            // is unsupported.
            &:has(.tab-pane.active > .container-fluid) .nav.nav-pills {
                max-width: none;
            }

            .tab-content {
                padding-top: 0.5rem;

                // Contained panes share that same reading width; fluid panes (.container-fluid) span the page.
                .container {
                    max-width: 1200px;
                }
            }
        }
    }
</style>

<!--------------------------------------------------------------------------------------------------------------------->

<script setup lang="ts">
    import { computed, onBeforeMount, ref } from 'vue';
    import { useRoute } from 'vue-router';

    // Stores
    import { useAccountStore } from '../lib/resource-access/stores/account';
    import { useSystemStore } from '../lib/resource-access/stores/systems';
    import { useCharacterStore } from '../lib/resource-access/stores/characters';

    // Managers
    import charMan from '../lib/managers/character';

    // Components
    import LoadingWidget from '../components/ui/loadingWidget.vue';
    import NoteBook from '../components/notes/noteBook.vue';

    // Character components from @rpgk/systems
    import { type CharacterView, systemClients } from '@rpgk/systems/client';

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    const accountStore = useAccountStore();
    const charactersStore = useCharacterStore();
    const systemsStore = useSystemStore();

    const route = useRoute();
    const pageError = ref<Error | null>(null);

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const account = computed(() => accountStore.account);
    const char = computed(() => charactersStore.current);
    const saving = computed(() => charactersStore.saving);
    const system = computed(() => systemsStore.current);

    const isAuthorized = computed(() =>
    {
        return !!account.value
            && !!char.value
            && (account.value.id || 'nope!') === char.value.accountID;
    });

    const systemDef = computed(() =>
    {
        return char.value ? systemClients[char.value.system] : undefined;
    });

    const systemViews = computed<CharacterView[]>(() =>
    {
        const views = systemDef.value?.views ?? [];
        const character = char.value;
        if(!character) { return []; }

        return views.filter((view) =>
        {
            if(view.requiresAuth && !isAuthorized.value) { return false; }
            return !view.visible || view.visible(character);
        });
    });

    const bugLink = computed(() =>
    {
        return 'https://github.com/Morgul/rpgkeeper/issues/new?title=[Bug] Unknown system \''
            + `${ char.value?.system }'.&labels=bug`;
    });

    //------------------------------------------------------------------------------------------------------------------
    // Lifecycle Hooks
    //------------------------------------------------------------------------------------------------------------------

    onBeforeMount(() =>
    {
        // This will never normally be an array, but we handle it just in case.
        const charID = Array.isArray(route.params.id) ? route.params.id[0] : route.params.id;

        // We always select the character that matches our route, so we handle navigation.
        charMan.select(charID)
            .catch((err) => pageError.value = err);
    });
</script>

<!--------------------------------------------------------------------------------------------------------------------->
