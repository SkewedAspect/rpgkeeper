//----------------------------------------------------------------------------------------------------------------------
// Character Save Queue Tests
//----------------------------------------------------------------------------------------------------------------------

import type { Locator, Page, Response } from '@playwright/test';

import { expect, test } from './fixtures';

//----------------------------------------------------------------------------------------------------------------------

const SAVE_URL = '**/api/characters/*';

// The condition buttons save on every click, which makes them the quickest way to several edits in a row.
const CONDITIONS = [ 'Stagg.', 'Immob.', 'Disor.' ];

//----------------------------------------------------------------------------------------------------------------------

function condition(page : Page, name : string) : Locator
{
    return page.locator('#eote-wounds-block').getByRole('button', { name });
}

async function expectConditions(page : Page, names : string[]) : Promise<void>
{
    for(const name of CONDITIONS)
    {
        const expected = names.includes(name) ? /btn-warning/ : /btn-outline-secondary/;

        // eslint-disable-next-line no-await-in-loop -- the checks share one page
        await expect(condition(page, name)).toHaveClass(expected);
    }
}

async function expectStoredConditions(page : Page, names : string[]) : Promise<void>
{
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expectConditions(page, names);
}

function isStored(resp : Response) : boolean
{
    return resp.request().method() === 'PATCH' && resp.ok();
}

// Holds every save back until `until` settles, then lets it through, or drops it if its turn (from 0) is in `failures`.
async function holdSaves(page : Page, until : () => Promise<void>, failures : number[] = []) : Promise<void>
{
    let count = 0;
    await page.route(SAVE_URL, async (route) =>
    {
        if(route.request().method() !== 'PATCH')
        {
            return route.continue();
        }

        const turn = count++;
        await until();

        return failures.includes(turn) ? route.abort() : route.continue();
    });
}

function slowConnection() : Promise<void>
{
    return new Promise((resolve) => { setTimeout(resolve, 300); });
}

// Goes through the site's own links, since loading a page afresh would throw away the saves still waiting.
async function openFromList(page : Page, charID : string) : Promise<void>
{
    await page.locator('a[href="/characters"]').first()
        .click();
    await page.locator(`a[href="/characters/${ charID }"]`).click();
    await page.waitForURL(`**/characters/${ charID }`);
    await expect(page.locator('#eote-wounds-block')).toBeVisible();
}

//----------------------------------------------------------------------------------------------------------------------

