//----------------------------------------------------------------------------------------------------------------------
// Tests for the Call of Cthulhu Skills Engine
//----------------------------------------------------------------------------------------------------------------------

import { expect } from 'chai';

import {
    applyEra,
    formatEra,
    formatSkillName,
    listAvailableSkills,
} from '../../../src/systems/src/coc/engines/skills.ts';
import { twentiesSkills } from '../../../src/systems/src/coc/definition.ts';
import type { CoCSkill } from '../../../src/systems/src/coc/models.ts';

//----------------------------------------------------------------------------------------------------------------------

function listNames(skills : CoCSkill[]) : string[]
{
    return skills.map((skill) => skill.name);
}

//----------------------------------------------------------------------------------------------------------------------

describe('CoC skills', () =>
{
    describe('formatEra()', () =>
    {
        it('names each era', () =>
        {
            expect(formatEra('1920s')).to.equal('1920s');
            expect(formatEra('modern')).to.equal('Modern');
        });
    });

    describe('applyEra()', () =>
    {
        it('adds the modern skills when moving to the modern era', () =>
        {
            const names = listNames(applyEra(twentiesSkills, '1920s', 'modern'));

            expect(names).to.include('Computer Use');
            expect(names).to.include('Electronics');
            expect(names).to.have.length(twentiesSkills.length + 2);
        });

        it('drops untouched modern skills when moving back to the 1920s', () =>
        {
            const modern = applyEra(twentiesSkills, '1920s', 'modern');
            expect(listNames(applyEra(modern, 'modern', '1920s'))).to.deep.equal(listNames(twentiesSkills));
        });

        it('keeps a modern skill that has points in it or has been used', () =>
        {
            const modern = applyEra(twentiesSkills, '1920s', 'modern').map((skill) =>
            {
                if(skill.name === 'Computer Use') { return { ...skill, value: 40 }; }
                if(skill.name === 'Electronics') { return { ...skill, used: true }; }
                return skill;
            });

            const names = listNames(applyEra(modern, 'modern', '1920s'));
            expect(names).to.include('Computer Use');
            expect(names).to.include('Electronics');
        });

        it('does not add a skill the sheet already has under different casing', () =>
        {
            const skills : CoCSkill[] = [ { name: 'computer use', defaultValue: 5, value: 30, used: false } ];
            const names = listNames(applyEra(skills, '1920s', 'modern'));

            expect(names.filter((name) => name.toLowerCase() === 'computer use')).to.have.length(1);
        });

        it('does not bring back standard skills that were removed from the sheet', () =>
        {
            const skills = twentiesSkills.filter((skill) => skill.name !== 'Accounting');
            expect(listNames(applyEra(skills, '1920s', 'modern'))).to.not.include('Accounting');
        });

        it('leaves the list it was given alone', () =>
        {
            const before = listNames(twentiesSkills);
            applyEra(twentiesSkills, '1920s', 'modern');

            expect(listNames(twentiesSkills)).to.deep.equal(before);
        });
    });

    describe('listAvailableSkills()', () =>
    {
        it('groups the specializations by family, with the stragglers last', () =>
        {
            const labels = listAvailableSkills(twentiesSkills, '1920s').map((group) => group.label);
            expect(labels).to.deep.equal([ 'Art and Craft', 'Fighting', 'Firearms', 'Science', 'Other' ]);
        });

        it('leaves out skills the sheet already has', () =>
        {
            const skills : CoCSkill[] = [
                ...twentiesSkills,
                { name: 'Science (Biology)', defaultValue: 1, value: 1, used: false },
            ];

            const science = listAvailableSkills(skills, '1920s').find((group) => group.label === 'Science');
            expect(listNames(science?.skills ?? [])).to.not.include('Science (Biology)');
            expect(listNames(science?.skills ?? [])).to.include('Science (Botany)');
        });

        it('offers standard skills that have gone missing, first', () =>
        {
            const skills = twentiesSkills.filter((skill) => skill.name !== 'Accounting');
            const [ first ] = listAvailableSkills(skills, '1920s');

            expect(first?.label).to.equal('Standard');
            expect(listNames(first?.skills ?? [])).to.deep.equal([ 'Accounting' ]);
        });

        it('offers the modern skills only in the modern era', () =>
        {
            const [ first ] = listAvailableSkills(twentiesSkills, 'modern');

            expect(first?.label).to.equal('Standard');
            expect(listNames(first?.skills ?? [])).to.deep.equal([ 'Computer Use', 'Electronics' ]);
        });

        it('sorts each group by name', () =>
        {
            const science = listAvailableSkills(twentiesSkills, '1920s').find((group) => group.label === 'Science');
            const names = listNames(science?.skills ?? []);

            expect(names).to.deep.equal([ ...names ].sort((nameA, nameB) => nameA.localeCompare(nameB)));
        });
    });

    describe('formatSkillName()', () =>
    {
        it('puts the specialization in brackets after the family', () =>
        {
            expect(formatSkillName({ name: 'Language', defaultValue: 1 }, ' French ')).to.equal('Language (French)');
        });

        it('uses the name as it is when there is no family', () =>
        {
            expect(formatSkillName(null, ' Hypnosis ')).to.equal('Hypnosis');
        });

        it('is empty when no name was given', () =>
        {
            expect(formatSkillName({ name: 'Language', defaultValue: 1 }, '  ')).to.equal('');
        });
    });
});

//----------------------------------------------------------------------------------------------------------------------
