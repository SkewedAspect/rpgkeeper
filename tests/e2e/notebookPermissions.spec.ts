//----------------------------------------------------------------------------------------------------------------------
// Notebook Permission Tests
//----------------------------------------------------------------------------------------------------------------------

import { expect, test } from './fixtures';

//----------------------------------------------------------------------------------------------------------------------

test.describe('Notebook Permissions', () =>
{
    test('should only offer changes to the owner and admins', async ({ page, browser, character }) =>
    {
        const charID = await character.create('Notes Permission Test', 'eote');

        const signIns = [
            { path: undefined, buttonCount: 0 },
            { path: '/auth/dev/login', buttonCount: 1 },
            { path: '/auth/dev/admin-login', buttonCount: 1 },
        ];

        for(const { path, buttonCount } of signIns)
        {
            /* eslint-disable no-await-in-loop */
            const context = await browser.newContext({ baseURL: new URL(page.url()).origin });
            if(path) { expect((await context.request.post(path)).ok()).toBeTruthy(); }

            const viewer = await context.newPage();
            await viewer.goto(`/characters/${ charID }`);
            await viewer.getByRole('tab', { name: /notes/i }).click();
            await expect(viewer.getByText('No pages found.')).toBeVisible();
            await expect(viewer.locator('#notes').getByRole('button', { name: /new/i })).toHaveCount(buttonCount);
            await context.close();
            /* eslint-enable no-await-in-loop */
        }
    });
});

//----------------------------------------------------------------------------------------------------------------------
