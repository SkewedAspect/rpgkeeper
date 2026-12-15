//----------------------------------------------------------------------------------------------------------------------
// Drop the express-session Table
//
// better-auth keeps its sessions in its own `session` table, so everyone signs in again once after this runs.
//----------------------------------------------------------------------------------------------------------------------

import type { Knex } from 'knex';

//----------------------------------------------------------------------------------------------------------------------

export async function up(knex : Knex) : Promise<void>
{
    await knex.schema.dropTableIfExists('sessions');
}

//----------------------------------------------------------------------------------------------------------------------

// Nothing to restore: the session store used to create this table by itself at startup.
export async function down() : Promise<void>
{
    // Intentionally empty.
}

//----------------------------------------------------------------------------------------------------------------------
