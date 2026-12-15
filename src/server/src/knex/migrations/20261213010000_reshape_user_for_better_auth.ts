//----------------------------------------------------------------------------------------------------------------------
// Reshape User for better-auth
//
// better-auth maps every user column to a name of our choosing except the identity column, which must be `id`.
// Everything else keeps our names and is mapped in its config. Its date columns hold ISO 8601 strings, so the
// existing `YYYY-MM-DD HH:MM:SS` values are rewritten to match.
//----------------------------------------------------------------------------------------------------------------------

import type { Knex } from 'knex';

//----------------------------------------------------------------------------------------------------------------------

const EPOCH = '1970-01-01T00:00:00.000Z';

//----------------------------------------------------------------------------------------------------------------------

export async function up(knex : Knex) : Promise<void>
{
    // Email addresses become lower-case so one address is one user. Refuse to guess which of two users wins.
    const duplicates = await knex('user')
        .select(knex.raw('lower(email) as email'))
        .groupByRaw('lower(email)')
        .havingRaw('count(*) > 1') as { email : string }[];

    if(duplicates.length > 0)
    {
        const emails = duplicates.map((row) => row.email).join(', ');
        throw new Error(`Users with the same email in different letter case must be merged by hand first: ${ emails }`);
    }

    await knex.raw('UPDATE ?? SET email = lower(email)', [ 'user' ]);

    // better-auth requires a name.
    await knex.raw(
        'UPDATE ?? SET name = substr(email, 1, instr(email, \'@\') - 1) WHERE name IS NULL OR name = \'\'',
        [ 'user' ]
    );

    await knex.raw('ALTER TABLE ?? RENAME COLUMN user_id TO id', [ 'user' ]);

    // Everyone here signed in through Google, which vouched for the address.
    await knex.raw('ALTER TABLE ?? ADD COLUMN email_verified integer NOT NULL DEFAULT 0', [ 'user' ]);
    await knex.raw('UPDATE ?? SET email_verified = 1', [ 'user' ]);

    // DDL takes no bound values, so the default is written into the statement.
    await knex.raw(`ALTER TABLE ?? ADD COLUMN updated datetime NOT NULL DEFAULT '${ EPOCH }'`, [ 'user' ]);
    await knex.raw(
        'UPDATE ?? SET created = strftime(\'%Y-%m-%dT%H:%M:%fZ\', created) WHERE created NOT LIKE \'%T%Z\'',
        [ 'user' ]
    );
    await knex.raw('UPDATE ?? SET updated = created', [ 'user' ]);
}

//----------------------------------------------------------------------------------------------------------------------

// Lower-cased emails and backfilled names stay as they are; the originals aren't recorded anywhere.
export async function down(knex : Knex) : Promise<void>
{
    await knex.raw('UPDATE ?? SET created = strftime(\'%Y-%m-%d %H:%M:%S\', created)', [ 'user' ]);
    await knex.raw('ALTER TABLE ?? DROP COLUMN updated', [ 'user' ]);
    await knex.raw('ALTER TABLE ?? DROP COLUMN email_verified', [ 'user' ]);
    await knex.raw('ALTER TABLE ?? RENAME COLUMN id TO user_id', [ 'user' ]);
}

//----------------------------------------------------------------------------------------------------------------------
