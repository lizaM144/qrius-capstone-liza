import { type Page, type Locator, expect } from '@playwright/test';

export class DashboardPage {
  readonly page: Page;
  readonly dashboard: Locator;
  readonly usersTable: Locator;
  readonly userRows: Locator;

  constructor(page: Page) {
    this.page = page;
    this.dashboard = page.locator('#app');
    this.usersTable = page.locator('table');
    this.userRows = this.usersTable.locator('tbody tr');
  }

  async expectDashboardVisible() {
    await expect(this.dashboard).toBeVisible();
  }

  async expectUserName(name: string) {
    await expect(this.dashboard).toContainText(name);
  }

  async expectAdminDashboard() {
    await expect(this.dashboard).toContainText('Platform Stats');
    await expect(this.dashboard).toContainText('Users');
  }

  async expectEmployerDashboard() {
    await expect(this.dashboard).toContainText('My Job Postings');
    await expect(this.dashboard).toContainText('Received Applications');
  }

  async expectJobseekerDashboard() {
    await expect(this.dashboard).toContainText('My Applications');
  }

  async getDashboardText() {
    return this.dashboard.innerText();
  }

  async getVisibleButtonTexts() {
    return this.page.getByRole('button').allTextContents();
  }

  async getTableTexts() {
    return this.page.locator('table').allTextContents();
  }

  getUserRow(email: string): Locator {
  return this.userRows.filter({ hasText: email });
}

  getUserStatus(email: string): Locator {
  return this.getUserRow(email).locator('td').nth(3);
}

  getUserActionButton(email: string): Locator {
  return this.getUserRow(email).getByRole('button');
}
}


