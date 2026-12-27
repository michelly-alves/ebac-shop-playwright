import { type Locator, type Page, type Request, type Response, expect } from '@playwright/test';
import { messages } from '../data/messages';
import { toCents } from '../utils/money';
import { requestSent } from '../utils/network';

// O recarregamento que segue o cupom também é um POST para /carrinho/; apenas a atualização envia o campo update_cart.
const isCartUpdateRequest = (request: Request) =>
  request.method() === 'POST' && (request.postData() ?? '').includes('update_cart=');
const isCartUpdate = (response: Response) => isCartUpdateRequest(response.request());

// O tema envia a atualização no próprio clique em "+"/"−" ou ao sair do campo; a margem cobre uma futura correção do BUG-05 que atrase esse envio.
export const AUTO_UPDATE_TIMEOUT_MS = 5_000;

export class CartPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly form: Locator;
  readonly updateCartButton: Locator;
  readonly checkoutLink: Locator;
  readonly items: Locator;
  readonly subtotal: Locator;
  readonly total: Locator;
  readonly cartDiscount: Locator;
  readonly notice: Locator;
  readonly errorNotice: Locator;
  readonly alerts: Locator;
  readonly emptyState: Locator;
  readonly couponInput: Locator;
  readonly applyCouponButton: Locator;
  readonly couponError: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { level: 1, name: 'Carrinho' });
    this.form = page.locator('form.woocommerce-cart-form');
    this.updateCartButton = this.form.locator('[name="update_cart"]');
    this.checkoutLink = page.locator('a.checkout-button');
    this.items = page.locator('tr.cart_item');
    this.subtotal = page.locator('.cart_totals tr.cart-subtotal .amount');
    this.total = page.locator('.cart_totals tr.order-total .amount');
    this.cartDiscount = page.locator('.cart_totals tr.cart-discount');
    this.notice = page.locator('.woocommerce-message[role="alert"]');
    this.errorNotice = page.locator('ul.woocommerce-error');
    this.alerts = page.getByRole('alert');
    this.emptyState = page.getByRole('status').filter({ hasText: messages.cart.empty });
    this.couponInput = this.form.locator('#coupon_code');
    this.applyCouponButton = this.form.locator('[name="apply_coupon"]');
    // Buscado pelo id porque o role="alert" só aparece após a atualização do carrinho, que pode falhar com 502.
    this.couponError = page.locator('#coupon-error-notice');
  }

  async goto() {
    await this.page.goto('/carrinho/');
    await expect(this.heading).toBeVisible();
  }

  item(cartName: string): Locator {
    return this.items.filter({ hasText: cartName });
  }

  quantityInput(cartName: string): Locator {
    return this.item(cartName).locator('input.qty');
  }

  plusButton(cartName: string): Locator {
    return this.item(cartName).getByRole('button', { name: '+' });
  }

  minusButton(cartName: string): Locator {
    return this.item(cartName).getByRole('button', { name: '-', exact: true });
  }

  couponMessage(code: string): Locator {
    return this.couponError.filter({ hasText: code.toLowerCase() });
  }

  unitPrice(cartName: string): Locator {
    return this.item(cartName).locator('td.product-price');
  }

  lineSubtotal(cartName: string): Locator {
    return this.item(cartName).locator('td.product-subtotal');
  }

  async lineSubtotalCents(cartName: string): Promise<number> {
    return toCents(await this.lineSubtotal(cartName).innerText());
  }

  async totalCents(): Promise<number> {
    return toCents(await this.total.innerText());
  }

  // O tema atualiza o carrinho no "change" do campo; um clique em "Update Cart" concorreria com essa atualização.
  async changeQuantity(cartName: string, qty: number) {
    const input = this.quantityInput(cartName);
    await input.fill(String(qty));
    await this.waitForCartUpdate(() => input.press('Tab'));
  }

  async incrementOnceAndUpdate(cartName: string) {
    await this.clickOnceAndUpdate(this.plusButton(cartName));
  }

  async decrementOnceAndUpdate(cartName: string) {
    await this.clickOnceAndUpdate(this.minusButton(cartName));
  }

  // Clica em "Update Cart" apenas se o tema não enviar a atualização, como no primeiro clique (BUG-05).
  private async clickOnceAndUpdate(button: Locator) {
    await this.waitForCartUpdate(async () => {
      const autoUpdated = requestSent(this.page, isCartUpdateRequest, AUTO_UPDATE_TIMEOUT_MS);
      await button.click();
      if (!(await autoUpdated)) await this.updateCartButton.click();
    });
  }

  async submitQuantity(cartName: string, qty: number): Promise<boolean> {
    const sent = requestSent(this.page, isCartUpdateRequest, AUTO_UPDATE_TIMEOUT_MS);
    await this.quantityInput(cartName).fill(String(qty));
    await this.updateCartButton.click();
    return sent;
  }

  async waitForCartUpdate(trigger: () => Promise<void>) {
    await this.waitForRerender(trigger);
    await expect(this.notice.filter({ hasText: messages.cart.updated })).toBeVisible();
  }

  // Não aguarda "Carrinho atualizado.": após a correção do BUG-04, o servidor retornará apenas o erro.
  async forceQuantity(cartName: string, qty: number) {
    const input = this.quantityInput(cartName);
    await input.evaluate((el) => el.removeAttribute('max'));
    await input.fill(String(qty));
    await this.waitForRerender(() => input.press('Tab'));
  }

  // Após a resposta, o WooCommerce substitui o HTML do formulário; aguardar o novo evita ler o total anterior.
  private async waitForRerender(trigger: () => Promise<void>) {
    await this.form.evaluate((el) => el.setAttribute('data-qa-stale', 'true'));
    await Promise.all([this.page.waitForResponse(isCartUpdate), trigger()]);
    await expect(this.page.locator('form.woocommerce-cart-form:not([data-qa-stale])')).toBeVisible();
  }

  async applyCoupon(code: string) {
    await this.couponInput.fill(code);
    await Promise.all([
      this.page.waitForResponse((r) => r.url().includes('apply_coupon')),
      this.applyCouponButton.click(),
    ]);
  }

  async removeItem(cartName: string) {
    await this.item(cartName).locator('a.remove').click();
  }

  async proceedToCheckout() {
    await this.checkoutLink.click();
    await this.page.waitForURL('**/checkout/');
  }
}
