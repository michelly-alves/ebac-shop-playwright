import { type Locator, type Page } from '@playwright/test';

export class ProductListPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly productTitles: Locator;
  readonly noResults: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { level: 1 });
    this.productTitles = page.getByRole('main').getByRole('heading', { level: 3 });
    this.noResults = page.locator('.woocommerce-no-products-found');
  }

  product(name: string): Locator {
    return this.productTitles.getByRole('link', { name, exact: true });
  }
}
