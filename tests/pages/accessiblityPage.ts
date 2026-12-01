import { Page, Locator } from '@playwright/test';

export class AccessibilityPage {
  constructor(private page: Page) {}

  // Main page
  async openHomePage() {
    await this.page.goto('/');
    await this.page.locator('.job-card').first().waitFor();
  }

  // Home page elements
  get searchInput(): Locator {
    return this.page.getByRole('textbox', { name: /search jobs/i });
  }

  get firstJobCard(): Locator {
    return this.page.locator('.job-card').first();
  }

  get jobDialog(): Locator {
    return this.page.locator('#jobModal');
  }

  get closeModalButton(): Locator {
    return this.page.getByRole('button', { name: 'Close' });
  }

  // Navigation
  async openLoginPage() {
    await this.page.locator('#loginBtn').click();
  }

  async openRegisterPage() {
    await this.page.locator('#registerBtn').click();
  }

  // Login as the seeded employer
  async loginAsEmployer() {
    await this.openLoginPage();
    await this.page.getByLabel('Email').fill('sita@techcorp.com');
    await this.page.getByLabel('Password').fill('Test@123');
    await this.page.getByRole('button', { name: 'Login' }).click();
    await this.page.getByRole('button', { name: /post a job/i }).waitFor();
  }

  async openJobForm() {
    await this.page.getByRole('button', { name: /post a job/i }).click();
  }
}
