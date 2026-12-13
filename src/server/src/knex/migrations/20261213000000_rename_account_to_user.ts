//----------------------------------------------------------------------------------------------------------------------
// Rename Account to User
//
// Raw ALTER TABLE statements, not the schema builder: SQLite rewrites every foreign key that points at a renamed
// table or column, while Knex's helpers may rebuild the table and drop them.
//----------------------------------------------------------------------------------------------------------------------

import type { Knex } from 'knex';

//----------------------------------------------------------------------------------------------------------------------

// Tables, besides the role join table, with a foreign key column named after the identity table.
// `supplement.owner` also points there, but its name doesn't change.
const CHILD_TABLES = [ 'ugc_mod_comment', 'character', 'campaign_role', 'alert' ];

//----------------------------------------------------------------------------------------------------------------------

async function renameIdentity(
    knex : Knex,
    from : { table : string, column : string, roleTable : string },
    to : { table : string, column : string, roleTable : string }
) : Promise<void>
{
    await knex.raw('DROP INDEX IF EXISTS ??', [ `${ from.table }_email_unique` ]);

    await knex.raw('ALTER TABLE ?? RENAME TO ??', [ from.table, to.table ]);
    await knex.raw('ALTER TABLE ?? RENAME COLUMN ?? TO ??', [ to.table, from.column, to.column ]);

    for(const childTable of CHILD_TABLES)
    {
        // eslint-disable-next-line no-await-in-loop
        await knex.raw('ALTER TABLE ?? RENAME COLUMN ?? TO ??', [ childTable, from.column, to.column ]);
    }

    await knex.raw('ALTER TABLE ?? RENAME TO ??', [ from.roleTable, to.roleTable ]);
    await knex.raw('ALTER TABLE ?? RENAME COLUMN ?? TO ??', [ to.roleTable, from.column, to.column ]);

    // Role grants upsert on this index. Some databases never got it, so it's created here whether or not the old
    // one existed.
    await knex.raw('DROP INDEX IF EXISTS ??', [ `${ from.roleTable }_${ from.column }_role_id_unique` ]);
    await knex.raw(
        'CREATE UNIQUE INDEX ?? ON ?? (??, role_id)',
        [ `${ to.roleTable }_${ to.column }_role_id_unique`, to.roleTable, to.column ]
    );

    await knex.raw('CREATE UNIQUE INDEX ?? ON ?? (email)', [ `${ to.table }_email_unique`, to.table ]);
}

//----------------------------------------------------------------------------------------------------------------------

const ACCOUNT_NAMES = { table: 'account', column: 'account_id', roleTable: 'account_role' };
const USER_NAMES = { table: 'user', column: 'user_id', roleTable: 'user_role' };

export async function up(knex : Knex) : Promise<void>
{
    await renameIdentity(knex, ACCOUNT_NAMES, USER_NAMES);
}

//----------------------------------------------------------------------------------------------------------------------

export async function down(knex : Knex) : Promise<void>
{
    await renameIdentity(knex, USER_NAMES, ACCOUNT_NAMES);
}

//----------------------------------------------------------------------------------------------------------------------
