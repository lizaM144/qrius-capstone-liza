
import { type Page, type Locator, expect } from '@playwright/test';

export class NavigationPage {
  readonly page: Page;
  readonly jobsLink: Locator;
  readonly dashboardLink: Locator;
  readonly loginLink: Locator;
  readonly registerLink: Locator;
  readonly logoutButton: Locator;
  readonly navLinks: Locator;

  constructor(page: Page) {
    this.page = page;
    this.navLinks = page.locator('#navLinks');
    this.jobsLink = this.navLinks.getByRole('link', {name: 'Jobs', exact: true});
    this.dashboardLink = this.navLinks.getByRole('link', {name: 'Dashboard', exact: true});
    this.loginLink = page.locator('#loginBtn');
    this.registerLink = page.locator('#registerBtn');
    this.logoutButton = this.navLinks.getByRole('button', {name: 'Logout',exact: true});
  }

  async goToJobs() {
    await this.jobsLink.click();
  }

  async goToDashboard() {
    await this.dashboardLink.click();
  }

  async goToLogin() {
    await this.loginLink.click();
  }

  async goToRegister() {
    await this.registerLink.click();
  }

  async logout() {
    await this.logoutButton.click();
  }

  async expectLoggedOut() {
    await expect(this.loginLink).toBeVisible();
    await expect(this.registerLink).toBeVisible();
  }

  async expectLoggedIn() {
    await expect(this.dashboardLink).toBeVisible();
    await expect(this.logoutButton).toBeVisible();
  }
}
