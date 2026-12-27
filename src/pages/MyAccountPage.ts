import { type Locator, type Page, expect } from '@playwright/test';

export class MyAccountPage {
  readonly page: Page;
  readonly content: Locator;
  readonly navigation: Locator;
  readonly greeting: Locator;
  readonly logoutLink: Locator;
  readonly ordersTable: Locator;
  readonly orderRows: Locator;
  readonly confirmEmailNotice: Locator;
  readonly confirmEmailLink: Locator;
  readonly orderSummary: Locator;
  readonly orderDetails: Locator;
  readonly orderBillingAddress: Locator;
  readonly orderDetailsTotal: Locator;
  readonly errorNotice: Locator;

  constructor(page: Page) {
    this.page = page;
    this.content = page.locator('.woocommerce-MyAccount-content');
    this.navigation = page.locator('nav.woocommerce-MyAccount-navigation');
    this.greeting = this.content.locator('p').filter({ hasText: 'Olá,' });
    this.logoutLink = this.navigation.locator('.woocommerce-MyAccount-navigation-link--customer-logout a');
    this.ordersTable = page.locator('table.woocommerce-orders-table');
    this.orderRows = this.ordersTable.locator('tbody tr.woocommerce-orders-table__row');
    const verificationLink = 'a[href*="wc_send_verification="]';
    this.confirmEmailNotice = page.locator('.woocommerce-info').filter({ has: page.locator(verificationLink) });
    this.confirmEmailLink = this.confirmEmailNotice.locator(verificationLink);
    this.orderSummary = this.content.locator('p').filter({ has: page.locator('mark.order-number') });
    this.orderDetails = page.locator('table.woocommerce-table--order-details');
    this.orderBillingAddress = page.locator('.woocommerce-customer-details address');
    this.orderDetailsTotal = this.orderDetails
      .locator('tfoot tr')
      .filter({ has: page.getByRole('rowheader', { name: 'Total:', exact: true }) })
      .locator('td');
    this.errorNotice = page.locator('ul.woocommerce-error[role="alert"]');
  }

  async expectLoggedIn(username?: string) {
    await expect(this.navigation).toBeVisible();
    await expect(this.logoutLink).toBeVisible();
    if (username) await expect(this.greeting).toContainText(username);
  }

  async goto() {
    await this.page.goto('/minha-conta/');
    await expect(this.content).toBeVisible();
  }

  async gotoOrders() {
    await this.page.goto('/minha-conta/orders/');
    await expect(this.content).toBeVisible();
  }

  orderLink(orderId: string): Locator {
    return this.page.locator(`.woocommerce-orders-table__cell-order-number a[href*="/view-order/${orderId}/"]`);
  }

  async gotoOrder(orderId: string) {
    await this.page.goto(`/minha-conta/view-order/${orderId}/`);
    await expect(this.content).toBeVisible();
  }

  async openOrder(orderId: string) {
    await this.orderLink(orderId).click();
    await this.page.waitForURL(`**/view-order/${orderId}/**`);
  }

  orderDetailsItem(cartName: string): Locator {
    return this.orderDetails.locator('tr').filter({ hasText: cartName });
  }

  order(orderId: string): Locator {
    return this.ordersTable.getByRole('row').filter({ has: this.orderLink(orderId) });
  }

  orderStatus(orderId: string): Locator {
    return this.order(orderId).locator('td.woocommerce-orders-table__cell-order-status');
  }

  orderTotal(orderId: string): Locator {
    return this.order(orderId).locator('td.woocommerce-orders-table__cell-order-total .amount');
  }
}
