import { expect, test } from '@playwright/test'

/**
 * Places section (overview, four category pages, detail template, suggest form). Uses only the
 * seeded content: section pages and the four temple names — no invented entries.
 */
test.describe('Places section', () => {
  test('overview links to every category', async ({ page }) => {
    await page.goto('/en/places')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Discover the Places of NIRNA')
    for (const [name, href] of [
      ['Temples', '/en/places/temples'],
      ['Education', '/en/education'],
      ['Healthcare', '/en/healthcare'],
      ['Other Facilities', '/en/facilities'],
    ]) {
      await expect(page.locator('main').getByRole('link', { name, exact: true })).toHaveAttribute(
        'href',
        href,
      )
    }
  })

  test('each category page has its title and a Places breadcrumb', async ({ page }) => {
    // Four pages in one test; each may compile on first visit in the dev server.
    test.setTimeout(120_000)
    for (const [path, title] of [
      ['/en/places/temples', 'Temples and Religious Places'],
      ['/en/education', 'Education in Nirna'],
      ['/en/healthcare', 'Healthcare in Nirna'],
      ['/en/facilities', 'Other Facilities in Nirna'],
    ]) {
      const response = await page.goto(path)
      expect(response?.status()).toBe(200)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
      await expect(
        page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Places' }),
      ).toHaveAttribute('href', '/en/places')
    }
  })

  test('temple search filters the list and says when nothing matches', async ({ page }) => {
    await page.goto('/en/places/temples')
    const search = page.getByRole('searchbox', { name: 'Search temples, churches, masjids…' })
    // Typing can happen before the page is interactive (hydration) under load: retry until the
    // filter has reacted.
    await expect(async () => {
      await search.fill('')
      await search.pressSequentially('hanuman')
      await expect(page.getByRole('link', { name: 'Basaweshwara Temple' })).toHaveCount(0, { timeout: 2000 })
    }).toPass({ timeout: 30_000 })
    await expect(page.getByRole('link', { name: 'Hanuman Temple' })).toBeVisible()
    await search.fill('zzzz')
    await expect(page.getByRole('status')).toHaveText('No religious places match your search.')
  })

  test('temple detail page, in both languages, without unverified sections', async ({ page }) => {
    await page.goto('/en/places/temples/hanuman-temple')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hanuman Temple')
    await expect(
      page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Religious Places' }),
    ).toHaveAttribute('href', '/en/places/temples')
    // Nothing verified is entered for the seeded temples, so these must not appear.
    for (const heading of ['History', 'Significance', 'Festivals']) {
      await expect(page.getByRole('heading', { name: heading, exact: true })).toHaveCount(0)
    }
    await page.goto('/kn/places/temples/hanuman-temple')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('ಹನುಮಾನ್ ದೇವಸ್ಥಾನ')
  })

  test('old address /temples redirects to /places/temples', async ({ page }) => {
    await page.goto('/en/temples')
    await expect(page).toHaveURL(/\/en\/places\/temples$/)
  })

  test('suggest form opens with labelled fields (not sent)', async ({ page }) => {
    await page.goto('/en/places/temples')
    // A click before the page's JavaScript has started does nothing: retry until it responds.
    await expect(async () => {
      if (!(await page.getByLabel('Name of the place').isVisible())) {
        await page.getByRole('button', { name: 'Suggest a Religious Place' }).click()
      }
      await expect(page.getByLabel('Name of the place')).toBeVisible({ timeout: 1000 })
    }).toPass({ timeout: 20_000 })
    await expect(page.getByLabel('Details')).toBeVisible()
    await expect(page.getByRole('radio', { name: 'A missing place' })).toBeChecked()
    await expect(page.getByRole('button', { name: 'Send Suggestion' })).toBeVisible()
  })

  test('desktop menu: Places submenu lists the four sections', async ({ page, isMobile }) => {
    test.skip(isMobile, 'The desktop dropdown is hidden on phones (the mobile menu lists them).')
    await page.goto('/en')
    await page.getByRole('button', { name: 'Show Places submenu' }).click()
    const nav = page.getByRole('navigation', { name: 'Main navigation' })
    for (const name of ['Temples & Religious Places', 'Education', 'Healthcare', 'Other Facilities']) {
      await expect(nav.getByRole('link', { name, exact: true })).toBeVisible()
    }
  })
})
