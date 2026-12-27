import { type Locator, type Page, expect } from '@playwright/test';
import { submitPassword } from '../utils/credentials';

export class LoginPage {
  readonly page: Page;
  readonly form: Locator;
  readonly usernameInput: Locator;
  readonly passwordInput: Locator;
  readonly loginButton: Locator;
  readonly errorNotice: Locator;

  constructor(page: Page) {
    this.page = page;
    this.form = page.locator('form.woocommerce-form-login');
    this.usernameInput = this.form.locator('#username');
    this.passwordInput = this.form.locator('#password');
    this.loginButton = this.form.locator('[name="login"]');
    this.errorNotice = page.locator('ul.woocommerce-error[role="alert"]');
  }

  async goto() {
    await this.page.goto('/minha-conta/');
    await expect(this.form).toBeVisible();
  }

  async login(username: string, password: string) {
    await this.usernameInput.fill(username);
    await submitPassword(this.passwordInput, this.loginButton, password);
  }

  async expectError(message: string) {
    await expect(this.errorNotice).toBeVisible();
    await expect(this.errorNotice).toContainText(message);
  }
}
