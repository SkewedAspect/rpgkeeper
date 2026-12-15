//----------------------------------------------------------------------------------------------------------------------
// User
//----------------------------------------------------------------------------------------------------------------------

import type { ValidColorMode } from './colorMode.ts';
import type { ValidSupportStatus } from './system.ts';

//----------------------------------------------------------------------------------------------------------------------

/**
 * User-configurable user settings.
 */
export interface UserSettings
{
    /** Preferred color mode (light/dark/auto). */
    colorMode ?: ValidColorMode;
    /** Filter for which system support statuses to show. */
    systemFilter ?: ValidSupportStatus;
}

/**
 * A way of signing in that this server has switched on.
 */
export interface AuthProvider
{
    /** Identifier used in sign-in URLs. */
    id : string;
    /** Name to show on the sign-in button. */
    name : string;
}

/**
 * A way of signing in, and whether the current user's account is linked to it.
 */
export interface SignInMethod extends AuthProvider
{
    /** When it was linked, as an ISO date. Missing when it isn't linked. */
    linkedOn ?: string;
    /** Whether it can be unlinked and still leave the user a way to sign in. */
    canUnlink : boolean;
}

/**
 * A user in RPGKeeper.
 */
export interface User
{
    /** Unique user identifier. */
    id : string;
    /** User email address. */
    email : string;
    /** Display name. */
    name ?: string;
    /** URL to user's avatar image. */
    avatar ?: string;
    /** Permission strings for authorization. */
    permissions ?: string[];
    /** Group memberships for authorization. */
    groups ?: string[];
    /** User-configurable settings. */
    settings ?: UserSettings;
}

/** User data without the ID (for creating new users). */
export type NewUser = Omit<User, 'id'>;

//----------------------------------------------------------------------------------------------------------------------
