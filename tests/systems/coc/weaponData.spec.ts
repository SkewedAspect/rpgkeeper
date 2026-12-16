//----------------------------------------------------------------------------------------------------------------------
// Tests for the Call of Cthulhu weapon library data
//
// The sheet can only offer an attack roll for a weapon whose skill is one the rules define, and a damage roll for a
// formula the engine can read, so the library is held to both.
//----------------------------------------------------------------------------------------------------------------------

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { expect } from 'chai';
import { parse } from 'yaml';

import { formatRange, listDamageParts } from '../../../src/systems/src/coc/engines/derivedStats.ts';
import { findKnownSkill } from '../../../src/systems/src/coc/engines/skills.ts';
import { cocDefaults } from '../../../src/systems/src/coc/definition.ts';
import { WeaponDataSchema } from '../../../src/systems/src/coc/schemas/supplements.ts';

//----------------------------------------------------------------------------------------------------------------------

const WEAPONS_DIR = join(import.meta.dirname, '../../../src/systems/src/coc/static/supplements/weapons');
const PLACEHOLDER_PATTERN = /[{}]/;

const weapons = readdirSync(WEAPONS_DIR)
    .filter((file) => file.endsWith('.yaml'))
    .map((file) => ({ file, data: WeaponDataSchema.parse(parse(readFileSync(join(WEAPONS_DIR, file), 'utf8'))) }));

//----------------------------------------------------------------------------------------------------------------------

describe('CoC weapon library', () =>
{
    it('has weapons in it', () =>
    {
        expect(weapons.length).to.be.greaterThan(0);
    });

    it('names a skill the rules define on every weapon', () =>
    {
        const unknown = weapons
            .filter((weapon) => !findKnownSkill(weapon.data.skill))
            .map((weapon) => `${ weapon.file }: ${ weapon.data.skill }`);

        expect(unknown).to.deep.equal([]);
    });

    it('leaves no damage bonus placeholder unfilled', () =>
    {
        const unfilled = weapons
            .filter((weapon) =>
            {
                return listDamageParts(weapon.data.damage, '1d4').some((part) => PLACEHOLDER_PATTERN.test(part.text));
            })
            .map((weapon) => `${ weapon.file }: ${ weapon.data.damage }`);

        expect(unfilled).to.deep.equal([]);
    });

    it('leaves no placeholder unfilled in a range', () =>
    {
        const unfilled = weapons
            .filter((weapon) => PLACEHOLDER_PATTERN.test(formatRange(weapon.data.range, cocDefaults.characteristics)))
            .map((weapon) => `${ weapon.file }: ${ weapon.data.range }`);

        expect(unfilled).to.deep.equal([]);
    });

    it('gives every weapon a range that starts with a distance or a word', () =>
    {
        const blank = weapons
            .filter((weapon) => !(/^[\w{]/).test(weapon.data.range) || (/^\d+$/).test(weapon.data.range))
            .map((weapon) => `${ weapon.file }: "${ weapon.data.range }"`);

        expect(blank).to.deep.equal([]);
    });

    it('gives every weapon with dice in its damage something to roll', () =>
    {
        const unrollable = weapons
            .filter((weapon) => (/\d+d\d+/).test(weapon.data.damage))
            .filter((weapon) => !listDamageParts(weapon.data.damage, '1d4').some((part) => part.expression))
            .map((weapon) => `${ weapon.file }: ${ weapon.data.damage }`);

        expect(unrollable).to.deep.equal([]);
    });
});

//----------------------------------------------------------------------------------------------------------------------
