//----------------------------------------------------------------------------------------------------------------------
// Login Page Tests
//----------------------------------------------------------------------------------------------------------------------

import { type Page, expect, test } from '@playwright/test';

//----------------------------------------------------------------------------------------------------------------------

// What a server offers depends on its settings, so it's supplied here.
async function mockProviders(
    page : Page,
    providers : { id : string, name : string }[],
    local ?: { sendsMail : boolean }
) : Promise<void>
{
    await page.route('**/auth/options', (route) => route.fulfill({ json: { providers, local } }));
}

//----------------------------------------------------------------------------------------------------------------------

test.describe('Login Page', () =>
{
    test('the header sign-in button leads to the login page', async ({ page }) =>
    {
        await mockProviders(page, [ { id: 'google', name: 'Google' } ]);
        await page.goto('/');

        await page.locator('#login').getByText('Sign In')
            .click();

        await expect(page).toHaveURL(/\/login$/);
        await expect(page.getByRole('heading', { name: /sign in to rpgkeeper/i })).toBeVisible();
    });

    test('both home page buttons lead to the login page', async ({ page }) =>
    {
        await mockProviders(page, [ { id: 'google', name: 'Google' } ]);

        for(const index of [ 0, 1 ])
        {
            /* eslint-disable no-await-in-loop */
            await page.goto('/');
            const buttons = page.locator('#main-page a', { hasText: 'Sign in or create an account' });
            await expect(buttons).toHaveCount(2);

            await buttons.nth(index).click();
            await expect(page).toHaveURL(/\/login$/);
            /* eslint-enable no-await-in-loop */
        }
    });

    test('the account page sends a signed-out visitor to the login page', async ({ page }) =>
    {
        await page.goto('/account');
        await expect(page).toHaveURL(/\/login$/);
    });

    test('signing out from the account page goes home', async ({ page }) =>
    {
        await page.goto('/');
        const response = await page.request.post('/auth/dev/login');
        expect(response.ok()).toBeTruthy();

        // The page's old address still works.
        await page.goto('/settings');
        await expect(page).toHaveURL(/\/account$/);

        await page.locator('#profile-dropdown').click();
        await page.getByText('Sign Out').click();

        await expect(page).toHaveURL(/:\d+\/$/);
        await expect(page.locator('#login').getByText('Sign In')).toBeVisible();
    });

    test('offers a button for each enabled provider', async ({ page }) =>
    {
        await mockProviders(page, [ { id: 'google', name: 'Google' }, { id: 'discord', name: 'Discord' } ]);
        await page.goto('/login');

        const google = page.getByRole('button', { name: /continue with google/i });
        const discord = page.getByRole('button', { name: /continue with discord/i });

        await expect(google).toHaveAttribute('href', '/auth/login/google');
        await expect(discord).toHaveAttribute('href', '/auth/login/discord');
    });

    test('says so when no providers are set up', async ({ page }) =>
    {
        await mockProviders(page, []);
        await page.goto('/login');

        await expect(page.getByText(/no sign-in options are set up/i)).toBeVisible();
    });

    test('offers an email and password form when local accounts are on', async ({ page }) =>
    {
        await mockProviders(page, [], { sendsMail: true });
        await page.goto('/login?verified=true');

        await expect(page.getByText(/your email address is verified/i)).toBeVisible();
        await expect(page.getByLabel('Password')).toBeVisible();
        await expect(page.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/sign-up');
        await expect(page.getByRole('link', { name: /forgot your password/i }))
            .toHaveAttribute('href', '/reset-password');
    });

    test('has no form when local accounts are off', async ({ page }) =>
    {
        await mockProviders(page, [ { id: 'google', name: 'Google' } ]);
        await page.goto('/login');

        await expect(page.getByRole('button', { name: /continue with google/i })).toBeVisible();
        await expect(page.getByLabel('Password')).toHaveCount(0);
    });

    test('explains a failed sign-in without echoing text from the URL', async ({ page }) =>
    {
        await mockProviders(page, [ { id: 'discord', name: 'Discord' } ]);
        await page.goto('/login?error=email_not_verified&error_description=Call+this+number');

        await expect(page.getByText(/has not been verified/i)).toBeVisible();
        await expect(page.getByText(/call this number/i)).toHaveCount(0);
    });

    test('sends a signed-in user on to the dashboard', async ({ page }) =>
    {
        await page.goto('/');
        const response = await page.request.post('/auth/dev/login');
        expect(response.ok()).toBeTruthy();

        await page.goto('/login');

        await expect(page).toHaveURL(/\/dashboard$/);
    });
});

//----------------------------------------------------------------------------------------------------------------------
