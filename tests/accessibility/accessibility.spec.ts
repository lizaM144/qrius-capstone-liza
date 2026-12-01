import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { AccessibilityPage } from '../pages/accessiblityPage';

test.describe('Accessibility Tests', () => {
  let accessibilityPage: AccessibilityPage;

  test.beforeEach(async ({ page }) => {
    accessibilityPage = new AccessibilityPage(page);
    await accessibilityPage.openHomePage();
  });

  test('TC_A11Y_01 - Home page should not have serious or critical accessibility violations', async ({ page }) => {
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();

    // Print violation in console
    for (const violation of results.violations) {
      console.log(`Rule: ${violation.id}`);
      console.log(`Impact: ${violation.impact}`);
      console.log(`Description: ${violation.description}`);
      console.log(`Affected elements:`, violation.nodes.map(node => node.target));
    }

    const seriousOrCritical = results.violations.filter(
      violation =>
        violation.impact === 'serious' ||
        violation.impact === 'critical'
    );

    expect(seriousOrCritical).toHaveLength(0);
  });

  test('TC_A11Y_02 - Search input should have an accessible name', async () => {
    await expect(accessibilityPage.searchInput).toBeVisible();
  });

  test('TC_A11Y_03 - Login, registration and job form inputs should have labels', async ({ page }) => {
    await accessibilityPage.openRegisterPage();
    await expect(page.getByLabel('Full Name')).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();
    await expect(page.getByLabel('I am a')).toBeVisible();
    await expect(page.getByLabel('Phone')).toBeVisible();
    await page.getByLabel('I am a').selectOption('employer');
    await expect(page.getByLabel('Company')).toBeVisible();

    //login form
    await accessibilityPage.loginAsEmployer();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();

    // job-post form
    await accessibilityPage.openJobForm();
    await expect(page.getByLabel('Job Title')).toBeVisible();
    await expect(page.getByLabel('Company')).toBeVisible();
    await expect(page.getByLabel('Location')).toBeVisible();
    await expect(page.getByLabel('Job Type')).toBeVisible();
    await expect(page.getByLabel('Category')).toBeVisible();
    await expect(page.getByLabel('Description')).toBeVisible();
    await expect(page.getByLabel('Requirements')).toBeVisible();
  });

  test('TC_A11Y_04 - Home page should support keyboard navigation', async ({ page }) => {
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('Tab');
    }

    const searchInput = page.locator('#searchInput');
    await expect(searchInput).toBeFocused();

    //search input has visible outline or not
    const outlineStyle = await searchInput.evaluate(element => {
      return window.getComputedStyle(element).outlineStyle;
    });

    expect(outlineStyle).not.toBe('none');

    // Open a job and try closing the modal with Escape
    await accessibilityPage.firstJobCard.click();
    await expect(accessibilityPage.jobDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(accessibilityPage.jobDialog).toBeHidden();
  });

  // TC_A11Y_05 - Job card keyboard activation
  test('TC_A11Y_05 - Job cards should open with Enter and Space', async () => {
    const jobCard = accessibilityPage.firstJobCard;
    const dialog = accessibilityPage.jobDialog;

    // Try opening the job with Enter
    await jobCard.focus();
    await expect(jobCard).toBeFocused();

    await jobCard.press('Enter');

    // Soft assertion lets us continue and check Space as well
    await expect.soft(dialog).toBeVisible();

    // Close the modal if Enter opened it
    if (await dialog.isVisible()) {
      await accessibilityPage.closeModalButton.click();
    }

    // Try opening the job with Space
    await jobCard.focus();
    await jobCard.press('Space');

    await expect.soft(dialog).toBeVisible();
  });

  // TC_A11Y_06 - Modal accessible name and focus
  test('TC_A11Y_06 - Job detail modal should have an accessible name and manage focus', async ({ page }) => {
    const jobCard = accessibilityPage.firstJobCard;
    const dialog = accessibilityPage.jobDialog;

    // Open job details
    await jobCard.click();
    await expect(dialog).toBeVisible();

    // Check whether the dialog has an accessible name
    const hasAccessibleName = await dialog.evaluate(element => {
      const ariaLabel = element.getAttribute('aria-label');
      const labelledBy = element.getAttribute('aria-labelledby');

      if (ariaLabel?.trim()) {
        return true;
      }

      if (labelledBy) {
        const labelElement = document.getElementById(labelledBy);
        return Boolean(labelElement?.textContent?.trim());
      }

      return false;
    });

    expect.soft(hasAccessibleName).toBe(true);

    // Check whether keyboard focus moves inside the dialog
    const focusIsInsideDialog = await dialog.evaluate(element => {
      return element.contains(document.activeElement);
    });

    expect.soft(focusIsInsideDialog).toBe(true);

    // Close the dialog and check whether focus returns to the job card
    await accessibilityPage.closeModalButton.click();

    await expect(dialog).toBeHidden();
    await expect.soft(jobCard).toBeFocused();
  });
});
