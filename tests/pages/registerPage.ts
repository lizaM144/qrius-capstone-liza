import { type Page, type Locator, expect } from '@playwright/test';
import { NewUser } from '../fixtures/types';

export class RegisterPage {
  readonly page: Page;
  readonly nameInput: Locator;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly roleSelect: Locator;
  readonly phoneInput: Locator;
  readonly companyInput: Locator;
  readonly registerButton: Locator;
  readonly registerNavButton: Locator;
  readonly toast: Locator;

  constructor(page: Page) {
    this.page = page;
    this.nameInput = page.getByLabel('Full Name');
    this.emailInput = page.getByLabel('Email');
    this.passwordInput = page.getByLabel('Password');
    this.roleSelect = page.locator('#regRole');
    this.phoneInput = page.getByLabel('Phone');
    this.companyInput = page.getByLabel('Company');
    this.registerButton = page.getByRole('button', {name: 'Sign Up', exact: true});
    this.registerNavButton = page.locator('#registerBtn');
    this.toast = page.locator('#toast');
  }

  async open() {
    await this.registerNavButton.click();
  }

  async register(user: NewUser) {
    await this.nameInput.fill(user.full_name);
    await this.emailInput.fill(user.email);
    await this.passwordInput.fill(user.password);
    await this.roleSelect.selectOption(user.role);

    if (user.phone) {
      await this.phoneInput.fill(user.phone);
    }

    if (user.role === 'employer' && user.company) {
      await this.companyInput.fill(user.company);
    }

    await this.registerButton.click();
  }

  async expectRegistrationError() {
    await expect(this.toast).toBeVisible();
  }
  }