test.describe('Character Save Queue', () =>
{
    test('should keep every change made while a save is still on its way', async ({ page, character }) =>
    {
        const charID = await character.create(`Hasty ${ Date.now() }`, 'eote');
        await character.goto(charID);
        await holdSaves(page, slowConnection);

        for(const name of CONDITIONS)
        {
            /* eslint-disable no-await-in-loop -- the clicks come one after the other */
            await condition(page, name).click();
            await page.waitForTimeout(120);
            /* eslint-enable no-await-in-loop */
        }

        // Long enough for every save, and for the server's copies of them to come back over the socket.
        await page.waitForTimeout(1500);
        await expectConditions(page, CONDITIONS);
        await expectStoredConditions(page, CONDITIONS);
    });

    test('should keep a change made while new gear is still being saved', async ({ page, character }) =>
    {
        const charID = await character.create(`Packrat ${ Date.now() }`, 'eote');
        await character.goto(charID);

        const gear = page.locator('#eote-gear-block');
        await gear.getByRole('button', { name: /add/i }).click();

        const modal = page.locator('.modal.show');
        await modal.getByPlaceholder('Search or enter name...').fill('Lucky Charm');

        let release = () : void => undefined;
        const released = new Promise<void>((resolve) => { release = resolve; });
        await holdSaves(page, () => released);

        await modal.getByRole('button', { name: /^(add|save|ok)$/i }).click();
        await modal.waitFor({ state: 'hidden', timeout: 5000 });
        await condition(page, 'Stagg.').click();
        release();

        await page.waitForTimeout(1500);
        await expect(gear).toContainText('Lucky Charm');
        await expectStoredConditions(page, [ 'Stagg.' ]);
        await expect(gear).toContainText('Lucky Charm');
    });

    test('should store every change when a save fails with another one behind it', async ({ page, character }) =>
    {
        const charID = await character.create(`Flaky ${ Date.now() }`, 'eote');
        await character.goto(charID);
        await holdSaves(page, slowConnection, [ 0 ]);

        const stored = page.waitForResponse(isStored, { timeout: 5000 });
        await condition(page, 'Stagg.').click();
        await condition(page, 'Immob.').click();
        await stored;

        // The second save carries both changes, so nothing was lost and there is nothing to report.
        await expect(page.getByText('could not be saved')).toHaveCount(0);
        await expectConditions(page, [ 'Stagg.', 'Immob.' ]);
        await expectStoredConditions(page, [ 'Stagg.', 'Immob.' ]);
    });

    test('should report a failed save and still store the next change', async ({ page, character }) =>
    {
        const charID = await character.create(`Offline ${ Date.now() }`, 'eote');
        await character.goto(charID);
        await holdSaves(page, slowConnection, [ 0 ]);

        await condition(page, 'Stagg.').click();
        await expect(page.getByText('could not be saved')).toBeVisible();

        // The flashing disk next to the system's name is up for as long as something is being saved.
        await expect(page.locator('.main-tabs .flash')).toHaveCount(0);

        const stored = page.waitForResponse(isStored, { timeout: 5000 });
        await condition(page, 'Immob.').click();
        await stored;

        await expectStoredConditions(page, [ 'Stagg.', 'Immob.' ]);
    });

    test('should keep a change when the sheet is left and opened again during its save', async ({ page, character }) =>
    {
        const charID = await character.create(`Restless ${ Date.now() }`, 'eote');
        await character.goto(charID);

        let release = () : void => undefined;
        const released = new Promise<void>((resolve) => { release = resolve; });
        await holdSaves(page, () => released);

        await condition(page, 'Stagg.').click();
        await openFromList(page, charID);
        await expectConditions(page, [ 'Stagg.' ]);
        await condition(page, 'Immob.').click();
        release();

        await page.waitForTimeout(1500);
        await expectConditions(page, [ 'Stagg.', 'Immob.' ]);
        await expectStoredConditions(page, [ 'Stagg.', 'Immob.' ]);
    });

    test('should store both of two characters saved close together', async ({ page, character }) =>
    {
        const firstID = await character.create(`Twin One ${ Date.now() }`, 'eote');
        const secondID = await character.create(`Twin Two ${ Date.now() }`, 'eote');
        await character.goto(firstID);

        let release = () : void => undefined;
        const released = new Promise<void>((resolve) => { release = resolve; });
        await holdSaves(page, () => released);

        await condition(page, 'Stagg.').click();
        await openFromList(page, secondID);
        await condition(page, 'Disor.').click();
        await openFromList(page, firstID);
        await condition(page, 'Immob.').click();
        release();

        await page.waitForTimeout(1500);
        await expectConditions(page, [ 'Stagg.', 'Immob.' ]);
        await expectStoredConditions(page, [ 'Stagg.', 'Immob.' ]);

        await character.goto(secondID);
        await expectConditions(page, [ 'Disor.' ]);
    });

    test('should show a change made on another device', async ({ page, character, browser, baseURL }) =>
    {
        const charID = await character.create(`Shared ${ Date.now() }`, 'eote');
        await character.goto(charID);

        // A save of our own first, so that this also covers the queue letting go of the character again.
        const stored = page.waitForResponse(isStored);
        await condition(page, 'Stagg.').click();
        await stored;

        const context = await browser.newContext({ baseURL });
        try
        {
            const otherPage = await context.newPage();
            await otherPage.goto('/');
            const login = await otherPage.evaluate(async () =>
            {
                const resp = await fetch('/auth/dev/login', { method: 'POST' });
                return resp.ok;
            });
            expect(login).toBeTruthy();

            await otherPage.goto(`/characters/${ charID }`);
            await expectConditions(otherPage, [ 'Stagg.' ]);
            await condition(otherPage, 'Disor.').click();

            await expectConditions(page, [ 'Stagg.', 'Disor.' ]);
        }
        finally
        {
            await context.close();
        }
    });
});

//----------------------------------------------------------------------------------------------------------------------
