//----------------------------------------------------------------------------------------------------------------------
// CoC Skills Engine
//----------------------------------------------------------------------------------------------------------------------

// Models
import type { CoCEra, CoCSkill, CoCSkillFamily, CoCSkillGroup } from '../models.ts';

// Definitions
import { modernSkills, specializations, twentiesSkills } from '../definition.ts';

//----------------------------------------------------------------------------------------------------------------------

const STANDARD_GROUP_LABEL = 'Standard';
const OTHER_GROUP_LABEL = 'Other';

const FAMILY_PATTERN = /^(.+?)\s*\(.+\)$/;

//----------------------------------------------------------------------------------------------------------------------

function normalizeName(name : string) : string
{
    return name.trim().toLowerCase();
}

function hasSkill(skills : CoCSkill[], name : string) : boolean
{
    const wanted = normalizeName(name);
    return skills.some((skill) => normalizeName(skill.name) === wanted);
}

function isUntouched(skill : CoCSkill) : boolean
{
    return !skill.used && (skill.value === null || skill.value === skill.defaultValue);
}

//----------------------------------------------------------------------------------------------------------------------

export function formatEra(era : CoCEra) : string
{
    return era === 'modern' ? 'Modern' : '1920s';
}

export function listEraSkills(era : CoCEra) : CoCSkill[]
{
    return era === 'modern' ? modernSkills : twentiesSkills;
}

/**
 * Move a skill list to another era: the skills only the new era has are added, and the ones only the old era had
 * are dropped, unless the investigator has put points into them or used them.
 */
export function applyEra(skills : CoCSkill[], fromEra : CoCEra, toEra : CoCEra) : CoCSkill[]
{
    const fromSkills = listEraSkills(fromEra);
    const toSkills = listEraSkills(toEra);

    const kept = skills.filter((skill) =>
    {
        const isLeaving = hasSkill(fromSkills, skill.name) && !hasSkill(toSkills, skill.name);
        return !(isLeaving && isUntouched(skill));
    });

    const added = toSkills
        .filter((skill) => !hasSkill(fromSkills, skill.name) && !hasSkill(kept, skill.name))
        .map((skill) => ({ ...skill }));

    return [ ...kept, ...added ];
}

/**
 * The known skills the sheet doesn't have yet, grouped for a picker: the era's standard skills that have gone
 * missing first, then the specializations by family.
 */
export function listAvailableSkills(skills : CoCSkill[], era : CoCEra) : CoCSkillGroup[]
{
    const groupMap = new Map<string, CoCSkill[]>();
    const addToGroup = (label : string, skill : CoCSkill) : void =>
    {
        groupMap.set(label, [ ...(groupMap.get(label) ?? []), { ...skill } ]);
    };

    for(const skill of listEraSkills(era))
    {
        if(!hasSkill(skills, skill.name))
        {
            addToGroup(STANDARD_GROUP_LABEL, skill);
        }
    }

    for(const skill of specializations)
    {
        if(!hasSkill(skills, skill.name))
        {
            addToGroup(FAMILY_PATTERN.exec(skill.name)?.[1] ?? OTHER_GROUP_LABEL, skill);
        }
    }

    // "Other" holds the stragglers, so it reads best last whatever order the definitions came in.
    return [ ...groupMap.entries() ]
        .map(([ label, groupSkills ]) =>
        {
            return { label, skills: groupSkills.sort((skillA, skillB) => skillA.name.localeCompare(skillB.name)) };
        })
        .sort((groupA, groupB) =>
        {
            return Number(groupA.label === OTHER_GROUP_LABEL) - Number(groupB.label === OTHER_GROUP_LABEL);
        });
}

/**
 * Look a skill up among the ones the rules define, whatever the era. A weapon names its skill as free text, so the
 * match forgives case and stray spaces.
 */
export function findKnownSkill(name : string) : CoCSkill | undefined
{
    const wanted = normalizeName(name);
    return [ ...modernSkills, ...specializations ].find((skill) => normalizeName(skill.name) === wanted);
}

export function findSkill(skills : CoCSkill[], name : string) : CoCSkill | undefined
{
    const wanted = normalizeName(name);
    return skills.find((skill) => normalizeName(skill.name) === wanted);
}

/** Name a skill within a family: `Science` and `Xenobiology` make `Science (Xenobiology)`. */
export function formatSkillName(family : CoCSkillFamily | null, name : string) : string
{
    const trimmed = name.trim();
    return family && trimmed ? `${ family.name } (${ trimmed })` : trimmed;
}

//----------------------------------------------------------------------------------------------------------------------
