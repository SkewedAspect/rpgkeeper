//----------------------------------------------------------------------------------------------------------------------
// CoC System Definition
//----------------------------------------------------------------------------------------------------------------------

import { SupportStatus, type SystemDefinition } from '@rpgk/core';

// Local models
import type { CoCSkill, CoCSkillFamily, CoCSystemDetails } from './models.ts';
import { CoCDetailsSchema } from './schemas/character.ts';

// Supplement schemas
import {
    GearDataSchema,
    OccupationDataSchema,
    SpellDataSchema,
    TomeDataSchema,
    WeaponDataSchema,
} from './schemas/supplements.ts';

//----------------------------------------------------------------------------------------------------------------------
// Skill Definitions
//----------------------------------------------------------------------------------------------------------------------

export const specializations : CoCSkill[] = [
    { name: 'Art and Craft (Acting)', defaultValue: 5, value: 5, used: false },
    { name: 'Art and Craft (Fine Art)', defaultValue: 5, value: 5, used: false },
    { name: 'Art and Craft (Forgery)', defaultValue: 1, value: 1, used: false },
    { name: 'Art and Craft (Photography)', defaultValue: 5, value: 5, used: false },
    { name: 'Fighting (Axe)', defaultValue: 15, value: 15, used: false },
    { name: 'Fighting (Chainsaw)', defaultValue: 10, value: 10, used: false },
    { name: 'Fighting (Flail)', defaultValue: 10, value: 10, used: false },
    { name: 'Fighting (Garrote)', defaultValue: 15, value: 15, used: false },
    { name: 'Fighting (Spear)', defaultValue: 20, value: 20, used: false },
    { name: 'Fighting (Sword)', defaultValue: 20, value: 20, used: false },
    { name: 'Fighting (Whip)', defaultValue: 5, value: 5, used: false },
    { name: 'Firearms (Bow)', defaultValue: 15, value: 15, used: false },
    { name: 'Firearms (Flamethrower)', defaultValue: 10, value: 10, used: false },
    { name: 'Firearms (Heavy Weapons)', defaultValue: 10, value: 10, used: false },
    { name: 'Firearms (Machine Gun)', defaultValue: 10, value: 10, used: false },
    { name: 'Firearms (Submachine Gun)', defaultValue: 15, value: 15, used: false },
    { name: 'Science (Geology)', defaultValue: 1, value: 1, used: false },
    { name: 'Science (Astronomy)', defaultValue: 1, value: 1, used: false },
    { name: 'Science (Biology)', defaultValue: 1, value: 1, used: false },
    { name: 'Science (Botany)', defaultValue: 1, value: 1, used: false },
    { name: 'Science (Chemistry)', defaultValue: 1, value: 1, used: false },
    { name: 'Science (Cryptography)', defaultValue: 1, value: 1, used: false },
    { name: 'Science (Engineering)', defaultValue: 1, value: 1, used: false },
    { name: 'Science (Forensics)', defaultValue: 5, value: 5, used: false },
    { name: 'Science (Mathematics)', defaultValue: 10, value: 10, used: false },
    { name: 'Science (Meteorology)', defaultValue: 1, value: 1, used: false },
    { name: 'Science (Pharmacy)', defaultValue: 1, value: 1, used: false },
    { name: 'Science (Physics)', defaultValue: 1, value: 1, used: false },
    { name: 'Science (Zoology)', defaultValue: 1, value: 1, used: false },
    { name: 'Operate Heavy Machinery', defaultValue: 1, value: 1, used: false },
    { name: 'Artillery', defaultValue: 1, value: 1, used: false },
    { name: 'Demolitions', defaultValue: 1, value: 1, used: false },
];

export const skillFamilies : CoCSkillFamily[] = [
    { name: 'Art and Craft', defaultValue: 5 },
    { name: 'Fighting', defaultValue: null },
    { name: 'Firearms', defaultValue: null },
    { name: 'Language', defaultValue: 1 },
    { name: 'Pilot', defaultValue: 1 },
    { name: 'Science', defaultValue: 1 },
    { name: 'Survival', defaultValue: 10 },
];

