import { type Locator, type Page, expect } from '@playwright/test';
import { type Customer } from '../data/customers';
import { submitPassword } from '../utils/credentials';
import { loseResponse } from '../utils/network';

export type PaymentMethod = 'Transferência bancária' | 'Cheque' | 'Pagamento na entrega';

type CheckoutReply = { order_id?: number };

const isSubmitRequest = (url: URL) => url.searchParams.get('wc-ajax') === 'checkout';

export class CheckoutPage {
  readonly page: Page;
  readonly form: Locator;
  readonly firstName: Locator;
  readonly lastName: Locator;
  readonly address: Locator;
  readonly city: Locator;
  readonly postcode: Locator;
  readonly phone: Locator;
  readonly email: Locator;
  readonly terms: Locator;
  readonly termsLink: Locator;
  readonly termsContent: Locator;
  readonly privacyPolicyLink: Locator;
  readonly placeOrderButton: Locator;
  readonly reviewTable: Locator;
  readonly reviewTotal: Locator;
  readonly errorNotice: Locator;
  readonly errors: Locator;
  readonly submitNotices: Locator;
  readonly orderHistoryLink: Locator;
  readonly cartProblemsMessage: Locator;
  readonly backToCartLink: Locator;
  readonly loginLink: Locator;
  readonly loginEmail: Locator;
  readonly loginPassword: Locator;
  readonly loginButton: Locator;
  readonly createAccountCheckbox: Locator;
  readonly accountPassword: Locator;

  constructor(page: Page) {
    this.page = page;
    this.form = page.locator('form.checkout');
    const field = (name: string) => this.form.getByRole('textbox', { name, exact: true });
    this.firstName = field('Nome');
    this.lastName = field('Sobrenome');
    this.address = field('Endereço');
    this.city = field('Cidade');
    this.postcode = field('CEP');
    this.phone = field('Telefone');
    this.email = field('Endereço de e-mail');
    this.terms = this.form.getByRole('checkbox', { name: /Li e concordo com o\(s\) termos e condições/ });
    this.termsLink = this.form.getByRole('link', { name: 'termos e condições' });
    this.termsContent = this.form.locator('.woocommerce-terms-and-conditions');
    this.privacyPolicyLink = this.form.getByRole('link', { name: 'política de privacidade' });
    this.placeOrderButton = page.locator('#place_order');
    this.reviewTable = page.locator('table.woocommerce-checkout-review-order-table');
    this.reviewTotal = this.reviewTable.locator('tr.order-total .amount');
    this.errorNotice = page.locator('ul.woocommerce-error');
    this.errors = this.errorNotice.locator('li');
    this.submitNotices = page.locator('.woocommerce-NoticeGroup-checkout');
    this.orderHistoryLink = this.submitNotices.locator('a[href$="/minha-conta/orders/"]');
    this.cartProblemsMessage = page.getByText('Existem alguns problemas com os itens em seu carrinho.');
    this.backToCartLink = page.getByRole('link', { name: 'Retornar para o carrinho' });
    const loginForm = page.locator('form.woocommerce-form-login');
    this.loginLink = page.getByRole('link', { name: 'Clique aqui para entrar' });
    this.loginEmail = loginForm.getByLabel('Nome de usuário ou e-mail');
    this.loginPassword = loginForm.getByLabel('Senha');
    this.loginButton = loginForm.getByRole('button', { name: 'Entrar' });
    this.createAccountCheckbox = this.form.getByRole('checkbox', { name: 'Criar uma conta?' });
    this.accountPassword = this.form.getByLabel('Criar uma senha para sua conta');
  }

  async goto() {
    await this.page.goto('/checkout/');
  }

  async expectLoaded() {
    await expect(this.form).toBeVisible();
    await expect(this.reviewTable).toBeVisible();
  }

  reviewItem(cartName: string): Locator {
    return this.reviewTable.locator('tr.cart_item').filter({ hasText: cartName });
  }

  async fillBilling(c: Customer) {
    await this.firstName.fill(c.firstName);
    await this.lastName.fill(c.lastName);
    await this.address.fill(c.address);
    await this.city.fill(c.city);
    await this.postcode.fill(c.postcode);
    await this.phone.fill(c.phone);
    await this.email.fill(c.email);
  }

  paymentMethod(method: PaymentMethod): Locator {
    return this.form.getByRole('radio', { name: method });
  }

  paymentInstructions(method: PaymentMethod): Locator {
    return this.form
      .locator('li.wc_payment_method')
      .filter({ has: this.page.getByRole('radio', { name: method }) })
      .locator('.payment_box');
  }

  async selectPayment(method: PaymentMethod) {
    await this.paymentMethod(method).check();
  }

  async openPrivacyPolicy(): Promise<Page> {
    const [policy] = await Promise.all([this.page.waitForEvent('popup'), this.privacyPolicyLink.click()]);
    await policy.waitForLoadState('domcontentloaded');
    return policy;
  }

  async acceptTerms() {
    await this.terms.check();
  }

  async login(email: string, password: string) {
    await this.loginLink.click();
    await this.loginEmail.fill(email);
    await submitPassword(this.loginPassword, this.loginButton, password);
    await expect(this.loginLink, 'o checkout deveria recarregar com o cliente autenticado').toBeHidden();
    await this.expectLoaded();
  }

  async createAccount(password: string) {
    await this.createAccountCheckbox.check();
    await this.accountPassword.fill(password);
  }

  async placeOrder() {
    const reply = this.page.waitForResponse((response) => isSubmitRequest(new URL(response.url())));
    await this.placeOrderButton.click();
    const response = await reply;
    if (!response.ok()) throw new Error(`Envio do checkout: HTTP ${response.status()}`);
    await this.page.waitForURL('**/checkout/order-received/**');
  }

  async placeOrderLosingResponse(): Promise<string> {
    const reply = await loseResponse(this.page, isSubmitRequest, () => this.placeOrderButton.click());
    const { order_id: orderId } = reply.status === 200 ? (JSON.parse(reply.body) as CheckoutReply) : {};
    if (!orderId) throw new Error(`O servidor não criou o pedido (HTTP ${reply.status}); a simulação depende dele.`);
    return String(orderId);
  }

  // As mensagens anteriores permanecem até a resposta e podem repetir o texto; por isso, aguarda uma nova lista.
  async submitExpectingErrors() {
    await this.errorNotice.evaluateAll((lists) => lists.forEach((el) => el.setAttribute('data-qa-stale', 'true')));
    await this.placeOrderButton.click();
    await expect(this.page.locator('ul.woocommerce-error:not([data-qa-stale])')).toBeVisible();
  }
}
