//----------------------------------------------------------------------------------------------------------------------
// @rpgk/systems/client - Client Entry Point (Vue Components)
//----------------------------------------------------------------------------------------------------------------------

// Types
import type { SystemClientDef } from './clientTypes.ts';

// System Client Defs
import { cocClient } from './coc/client/index.ts';
import { eoteClient } from './eote/client/index.ts';
import { fateClient } from './fate/client/index.ts';
import { genericClient } from './generic/client/index.ts';
import { risusClient } from './risus/client/index.ts';
import { wfrpClient } from './wfrp/client/index.ts';

//----------------------------------------------------------------------------------------------------------------------
// System Clients - lookup by system ID
//----------------------------------------------------------------------------------------------------------------------

export const systemClients : Record<string, SystemClientDef> = {
    coc: cocClient,
    eote: eoteClient,
    genesys: eoteClient, // Genesys uses the same client def as EotE
    fate: fateClient,
    generic: genericClient,
    risus: risusClient,
    wfrp: wfrpClient,
    // dnd35 has no Vue component
};

//----------------------------------------------------------------------------------------------------------------------
// Types
//----------------------------------------------------------------------------------------------------------------------

export type { CharacterView, SystemClientDef, TabWidth } from './clientTypes.ts';

//----------------------------------------------------------------------------------------------------------------------
// Generic utilities
//----------------------------------------------------------------------------------------------------------------------

export { createDetailsFromTemplate } from './generic/client/index.ts';

//----------------------------------------------------------------------------------------------------------------------