export const baseSkills : CoCSkill[] = [
    { name: 'Accounting', defaultValue: 5, value: 5, used: false },
    { name: 'Anthropology', defaultValue: 1, value: 1, used: false },
    { name: 'Appraise', defaultValue: 5, value: 5, used: false },
    { name: 'Archaeology', defaultValue: 1, value: 1, used: false },
    { name: 'Art and Craft', defaultValue: 5, value: 5, used: false },
    { name: 'Charm', defaultValue: 15, value: 15, used: false },
    { name: 'Climb', defaultValue: 20, value: 20, used: false },
    { name: 'Credit Rating', defaultValue: 0, value: 0, used: false },
    { name: 'Cthulhu Mythos', defaultValue: 0, value: 0, used: false },
    { name: 'Disguise', defaultValue: 5, value: 5, used: false },
    { name: 'Dodge', defaultValue: null, value: null, characteristic: 'dexterity', half: true, used: false },
    { name: 'Drive Auto', defaultValue: 20, value: 20, used: false },
    { name: 'Electrical Repair', defaultValue: 10, value: 10, used: false },
    { name: 'Fast Talk', defaultValue: 5, value: 5, used: false },
    { name: 'Fighting (Brawl)', defaultValue: 25, value: 25, used: false },
    { name: 'Firearms (Handgun)', defaultValue: 20, value: 20, used: false },
    { name: 'Firearms (Rifle / Shotgun)', defaultValue: 25, value: 25, used: false },
    { name: 'First Aid', defaultValue: 30, value: 30, used: false },
    { name: 'History', defaultValue: 5, value: 5, used: false },
    { name: 'Intimidate', defaultValue: 15, value: 15, used: false },
    { name: 'Jump', defaultValue: 20, value: 20, used: false },
    { name: 'Language (Other)', defaultValue: 1, value: 1, used: false },
    { name: 'Language (Own)', defaultValue: null, value: null, characteristic: 'education', used: false },
    { name: 'Law', defaultValue: 5, value: 5, used: false },
    { name: 'Library Use', defaultValue: 20, value: 20, used: false },
    { name: 'Listen', defaultValue: 20, value: 20, used: false },
    { name: 'Locksmith', defaultValue: 1, value: 1, used: false },
    { name: 'Mechanical Repair', defaultValue: 10, value: 10, used: false },
    { name: 'Medicine', defaultValue: 1, value: 1, used: false },
    { name: 'Natural World', defaultValue: 10, value: 10, used: false },
    { name: 'Navigate', defaultValue: 10, value: 10, used: false },
    { name: 'Occult', defaultValue: 5, value: 5, used: false },
    { name: 'Persuade', defaultValue: 10, value: 10, used: false },
    { name: 'Pilot', defaultValue: 1, value: 1, used: false },
    { name: 'Psychoanalysis', defaultValue: 1, value: 1, used: false },
    { name: 'Psychology', defaultValue: 10, value: 10, used: false },
    { name: 'Ride', defaultValue: 5, value: 5, used: false },
    { name: 'Science', defaultValue: 1, value: 1, used: false },
    { name: 'Sleight of Hand', defaultValue: 10, value: 10, used: false },
    { name: 'Spot Hidden', defaultValue: 25, value: 25, used: false },
    { name: 'Stealth', defaultValue: 20, value: 20, used: false },
    { name: 'Survival', defaultValue: 10, value: 10, used: false },
    { name: 'Swim', defaultValue: 20, value: 20, used: false },
    { name: 'Throw', defaultValue: 20, value: 20, used: false },
    { name: 'Track', defaultValue: 10, value: 10, used: false },
];

export const twentiesSkills : CoCSkill[] = [
    ...baseSkills,
];

export const modernSkills : CoCSkill[] = [
    ...baseSkills,
    { name: 'Computer Use', defaultValue: 5, value: 5, used: false },
    { name: 'Electronics', defaultValue: 1, value: 1, used: false },
];

export const defaultSkills : CoCSkill[] = [
    ...twentiesSkills,
];

//----------------------------------------------------------------------------------------------------------------------
// Defaults
//----------------------------------------------------------------------------------------------------------------------

export const cocDefaults : CoCSystemDetails = {
    biography: {
        age: 0,
        birthplace: '',
        name: '',
        occupation: '',
        pronouns: '',
        residence: '',
    },
    era: '1920s',
    characteristics: {
        strength: 0,
        constitution: 0,
        size: 0,
        dexterity: 0,
        appearance: 0,
        intelligence: 0,
        power: 0,
        education: 0,
    },
    skills: defaultSkills,
    luck: {
        value: 0,
        starting: 0,
    },
    sanity: 0,
    hitPoints: 0,
    magicPoints: 0,
    status: {
        temporaryInsanity: false,
        indefiniteInsanity: false,
        majorWound: false,
        unconscious: false,
        dying: false,
    },
    weapons: [
        {
            name: 'Unarmed',
            damage: '1d3 + {damageBonus}',
            range: 'Touch',
            attacks: '1',
            ammo: null,
            malfunction: null,
            notes: '',
            skill: 'Fighting (Brawl)',
            reference: 'CoC-IH:250',
            official: true,
            owner: undefined,
            scope: 'public',
        },
    ],
    backstory: {
        description: '',
        ideology: '',
        significantPeople: '',
        meaningfulLocations: '',
        treasuredPossession: '',
        traits: '',
        injuries: '',
        phobias: '',
        arcaneTomes: '',
        encounters: '',
    },
    gear: [],
    wealth: {
        cash: 0,
        assets: '',
        spendingLevel: '',
    },
};

//----------------------------------------------------------------------------------------------------------------------
// System Definition
//----------------------------------------------------------------------------------------------------------------------

const cocDefinition : SystemDefinition<CoCSystemDetails> & { detailsSchema : typeof CoCDetailsSchema } = {
    detailsSchema: CoCDetailsSchema,
    id: 'coc',
    name: 'Call of Cthulhu',
    description: 'In Call of Cthulhu, you take on the role of everyday people who become investigators of the '
        + 'unknown—whether they are prepared or not. The mysterious places, people, and situations you encounter are '
        + 'often not what they seem—you and your friends are the only thing standing in the way of diabolical cults '
        + 'and cosmic monsters from beyond space!',
    defaults: cocDefaults,
    status: SupportStatus.Alpha,
    supplements: {
        weapon: { schema: WeaponDataSchema },
        spell: { schema: SpellDataSchema },
        tome: { schema: TomeDataSchema },
        gear: { schema: GearDataSchema },
        occupation: { schema: OccupationDataSchema },
    },
};

export default cocDefinition;

//----------------------------------------------------------------------------------------------------------------------
