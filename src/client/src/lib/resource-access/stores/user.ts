// ---------------------------------------------------------------------------------------------------------------------
// Users Store
// ---------------------------------------------------------------------------------------------------------------------

import { defineStore } from 'pinia';

// Models
import type { User, ValidBSTheme, ValidColorMode, ValidSupportStatus } from '@rpgk/core';

// ---------------------------------------------------------------------------------------------------------------------

export interface UserStoreState
{
    user : User | null;
    redirectToDashboard : boolean;
}

function $prefersDarkMode() : boolean
{
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

// ---------------------------------------------------------------------------------------------------------------------

export const useUserStore = defineStore('user', {
    state() : UserStoreState
    {
        return {
            user: null,
            redirectToDashboard: false,
        };
    },
    getters: {
        isSingleUserMode() : boolean
        {
            return this.user?.email === 'user@rpgkeeper.local';
        },
        colorMode() : ValidColorMode
        {
            return this.user?.settings?.colorMode ?? 'auto';
        },
        systemFilter() : ValidSupportStatus
        {
            return this.user?.settings?.systemFilter ?? 'beta';
        },
        bsTheme() : ValidBSTheme
        {
            if(this.colorMode === 'auto')
            {
                return $prefersDarkMode() ? 'dark' : 'light';
            }

            return this.colorMode;
        },
    },
});

// ---------------------------------------------------------------------------------------------------------------------
