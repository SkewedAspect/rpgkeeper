//----------------------------------------------------------------------------------------------------------------------
// Call of Cthulhu Character Tests
//----------------------------------------------------------------------------------------------------------------------

import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';

//----------------------------------------------------------------------------------------------------------------------

// STR + SIZ of 140 gives a +1d4 damage bonus, CON + SIZ of 120 gives 12 hit points, and POW 60 gives 12 magic points.
const CHARACTERISTICS = {
    strength: 70,
    dexterity: 60,
    intelligence: 60,
    constitution: 50,
    appearance: 50,
    power: 60,
    size: 70,
    education: 70,
};

//----------------------------------------------------------------------------------------------------------------------

async function saveModal(page : Page) : Promise<void>
{
    const modal = page.locator('.modal.show').last();
    await modal.getByRole('button', { name: /save/i }).click();
    await modal.waitFor({ state: 'hidden', timeout: 5000 });
}

async function waitForSave(page : Page) : Promise<void>
{
    await page.waitForResponse((response) =>
    {
        return response.request().method() === 'PATCH' && response.url().includes('/api/characters/');
    });
}

async function openEditor(page : Page, blockID : string) : Promise<void>
{
    await page.locator(`#${ blockID }`).getByRole('button', { name: /edit/i })
        .click();
    await page.locator('.modal.show').waitFor({ state: 'visible', timeout: 5000 });
}

async function setCharacteristics(page : Page) : Promise<void>
{
    await openEditor(page, 'coc-chars-block');

    for(const [ name, value ] of Object.entries(CHARACTERISTICS))
    {
        // eslint-disable-next-line no-await-in-loop -- the inputs are filled in one at a time
        await page.locator(`#${ name }-input`).fill(`${ value }`);
    }

    await saveModal(page);
}

async function setStartingStats(page : Page) : Promise<void>
{
    await openEditor(page, 'coc-stats-block');
    await page.locator('#coc-fill-stats-btn').click();
    await saveModal(page);
}

//----------------------------------------------------------------------------------------------------------------------

