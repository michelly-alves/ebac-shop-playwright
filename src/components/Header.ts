import { type Locator, type Page, expect } from '@playwright/test';

export class Header {
  readonly miniCart: Locator;
  readonly miniCartTotal: Locator;
  readonly miniCartCount: Locator;
  readonly miniCartContent: Locator;
  readonly miniCartEmpty: Locator;
  readonly wishlistCount: Locator;
  readonly menu: Locator;
  readonly searchBox: Locator;
  readonly searchButton: Locator;

  constructor(page: Page) {
    const banner = page.getByRole('banner');
    this.miniCart = banner.locator('a.mini-cart');
    this.miniCartTotal = this.miniCart.locator('.amount');
    this.miniCartCount = this.miniCart.locator('.mini-cart-items');
    this.miniCartContent = banner.locator('.mini_cart_content');
    this.miniCartEmpty = this.miniCartContent.locator('ul.cart_empty');
    this.wishlistCount = banner.locator('a.wishlist-icon .count_wishlist');
    this.menu = banner.getByRole('navigation');
    this.searchBox = banner.locator('input[name="s"]');
    this.searchButton = banner.locator('form:has(input[name="s"]) [type="submit"]');
  }

  // Casa só o fim do texto porque o ícone (inserido via CSS) ocupa o começo do rótulo do link.
  menuLink(name: string): Locator {
    return this.menu.getByRole('link', { name: new RegExp(`${name}$`) });
  }

  async search(term: string) {
    await this.searchBox.fill(term);
    await this.searchButton.click();
  }

  async openMiniCart() {
    await this.miniCart.click();
    await expect(this.miniCartContent).toBeVisible();
  }
}
