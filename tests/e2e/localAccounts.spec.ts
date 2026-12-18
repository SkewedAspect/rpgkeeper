//----------------------------------------------------------------------------------------------------------------------
// Local Account Tests
//----------------------------------------------------------------------------------------------------------------------

import { type Page, expect, test } from '@playwright/test';

//----------------------------------------------------------------------------------------------------------------------

const PASSWORD = 'first-test-password';
const NEW_PASSWORD = 'second-test-password';

async function signUp(page : Page, email : string) : Promise<void>
{
    await page.goto('/sign-up');
    await page.getByLabel('Display name').fill('Local Tester');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByLabel('Confirm password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Create account' }).click();
}

async function signIn(page : Page, email : string, password : string) : Promise<void>
{
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

async function signOut(page : Page) : Promise<void>
{
    await page.locator('#profile-dropdown').click();
    await page.getByText('Sign Out').click();
    await expect(page.locator('#login').getByText('Sign In')).toBeVisible();
}

//----------------------------------------------------------------------------------------------------------------------

test.describe('Local Accounts', () =>
{
    test('can be made, signed in to, and given a new password', async ({ page }) =>
    {
        const options = await (await page.request.get('/auth/options')).json();
        test.skip(options.local?.sendsMail !== false, 'Needs local accounts on a server that does not send mail.');

        const email = `local-${ Date.now() }@rpgkeeper.local`;
        await signUp(page, email);
        await expect(page.locator('#profile-dropdown')).toBeVisible();

        await page.goto('/account');
        const row = page.locator('[data-provider="credential"]');
        await expect(row).toContainText('Your only way to sign in');

        await row.getByRole('button', { name: 'Change password' }).click();
        await row.getByLabel('Current password').fill('not-the-password');

        const newInput = row.getByLabel('New password', { exact: true });
        await newInput.fill('short');
        await expect(row.getByText(/too short/i)).toHaveCount(0);
        await newInput.blur();
        await expect(row.getByText('Too short: 5 of at least 8 characters.')).toBeVisible();
        await newInput.fill('x'.repeat(129));
        await expect(row.getByText('Too long: 129 of at most 128 characters.')).toBeVisible();
        await newInput.fill('not-the-password');
        await expect(row.getByText(/same as your current password/i)).toBeVisible();
        await newInput.fill(NEW_PASSWORD);
        await expect(row.getByText(/same as your current password/i)).toHaveCount(0);

        // Half of the right password isn't a mistake yet.
        const confirmInput = row.getByLabel('Confirm new password');
        await confirmInput.fill(NEW_PASSWORD.slice(0, 6));
        await expect(row.getByText('The passwords don\'t match.')).toHaveCount(0);
        await confirmInput.fill('a-typo');
        await expect(row.getByText('The passwords don\'t match.')).toBeVisible();

        await row.getByRole('button', { name: 'Save password' }).click();
        await expect(page.getByText('Your password has been saved.')).toHaveCount(0);

        await confirmInput.fill(NEW_PASSWORD);
        await expect(row.getByText('The passwords don\'t match.')).toHaveCount(0);
        await row.getByRole('button', { name: 'Save password' }).click();
        await expect(row.getByText(/your current password isn't right/i)).toBeVisible();

        await row.getByLabel('Current password').fill(PASSWORD);
        await row.getByRole('button', { name: 'Save password' }).click();
        await expect(page.getByText('Your password has been saved.')).toBeVisible();

        await signOut(page);
        await signIn(page, email, PASSWORD);
        await expect(page.getByText(/don't match an account/i)).toBeVisible();

        await signIn(page, email, NEW_PASSWORD);
        await expect(page.locator('#profile-dropdown')).toBeVisible();
    });

    test('point out every field left empty', async ({ page }) =>
    {
        await page.goto('/sign-up');
        await page.getByRole('button', { name: 'Create account' }).click();

        await expect(page.getByText('Enter a display name.')).toBeVisible();
        await expect(page.getByText('Enter your email address.')).toBeVisible();
        await expect(page.getByText('Enter a password.')).toBeVisible();
        await expect(page.getByText('Enter the password again.')).toBeVisible();
        await expect(page.getByLabel('Display name')).toBeFocused();

        await page.getByLabel('Display name').fill('Local Tester');
        await expect(page.getByText('Enter a display name.')).toHaveCount(0);
    });

    test('point out a bad email address once its field is left', async ({ page }) =>
    {
        for(const path of [ '/sign-up', '/reset-password' ])
        {
            /* eslint-disable no-await-in-loop */
            await page.goto(path);
            const emailInput = page.getByLabel('Email');
            const problem = page.getByText(/doesn't look like an email address/i);

            await emailInput.fill('someone@example');
            await expect(problem).toHaveCount(0);
            await emailInput.blur();
            await expect(problem).toBeVisible();

            await emailInput.fill('someone@example.com');
            await expect(problem).toHaveCount(0);
            /* eslint-enable no-await-in-loop */
        }
    });

    test('say which field the server refused', async ({ page }) =>
    {
        await page.route('**/auth/sign-up/email', (route) =>
        {
            return route.fulfill({ status: 422, json: { code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL' } });
        });

        await signUp(page, 'taken@example.com');

        const emailInput = page.getByLabel('Email');
        await expect(page.getByText(/already exists/i)).toBeVisible();
        await expect(emailInput).toHaveAttribute('aria-invalid', 'true');

        await emailInput.fill('other@example.com');
        await expect(page.getByText(/already exists/i)).toHaveCount(0);
    });

    test('say so when the server cannot be reached', async ({ page }) =>
    {
        await page.route('**/auth/sign-up/email', (route) => route.abort());
        await signUp(page, 'new@example.com');
        await expect(page.getByText(/server can't be reached/i)).toBeVisible();
    });

    test('have to verify their address when the server sends mail', async ({ page }) =>
    {
        await page.route('**/auth/sign-up/email', (route) => route.fulfill({ json: { token: null, user: {} } }));

        await signUp(page, 'new@example.com');

        await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
        await expect(page.getByText('new@example.com')).toBeVisible();
    });

    test('say where the reset link went', async ({ page }) =>
    {
        await page.route('**/auth/request-password-reset', (route) => route.fulfill({ json: { status: true } }));

        for(const [ sendsMail, text ] of [ [ true, /we've sent it a link/i ], [ false, /the server's log/i ] ] as const)
        {
            /* eslint-disable no-await-in-loop */
            await page.route('**/auth/options', (route) =>
            {
                return route.fulfill({ json: { providers: [], local: { sendsMail } } });
            });
            await page.goto('/reset-password');
            await page.getByLabel('Email').fill('someone@example.com');
            await page.getByRole('button', { name: 'Get a reset link' }).click();

            await expect(page.getByText(text)).toBeVisible();
            /* eslint-enable no-await-in-loop */
        }
    });

    test('explain a reset link that no longer works', async ({ page }) =>
    {
        await page.goto('/reset-password?token=not-a-real-token');
        await page.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
        await page.getByLabel('Confirm new password').fill(NEW_PASSWORD);
        await page.getByRole('button', { name: 'Change password' }).click();

        await expect(page.getByText(/expired or has already been used/i)).toBeVisible();

        await page.getByRole('link', { name: 'Get a new link' }).click();
        await expect(page.getByLabel('Email')).toBeVisible();
    });
});

//----------------------------------------------------------------------------------------------------------------------
