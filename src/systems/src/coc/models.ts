//----------------------------------------------------------------------------------------------------------------------
// Call of Cthulhu Models
//----------------------------------------------------------------------------------------------------------------------

import type { Supplement } from '@rpgk/core';

//----------------------------------------------------------------------------------------------------------------------

export const validCoCCharacteristicNames = [
    'strength',
    'dexterity',
    'intelligence',
    'constitution',
    'appearance',
    'power',
    'size',
    'education',
] as const;

export type CoCCharacteristicName = typeof validCoCCharacteristicNames[number];

export const cocEras = [ '1920s', 'modern' ] as const;

export type CoCEra = typeof cocEras[number];

export interface CoCBackstory
{
    description : string;
    ideology : string;
    significantPeople : string;
    meaningfulLocations : string;
    treasuredPossession : string;
    traits : string;
    injuries : string;
    phobias : string;
    arcaneTomes : string;
    encounters : string;
}

export interface CoCSkill
{
    name : string;
    defaultValue : number | null;
    characteristic ?: CoCCharacteristicName;
    half ?: boolean;
    value : number | null;
    used : boolean;
}

/** A group of skills sharing a name, told apart by what is in the brackets: `Science (Biology)`. */
export interface CoCSkillFamily
{
    name : string;

    /** The base every member starts from, or null when each member has its own (the weapon skills). */
    defaultValue : number | null;
}

export interface CoCSkillGroup
{
    label : string;
    skills : CoCSkill[];
}

export type CoCCharacteristics
    = Record<typeof validCoCCharacteristicNames[number], number>;

export interface CoCLuck
{
    value : number;
    starting : number;
}

export interface CoCStatus
{
    temporaryInsanity : boolean;
    indefiniteInsanity : boolean;
    majorWound : boolean;
    unconscious : boolean;
    dying : boolean;
}

/** Something on the sheet asking to be rolled against. */
export interface CoCRollRequest
{
    name : string;
    target : number;

    /** Set when the roll is against a skill, so a success can earn that skill its improvement check. */
    skillName ?: string;
}

/** The values that move during play. Their ceilings are derived, not stored. */
export type CoCTrackedStats = Pick<CoCSystemDetails, 'hitPoints' | 'magicPoints' | 'sanity' | 'luck'>;

export interface CocBiography
{
    age : number;
    birthplace : string;
    name : string;
    occupation : string;
    pronouns : string;
    residence : string;
}

export interface CoCWeapon extends Omit<Supplement, 'id'>
{
    name : string;
    damage : string;
    range : string;
    attacks : string;
    ammo : string | null;
    malfunction : number | null;
    skill : string;
    notes ?: string;
    reference ?: string | string[];
}

/** A weapon in the library, as opposed to the copy of one an investigator carries. */
export type CoCWeaponSupplement = Supplement & CoCWeapon;

/** One piece of a weapon's damage entry. Pieces that are only words or a blast radius have nothing to roll. */
export interface CoCDamagePart
{
    text : string;
    expression : string | null;
}

export interface CoCWealth
{
    cash : number;
    assets : string;
    spendingLevel : string;
}

export interface CoCSystemDetails
{
    biography : CocBiography;
    era : CoCEra;
    characteristics : CoCCharacteristics;
    skills : CoCSkill[];
    luck : CoCLuck;
    sanity : number;
    hitPoints : number;
    magicPoints : number;
    status : CoCStatus;
    weapons : CoCWeapon[];
    backstory : CoCBackstory;
    gear : string[];
    wealth : CoCWealth;
}

//----------------------------------------------------------------------------------------------------------------------
