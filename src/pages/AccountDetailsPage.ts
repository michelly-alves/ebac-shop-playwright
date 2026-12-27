import { type Locator, type Page, expect } from '@playwright/test';
import { messages } from '../data/messages';
import { waitForStablePosition } from '../utils/layout';

export class AccountDetailsPage {
  readonly page: Page;
  readonly form: Locator;
  readonly firstName: Locator;
  readonly lastName: Locator;
  readonly displayName: Locator;
  readonly currentPassword: Locator;
  readonly newPassword: Locator;
  readonly confirmPassword: Locator;
  readonly saveButton: Locator;
  readonly successMessage: Locator;

  constructor(page: Page) {
    this.page = page;
    this.form = page.locator('form.woocommerce-EditAccountForm');
    this.firstName = this.form.locator('#account_first_name');
    this.lastName = this.form.locator('#account_last_name');
    this.displayName = this.form.locator('#account_display_name');
    this.currentPassword = this.form.locator('#password_current');
    this.newPassword = this.form.locator('#password_1');
    this.confirmPassword = this.form.locator('#password_2');
    this.saveButton = this.form.locator('[name="save_account_details"]');
    this.successMessage = page.getByRole('alert').filter({ hasText: messages.account.detailsSaved });
  }

  async goto() {
    await this.page.goto('/minha-conta/edit-account/');
    await expect(this.form).toBeVisible();
  }

  async fillName(firstName: string, lastName: string, displayName: string) {
    await this.firstName.fill(firstName);
    await this.lastName.fill(lastName);
    await this.displayName.fill(displayName);
  }

  async fillPasswordChange(current: string, next: string) {
    await this.currentPassword.fill(current);
    await this.newPassword.fill(next);
    await this.confirmPassword.fill(next);
    await this.confirmPassword.press('Tab');
  }

  // O medidor de senha aparece ao sair do campo e move o botão (ver BUG-01).
  async save() {
    await waitForStablePosition(this.saveButton);
    await this.saveButton.click();
    await expect(this.successMessage).toBeVisible();
  }
}
