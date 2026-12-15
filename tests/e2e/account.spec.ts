//----------------------------------------------------------------------------------------------------------------------
// Account Page Tests
//----------------------------------------------------------------------------------------------------------------------

import type { Page, Route } from '@playwright/test';

import { expect, test } from './fixtures';

//----------------------------------------------------------------------------------------------------------------------

interface Method
{
    id : string;
    name : string;
    linkedOn ?: string;
    canUnlink : boolean;
}

const LINKED_ON = '2026-12-01T12:00:00.000Z';

// The dev login has nothing linked, and which providers exist depends on the server's credentials.
async function mockMethods(page : Page, methods : Method[]) : Promise<void>
{
    await page.route('**/auth/methods', (route) => route.fulfill({ json: methods }));
}

async function mockProvider(page : Page, handler : (route : Route) => Promise<void>) : Promise<void>
{
    await page.route('**/auth/methods/*', handler);
}

//----------------------------------------------------------------------------------------------------------------------

test.describe('Account Page', () =>
{
    test('the user menu leads to it', async ({ page }) =>
    {
        await page.locator('#profile-dropdown').click();
        await page.locator('#login').getByText('Account', { exact: true })
            .click();

        await expect(page).toHaveURL(/\/account$/);
        await expect(page.getByRole('heading', { name: 'Account' })).toBeVisible();
    });

    test('offers to link what is not linked, and protects the only way in', async ({ page }) =>
    {
        await mockMethods(page, [
            { id: 'google', name: 'Google', linkedOn: LINKED_ON, canUnlink: false },
            { id: 'discord', name: 'Discord', canUnlink: false },
        ]);
        await page.goto('/account');

        await expect(page.locator('[data-provider="google"]')).toContainText('Your only way to sign in');
        await expect(page.getByRole('button', { name: 'Unlink Google' })).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Link Discord' })).toBeVisible();
    });

    test('linking sends the browser to the provider', async ({ page }) =>
    {
        await mockMethods(page, [ { id: 'discord', name: 'Discord', canUnlink: false } ]);
        await mockProvider(page, (route) => route.fulfill({ json: { url: '/news?from=provider' } }));
        await page.goto('/account');

        await page.getByRole('button', { name: 'Link Discord' }).click();

        await expect(page).toHaveURL(/\/news\?from=provider$/);
    });

    test('unlinking updates the list', async ({ page }) =>
    {
        const google = { id: 'google', name: 'Google', linkedOn: LINKED_ON, canUnlink: true };
        await mockMethods(page, [ google, { id: 'discord', name: 'Discord', linkedOn: LINKED_ON, canUnlink: true } ]);
        await mockProvider(page, async (route) =>
        {
            expect(route.request().method()).toBe('DELETE');
            await mockMethods(page, [
                { ...google, canUnlink: false },
                { id: 'discord', name: 'Discord', canUnlink: false },
            ]);
            await route.fulfill({ json: { status: true } });
        });
        await page.goto('/account');

        await page.getByRole('button', { name: 'Unlink Discord' }).click();

        await expect(page.getByRole('button', { name: 'Link Discord', exact: true })).toBeVisible();
        await expect(page.locator('[data-provider="google"]')).toContainText('Your only way to sign in');
    });

    test('explains when a recent sign-in is needed', async ({ page }) =>
    {
        await mockMethods(page, [ { id: 'discord', name: 'Discord', linkedOn: LINKED_ON, canUnlink: true } ]);
        await mockProvider(page, (route) => route.fulfill({ status: 403, json: { code: 'SESSION_NOT_FRESH' } }));
        await page.goto('/account');

        await page.getByRole('button', { name: 'Unlink Discord' }).click();

        await expect(page.getByText(/sign out and back in/i)).toBeVisible();
    });

    test('explains a login that belongs to another account', async ({ page }) =>
    {
        await mockMethods(page, [ { id: 'discord', name: 'Discord', canUnlink: false } ]);
        await page.goto('/account?error=account_already_linked_to_different_user&error_description=Call+this+number');

        await expect(page.getByText(/belongs to a different rpgkeeper account/i)).toBeVisible();
        await expect(page.getByText(/call this number/i)).toHaveCount(0);
    });
});

//----------------------------------------------------------------------------------------------------------------------