test.describe('Call of Cthulhu Character Sheet', () =>
{
    test('should create a CoC character and view the character sheet', async ({ page, character }) =>
    {
        const charID = await character.create(`Investigator ${ Date.now() }`, 'coc');
        await character.goto(charID);

        await expect(page.locator('#coc-character')).toBeVisible();
        await expect(page.locator('#coc-chars-block')).toBeVisible();
        await expect(page.locator('#coc-rolls-block')).toBeVisible();
        await expect(page.locator('#coc-skills-block')).toBeVisible();
        await expect(page.locator('#coc-weapons-block')).toBeVisible();
        await expect(page.locator('#coc-stats-block')).toBeVisible();

        // A new investigator can always throw a punch.
        await expect(page.locator('#coc-weapons-block').getByText('Unarmed')).toBeVisible();
    });

    test('should work out the derived stats from the characteristics', async ({ page, character }) =>
    {
        const charID = await character.create(`Derived ${ Date.now() }`, 'coc');
        await character.goto(charID);

        await setCharacteristics(page);

        await expect(page.locator('#coc-combat-block')).toContainText('+1d4');
        await expect(page.locator('#coc-hitPoints-tracker')).toContainText('/ 12');
        await expect(page.locator('#coc-magicPoints-tracker')).toContainText('/ 12');

        // Dodge starts at half DEX and Language (Own) at EDU.
        const skills = page.locator('#coc-skills-block');
        await expect(skills.locator('tr', { hasText: 'Dodge' }).locator('td')
            .nth(1)).toHaveText('30');
        await expect(skills.locator('tr', { hasText: 'Language (Own)' }).locator('td')
            .nth(1)).toHaveText('70');

        // The unarmed attack picks the damage bonus up.
        await expect(page.locator('#coc-weapons-block')).toContainText('1d3 + 1d4');
    });

    test('should track damage and flag a major wound', async ({ page, character }) =>
    {
        const charID = await character.create(`Wounded ${ Date.now() }`, 'coc');
        await character.goto(charID);

        await setCharacteristics(page);
        await setStartingStats(page);

        const hitPoints = page.locator('#coc-hitPoints-tracker');
        await expect(hitPoints).toContainText('12 / 12');

        // Half of maximum hit points in one hit is a major wound.
        await page.getByLabel('Hit Points amount').fill('6');
        const saved = waitForSave(page);
        await page.getByRole('button', { name: 'Take damage from a single hit' }).click();

        await expect(hitPoints).toContainText('6 / 12');
        await expect(page.getByTitle('Major Wound')).toHaveClass(/btn-warning/);

        // It was saved, not just shown. Reloading before the save has answered would cancel it.
        await saved;
        await page.reload();
        await page.waitForLoadState('networkidle');

        await expect(page.locator('#coc-hitPoints-tracker')).toContainText('6 / 12');
        await expect(page.getByTitle('Major Wound')).toHaveClass(/btn-warning/);
    });

    test('should roll a skill check from the sheet', async ({ page, character }) =>
    {
        const charID = await character.create(`Roller ${ Date.now() }`, 'coc');
        await character.goto(charID);

        const rolls = page.locator('#coc-rolls-block');
        await expect(page.locator('#coc-roll-check-btn')).toBeDisabled();

        await page.locator('#coc-skills-block tr', { hasText: 'Spot Hidden' }).click();

        await expect(rolls.locator('.check-name')).toHaveText('Spot Hidden');
        await expect(page.locator('#coc-roll-target')).toHaveValue('25');

        await page.locator('#coc-bonus-die-btn').click();
        await expect(rolls.locator('.extra-dice-label')).toContainText('1 bonus die');

        await page.locator('#coc-roll-check-btn').click();

        const entry = rolls.locator('.roll-entry').first();
        await expect(entry).toContainText('Spot Hidden');
        await expect(entry).toContainText('vs 25 / 12 / 5');
        await expect(entry).toContainText('1 bonus');
    });

    test('should treat a typed target as a custom roll', async ({ page, character }) =>
    {
        const charID = await character.create(`Custom Roll ${ Date.now() }`, 'coc');
        await character.goto(charID);

        const rolls = page.locator('#coc-rolls-block');
        await page.locator('#coc-skills-block tr', { hasText: 'Spot Hidden' }).click();
        await expect(rolls.locator('.check-name')).toHaveText('Spot Hidden');

        await page.locator('#coc-roll-target').fill('50');
        await expect(rolls.locator('.check-name')).toHaveText('Target');

        await page.locator('#coc-roll-check-btn').click();
        await expect(rolls.locator('.roll-entry').first()).toContainText('vs 50 / 25 / 10');
    });

    test('should change era and add a specialization', async ({ page, character }) =>
    {
        const charID = await character.create(`Scholar ${ Date.now() }`, 'coc');
        await character.goto(charID);

        const skills = page.locator('#coc-skills-block');
        await expect(skills.getByText('Computer Use')).not.toBeVisible();

        await openEditor(page, 'coc-skills-block');
        await page.locator('#coc-skills-era').selectOption('modern');
        await page.locator('#coc-add-skill-select').selectOption('Science (Biology)');
        await page.locator('#coc-add-skill-btn').click();
        await saveModal(page);

        await expect(skills.getByText('Computer Use')).toBeVisible();
        await expect(skills.getByText('Science (Biology)')).toBeVisible();
        await expect(skills.locator('.skill-summary')).toContainText('Modern era');
    });

    test('should refuse to save two skills with one name', async ({ page, character }) =>
    {
        const charID = await character.create(`Namesake ${ Date.now() }`, 'coc');
        await character.goto(charID);

        await openEditor(page, 'coc-skills-block');

        const modal = page.locator('.modal.show').last();
        const names = modal.getByPlaceholder('Skill name');
        const firstName = await names.nth(0).inputValue();

        await names.nth(1).fill(` ${ firstName } `);

        await expect(modal.locator('.name-error')).toContainText(`two skills named "${ firstName }"`);
        await expect(modal.getByRole('button', { name: /save/i })).toBeDisabled();
    });

    test('should keep the cursor in its row when a skill is added above it', async ({ page, character }) =>
    {
        const charID = await character.create(`Typist ${ Date.now() }`, 'coc');
        await character.goto(charID);

        await openEditor(page, 'coc-skills-block');

        const modal = page.locator('.modal.show').last();
        const names = modal.getByPlaceholder('Skill name');
        const firstName = await names.nth(0).inputValue();

        await names.nth(0).focus();
        await page.locator('#coc-add-skill-select').selectOption('Science (Biology)');
        await page.locator('#coc-add-skill-btn').click();
        await names.nth(1).focus();
        await page.locator('#coc-add-skill-select').selectOption('Science (Botany)');
        await page.locator('#coc-add-skill-btn').evaluate((button : HTMLElement) => button.click());

        // The row that had focus moved down one, and the focus went with it.
        await expect(names.nth(2)).toHaveValue(firstName);
        await expect(names.nth(2)).toBeFocused();
    });

    test('should not save a tracked stat below zero', async ({ page, character }) =>
    {
        const charID = await character.create(`Negative ${ Date.now() }`, 'coc');
        await character.goto(charID);

        await setCharacteristics(page);

        await openEditor(page, 'coc-stats-block');
        await page.locator('#hp-value-input').fill('-3');
        await saveModal(page);

        await expect(page.locator('#coc-hitPoints-tracker')).toContainText('0 / 12');
    });

    test('should carry two of the same weapon', async ({ page, character }) =>
    {
        const charID = await character.create(`Akimbo ${ Date.now() }`, 'coc');
        await character.goto(charID);

        await openEditor(page, 'coc-weapons-block');

        for(let count = 0; count < 2; count++)
        {
            /* eslint-disable no-await-in-loop -- the weapon is picked twice, one after the other */
            await page.locator('#coc-browse-weapons-btn').click();

            const browser = page.locator('.modal.show', { hasText: 'Browse Weapons' });
            await browser.locator('.list-group-item', { hasText: 'Thompson' }).click();
            await browser.getByRole('button', { name: /select/i }).click();
            await browser.waitFor({ state: 'hidden', timeout: 5000 });
            /* eslint-enable no-await-in-loop */
        }

        await saveModal(page);

        await expect(page.locator('#coc-weapons-block tr', { hasText: 'Thompson' })).toHaveCount(2);
    });

    test('should add a weapon from the library and roll its damage', async ({ page, character }) =>
    {
        const charID = await character.create(`Gunner ${ Date.now() }`, 'coc');
        await character.goto(charID);

        await openEditor(page, 'coc-weapons-block');
        await page.locator('#coc-browse-weapons-btn').click();

        const browser = page.locator('.modal.show', { hasText: 'Browse Weapons' });
        await browser.locator('.list-group-item', { hasText: 'Thompson' }).click();
        await browser.getByRole('button', { name: /select/i }).click();
        await browser.waitFor({ state: 'hidden', timeout: 5000 });

        await saveModal(page);

        const weapon = page.locator('#coc-weapons-block tr', { hasText: 'Thompson' });
        await expect(weapon).toBeVisible();

        // The investigator has no Submachine Gun skill, so the attack is at its base chance.
        await expect(weapon).toContainText('Firearms (Submachine Gun) 15');

        await weapon.getByRole('button', { name: /1d10 \+ 2/ }).click();
        await expect(page.locator('#coc-rolls-block .roll-entry').first()).toContainText('Thompson damage');
    });
});

//----------------------------------------------------------------------------------------------------------------------
