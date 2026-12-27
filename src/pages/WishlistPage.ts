import { type Locator, type Page, expect } from '@playwright/test';
import { messages } from '../data/messages';
import { toCents } from '../utils/money';

export class WishlistPage {
  readonly page: Page;
  readonly list: Locator;
  readonly items: Locator;
  readonly removedMessage: Locator;

  constructor(page: Page) {
    this.page = page;
    // Em tela estreita, inclusive no screenshot de página inteira, o plugin troca a tabela pela lista mobile; o seletor serve às duas.
    this.list = page.locator('.wishlist_table');
    this.items = this.list.locator('[data-row-id]');
    this.removedMessage = page.getByRole('alert').filter({ hasText: messages.wishlist.removed });
  }

  async goto() {
    await this.page.goto('/lista-de-desejos/');
    await expect(this.list).toBeVisible();
  }

  item(productName: string): Locator {
    return this.items.filter({ has: this.page.getByRole('link', { name: productName, exact: true }) });
  }

  price(productName: string): Locator {
    return this.item(productName).locator('td.product-price');
  }

  async priceCents(productName: string): Promise<number> {
    return toCents(await this.price(productName).innerText());
  }

  inStock(productName: string): Locator {
    return this.item(productName).locator('.wishlist-in-stock');
  }

  viewOptionsLink(productName: string): Locator {
    return this.item(productName).getByRole('link', { name: `Selecione as opções para “${productName}”` });
  }

  async openProductOptions(productName: string) {
    await this.viewOptionsLink(productName).click();
    await this.page.waitForURL('**/product/**');
  }

  async remove(productName: string) {
    await this.item(productName).locator('a.remove_from_wishlist').click();
    await expect(this.removedMessage).toBeVisible();
  }
}
