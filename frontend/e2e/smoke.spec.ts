import { expect, test } from '@playwright/test'

test.describe('AlterF1 smoke tests', () => {
  test('home highlights navigate to 1988 under 1991 rules with Prost P1', async ({ page }) => {
    await page.goto('/')

    await expect(
      page.getByRole('heading', { level: 1, name: /Change the rules, drop a driver\./ }),
    ).toBeVisible()

    // The strip marks every changed season; picking 1988 lists its alternative champions.
    const strip = page.getByRole('group', { name: /Seasons from 1950/ })
    await expect(strip.getByRole('button').first()).toBeVisible()
    expect(await strip.getByRole('button').count()).toBeGreaterThanOrEqual(10)
    await strip.getByRole('button', { name: '1988', exact: true }).click()

    const prost1988Link = page.getByRole('link', {
      name: '1988 under 1991 rules: Alain Prost instead of Ayrton Senna',
    })
    await expect(prost1988Link).toBeVisible()

    await prost1988Link.click()

    await expect(page).toHaveURL(/\/season\/1988\?system=1991$/)
    await expect(page.getByText('Under these rules', { exact: true })).toBeVisible()
    await expect(page.getByText(/Champion changes: Prost\b.*instead of Senna\b/)).toBeAttached()

    const firstRow = page
      .getByRole('list', { name: 'Driver standings' })
      .getByRole('listitem')
      .first()
    await expect(firstRow).toContainText('PRO')
  })

  test('home page rules and removed drivers carry over to the scenario screen', async ({ page }) => {
    await page.goto('/')

    // Opens on 2008 under the 1991 rules, where the rules alone move the title.
    const result = page.getByRole('status', { name: 'Result' })
    await expect(result).toContainText('Felipe Massa')
    await expect(result).toContainText('Lewis Hamilton')

    // Another season starts under its own rules with everyone in.
    await page.getByRole('combobox', { name: 'Season' }).selectOption('2021')
    await expect(result).toContainText('Real champion')
    await expect(result).toContainText('Max Verstappen')

    await page.getByRole('button', { name: 'Remove Max Verstappen' }).click()
    await expect(result).toContainText('Champion without Verstappen')
    await expect(result).toContainText('Lewis Hamilton')

    await page.getByRole('button', { name: /^2003 rules/ }).click()
    await expect(result).toContainText('Champion under 2003 rules, without Verstappen')

    await page.getByRole('link', { name: 'Open in the scenario screen' }).click()
    await expect(page).toHaveURL(/\/season\/2021\?system=2003&exclude=max-verstappen$/)
    const dialog = page.getByRole('dialog', { name: 'Scenario' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('checkbox', { name: 'Max Verstappen' })).toBeChecked()
  })

  test('a season opens under the rules of its own year', async ({ page }) => {
    await page.goto('/season/1988')
    await expect(page.getByRole('combobox', { name: 'Scoring system' })).toHaveValue('1961')
    await expect(
      page.getByRole('list', { name: 'Driver standings' }).getByRole('listitem').first(),
    ).toContainText('SEN')
  })

  test('scenario panel removes Alain Prost and promotes Senna to P1', async ({ page }) => {
    await page.goto('/season/1988?system=1991')

    const firstRow = page
      .getByRole('list', { name: 'Driver standings' })
      .getByRole('listitem')
      .first()
    await expect(firstRow).toContainText('PRO')

    await page.getByRole('button', { name: 'Scenario' }).click()

    const dialog = page.getByRole('dialog', { name: 'Scenario' })
    await expect(dialog).toBeVisible()

    // The URL update runs in a transition, so the controlled checkbox settles a moment after the
    // click: click, then wait for the state (check() would fail on the transient unchecked state).
    const prostCheckbox = dialog.getByRole('checkbox', { name: 'Alain Prost' })
    await prostCheckbox.click()
    await expect(prostCheckbox).toBeChecked()
    await expect(page).toHaveURL(/[?&]exclude=alain-prost(?:&|$)/)

    await dialog.getByRole('button', { name: 'Close scenario panel' }).click()
    await expect(dialog).toBeHidden()

    await expect(firstRow).toContainText('SEN')
    await expect(firstRow).toContainText('Ayrton Senna')
  })

  test('compare and progression tabs render matrix, chart, and clinch sentence', async ({
    page,
  }) => {
    await page.goto('/season/1988?system=1991')

    const tabsNav = page.getByRole('navigation', { name: 'Season views' })
    await tabsNav.getByRole('link', { name: 'Compare' }).click()

    await expect(page).toHaveURL(/\/season\/1988\/compare\?system=1991$/)
    await expect(
      page.getByRole('table', { name: 'How each points system ranks the 1988 season' }),
    ).toBeVisible()

    await tabsNav.getByRole('link', { name: 'Progression' }).click()

    await expect(page).toHaveURL(/\/season\/1988\/progression\?system=1991$/)
    const progressionSection = page.getByRole('region', { name: 'Points progression chart' })
    await expect(
      progressionSection.getByText(/clinched it at round \d+|Decided at the final race/i),
    ).toBeVisible()
    await expect(progressionSection.locator('div[aria-hidden="true"] svg').first()).toBeVisible()
  })

  test('Turkish season page shows half-points note and switches to English', async ({ page }) => {
    await page.goto('/tr/season/1991?system=1991')

    await expect(page.getByRole('heading', { level: 1, name: /1991 sezonu/ })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'tr')

    const notesButton = page.getByRole('button', { name: 'Bu puanlar hakkında' })
    await expect(notesButton).toBeVisible()
    await notesButton.click()
    await expect(notesButton).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByText(/yarım puan/i)).toBeVisible()

    await page.getByRole('link', { name: 'Show this page in English' }).click()

    await expect(page).toHaveURL(/\/season\/1991\?system=1991$/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.getByRole('heading', { level: 1, name: /1991 season/ })).toBeVisible()
  })

  test('about page lists all five systems and F1DB link', async ({ page }) => {
    await page.goto('/about')

    await expect(page.getByRole('heading', { level: 1, name: 'How AlterF1 works' })).toBeVisible()

    const systemsTable = page.getByRole('table')
    await expect(systemsTable.locator('tbody tr')).toHaveCount(5)
    for (const systemId of ['1950', '1961', '1991', '2003', '2010']) {
      await expect(
        systemsTable.getByRole('rowheader', { name: new RegExp(`^${systemId}`) }),
      ).toBeVisible()
    }

    const f1dbLink = page.getByRole('link', { name: 'F1DB on GitHub' })
    await expect(f1dbLink).toBeVisible()
    await expect(f1dbLink).toHaveAttribute('href', 'https://github.com/f1db/f1db')
  })

  test('constructors switch preserves query string, loads compare/progression, and marks pre-1958 as alternative', async ({
    page,
  }) => {
    await page.goto('/season/1988?system=1991')

    const champNav = page.getByRole('navigation', { name: 'Championship' })
    await champNav.getByRole('link', { name: 'Constructors' }).click()

    await expect(page).toHaveURL(/\/season\/1988\/constructors\?system=1991$/)
    await expect(page.getByRole('heading', { level: 1, name: /1988 constructors/ })).toBeVisible()

    const firstTeamRow = page
      .getByRole('list', { name: 'Constructor standings' })
      .getByRole('listitem')
      .first()
    await expect(firstTeamRow).toContainText('McLaren')

    const tabsNav = page.getByRole('navigation', { name: 'Season views' })
    await tabsNav.getByRole('link', { name: 'Compare' }).click()
    await expect(page).toHaveURL(/\/season\/1988\/constructors\/compare\?system=1991$/)
    await expect(
      page.getByRole('table', { name: 'How each points system ranks the 1988 constructors' }),
    ).toBeVisible()

    await tabsNav.getByRole('link', { name: 'Progression' }).click()
    await expect(page).toHaveURL(/\/season\/1988\/constructors\/progression\?system=1991$/)
    const progressionSection = page.getByRole('region', { name: 'Points progression chart' })
    await expect(progressionSection.locator('div[aria-hidden="true"] svg').first()).toBeVisible()

    // Pre-1958 seasons show the alternative badge and hide real-position deltas.
    await page.goto('/season/1955/constructors?system=1950')
    await expect(
      page.getByText("Alternative — the constructors' championship began in 1958"),
    ).toBeVisible()
  })
})
