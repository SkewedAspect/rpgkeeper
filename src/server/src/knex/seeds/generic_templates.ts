//----------------------------------------------------------------------------------------------------------------------
// Seed: Generic System Sample Templates
//
// Inserts sample templates for the generic system. Uses the first available account as owner.
// Skips if no accounts exist (run after creating your first account).
//----------------------------------------------------------------------------------------------------------------------

import { randomUUID } from 'crypto';
import type { Knex } from 'knex';

//----------------------------------------------------------------------------------------------------------------------

const dndTemplate = {
    stats: [
        { id: 'str', name: 'Strength', type: 'number', config: { min: 1, max: 30, default: 10 }, display: { widget: 'number' } },
        { id: 'dex', name: 'Dexterity', type: 'number', config: { min: 1, max: 30, default: 10 }, display: { widget: 'number' } },
        { id: 'con', name: 'Constitution', type: 'number', config: { min: 1, max: 30, default: 10 }, display: { widget: 'number' } },
        { id: 'int', name: 'Intelligence', type: 'number', config: { min: 1, max: 30, default: 10 }, display: { widget: 'number' } },
        { id: 'wis', name: 'Wisdom', type: 'number', config: { min: 1, max: 30, default: 10 }, display: { widget: 'number' } },
        { id: 'cha', name: 'Charisma', type: 'number', config: { min: 1, max: 30, default: 10 }, display: { widget: 'number' } },
        {
            id: 'hp',
            name: 'Hit Points',
            type: 'pool',
            config: { min: 0, default: { current: 10, max: 10 } },
            display: { widget: 'pool' },
        },
        {
            id: 'class',
            name: 'Class',
            type: 'choice',
            config: { options: [ 'Fighter', 'Wizard', 'Rogue', 'Cleric' ], default: 'Fighter' },
            display: { widget: 'choice' },
        },
        { id: 'level', name: 'Level', type: 'number', config: { min: 1, max: 20, default: 1 }, display: { widget: 'number' } },
        {
            id: 'equipment',
            name: 'Equipment',
            type: 'list',
            config: { itemType: { id: 'item', name: 'Item', type: 'string', config: {}, display: { widget: 'string' } } },
            display: { widget: 'list' },
        },
        { id: 'background', name: 'Background', type: 'string', config: {}, display: { widget: 'string' } },
    ],
    layout: [
        {
            type: 'row',
            children: [
                {
                    type: 'column',
                    width: 2,
                    children: [
                        {
                            type: 'group',
                            label: 'Attributes',
                            children: [
                                {
                                    type: 'grid',
                                    columns: 3,
                                    children: [
                                        { type: 'stat', id: 'str' },
                                        { type: 'stat', id: 'dex' },
                                        { type: 'stat', id: 'con' },
                                        { type: 'stat', id: 'int' },
                                        { type: 'stat', id: 'wis' },
                                        { type: 'stat', id: 'cha' },
                                    ],
                                },
                            ],
                        },
                        {
                            type: 'group',
                            label: 'Background',
                            children: [
                                { type: 'stat', id: 'background' },
                            ],
                        },
                    ],
                },
                {
                    type: 'column',
                    width: 1,
                    children: [
                        {
                            type: 'group',
                            label: 'Info',
                            children: [
                                { type: 'stat', id: 'class' },
                                { type: 'stat', id: 'level' },
                            ],
                        },
                        {
                            type: 'group',
                            label: 'Combat',
                            children: [
                                { type: 'stat', id: 'hp' },
                            ],
                        },
                        {
                            type: 'group',
                            label: 'Equipment',
                            children: [
                                { type: 'stat', id: 'equipment' },
                            ],
                        },
                    ],
                },
            ],
        },
    ],
};

const narrativeTemplate = {
    stats: [
        { id: 'concept', name: 'High Concept', type: 'string', config: {}, display: { widget: 'string' } },
        { id: 'trouble', name: 'Trouble', type: 'string', config: {}, display: { widget: 'string' } },
        {
            id: 'stress',
            name: 'Stress',
            type: 'pool',
            config: { min: 0, default: { current: 3, max: 3 } },
            display: { widget: 'pool' },
        },
        {
            id: 'stunts',
            name: 'Stunts',
            type: 'list',
            config: {
                itemType: {
                    id: 'stunt',
                    name: 'Stunt',
                    type: 'block',
                    config: {},
                    display: { widget: 'block' },
                },
            },
            display: { widget: 'list' },
        },
        { id: 'refresh', name: 'Refresh', type: 'number', config: { min: 0, default: 3 }, display: { widget: 'number' } },
    ],
    layout: [
        {
            type: 'row',
            children: [
                {
                    type: 'column',
                    width: 1,
                    children: [
                        {
                            type: 'group',
                            label: 'Aspects',
                            children: [
                                { type: 'stat', id: 'concept' },
                                { type: 'stat', id: 'trouble' },
                            ],
                        },
                        {
                            type: 'group',
                            label: 'Resources',
                            children: [
                                { type: 'stat', id: 'stress' },
                                { type: 'stat', id: 'refresh' },
                            ],
                        },
                    ],
                },
                {
                    type: 'column',
                    width: 1,
                    children: [
                        {
                            type: 'group',
                            label: 'Stunts',
                            children: [
                                { type: 'stat', id: 'stunts' },
                            ],
                        },
                    ],
                },
            ],
        },
    ],
};

//----------------------------------------------------------------------------------------------------------------------

export async function seed(knex : Knex) : Promise<void>
{
    // Find the first available account to use as owner
    const account = await knex('account').select('account_id')
        .first();
    if(!account)
    {
        console.warn('No accounts found — skipping generic template seed. Create an account and re-run seeds.');
        return;
    }

    const owner = account.account_id;
    const templates = [
        { name: 'Simple D&D-like', data: dndTemplate },
        { name: 'Narrative / Rules-Light', data: narrativeTemplate },
    ];

    for(const template of templates)
    {
        // eslint-disable-next-line no-await-in-loop
        const existing = await knex('supplement')
            .where({ system: 'generic', type: 'template', name: template.name, owner })
            .first();

        if(!existing)
        {
            // eslint-disable-next-line no-await-in-loop
            await knex('supplement').insert({
                supplement_id: randomUUID(),
                system: 'generic',
                type: 'template',
                name: template.name,
                owner,
                data: JSON.stringify(template.data),
            });
        }
    }

    console.info(`Generic template seed complete (${ templates.length } templates).`);
}

//----------------------------------------------------------------------------------------------------------------------
