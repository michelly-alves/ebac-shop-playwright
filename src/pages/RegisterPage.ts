import { type Locator, type Page, expect } from '@playwright/test';
import { waitForStablePosition } from '../utils/layout';

export class RegisterPage {
  readonly page: Page;
  readonly form: Locator;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly registerButton: Locator;
  readonly strengthMeter: Locator;
  readonly errorNotice: Locator;

  constructor(page: Page) {
    this.page = page;
    this.form = page.locator('form.register');
    this.emailInput = this.form.locator('#reg_email');
    this.passwordInput = this.form.locator('#reg_password');
    this.registerButton = this.form.locator('[name="register"]');
    this.strengthMeter = page.locator('#password_strength');
    this.errorNotice = page.locator('ul.woocommerce-error[role="alert"]');
  }

  async goto() {
    await this.page.goto('/minha-conta/');
    await expect(this.form).toBeVisible();
  }

  async fillCredentials(email: string, password: string) {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
  }

  // Contorna o BUG-01: ao sair do campo, o medidor de senha move o botão; espera o layout parar antes de clicar.
  async register(email: string, password: string) {
    await this.fillCredentials(email, password);
    await this.passwordInput.press('Tab');
    await waitForStablePosition(this.registerButton);
    await this.registerButton.click();
  }
}
