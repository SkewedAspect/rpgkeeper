//----------------------------------------------------------------------------------------------------------------------
// User Validation Model
//----------------------------------------------------------------------------------------------------------------------

import { z } from 'zod';

// Models
import { validColorModes, validSupportStatuses } from '@rpgk/core';

// Validations
import { HashID, ItemFilter } from './common.ts';

//----------------------------------------------------------------------------------------------------------------------

export const UserSettings = z.object({
    colorMode: z.enum(validColorModes).optional(),
    systemFilter: z.enum(validSupportStatuses).optional(),
});

export const User = z.object({
    id: z.string(),
    email: z.string(),
    name: z.string().optional(),
    avatar: z.string().optional(),
    permissions: z.array(z.string()).optional(),
    settings: UserSettings.passthrough().optional(),
});

//----------------------------------------------------------------------------------------------------------------------
// Request Validations
//----------------------------------------------------------------------------------------------------------------------

export const UpdateParams = z.object({
    userID: HashID,
});

export const UserFilter = ItemFilter;

//----------------------------------------------------------------------------------------------------------------------
