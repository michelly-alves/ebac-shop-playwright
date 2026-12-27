import { type Locator, type Page, type Request, expect } from '@playwright/test';
import { messages } from '../data/messages';
import { STOCK_MARGIN } from '../data/products';
import { requestSent } from '../utils/network';

// O formulário é multipart (name="add-to-cart"); a busca na URL cobre uma futura adição por AJAX (wc-ajax=add_to_cart).
const isAddToCartRequest = (request: Request) =>
  request.method() === 'POST' && /add[-_]to[-_]cart/.test(`${request.url()} ${request.postData() ?? ''}`);

// Sem a validação do navegador, o formulário seria enviado no próprio clique; a janela é margem para um CI lento.
const SUBMIT_WINDOW_MS = 5_000;

export type Variation = {
  variation_id: number;
  attributes: { attribute_size: string; attribute_color: string };
  is_in_stock: boolean;
  is_purchasable: boolean;
  max_qty: number | '';
  display_price: number;
  sku: string;
  variation_description: string;
};

export type SelectedVariation = {
  size: string;
  color: string;
  priceCents: number;
  stock: number;
  sku: string;
  description: string;
  cartName: string;
};

export class ProductPage {
  readonly page: Page;
  readonly title: Locator;
  readonly form: Locator;
  readonly sizeGroup: Locator;
  readonly colorGroup: Locator;
  readonly addToCartButton: Locator;
  readonly quantityInput: Locator;
  readonly quantityPlusButton: Locator;
  readonly quantityMinusButton: Locator;
  readonly variationId: Locator;
  readonly variationDescription: Locator;
  readonly availability: Locator;
  readonly sku: Locator;
  readonly successMessage: Locator;
  readonly addToWishlistLink: Locator;
  readonly browseWishlistLink: Locator;

  constructor(page: Page) {
    this.page = page;
    this.title = page.getByRole('heading', { level: 1 });
    this.form = page.locator('form.variations_form');
    this.sizeGroup = this.form.locator('[role="radiogroup"][data-attribute_name="attribute_size"]');
    this.colorGroup = this.form.locator('[role="radiogroup"][data-attribute_name="attribute_color"]');
    this.addToCartButton = this.form.locator('button.single_add_to_cart_button');
    this.quantityInput = this.form.locator('input[name="quantity"]');
    this.quantityPlusButton = this.form.getByRole('button', { name: '+', exact: true });
    this.quantityMinusButton = this.form.getByRole('button', { name: '-', exact: true });
    this.variationId = this.form.locator('input[name="variation_id"]');
    this.variationDescription = this.form.locator('.woocommerce-variation-description');
    this.availability = page.locator('.woocommerce-variation-availability');
    this.sku = page.locator('.product_meta .sku');
    this.successMessage = page.locator('.woocommerce-message[role="alert"]');
    const summary = page.locator('.summary');
    this.addToWishlistLink = summary.locator('a.add_to_wishlist');
    this.browseWishlistLink = summary.locator('.yith-wcwl-add-to-wishlist a[href*="/lista-de-desejos/"]');
  }

  async goto(slug: string) {
    await this.page.goto(`/product/${slug}/`);
    await expect(this.form).toBeVisible();
  }

  async productName(): Promise<string> {
    return (await this.title.innerText()).trim();
  }

  async variations(): Promise<Variation[]> {
    const raw = await this.form.getAttribute('data-product_variations');
    if (!raw) throw new Error('Produto sem data-product_variations: não é um produto variável?');
    return JSON.parse(raw) as Variation[];
  }

  async selectAvailableVariation(minStock = 1, { managedStock = false } = {}): Promise<SelectedVariation> {
    const name = await this.productName();
    const required = minStock + STOCK_MARGIN;
    const available = (await this.variations()).find(
      (v) => v.is_in_stock && v.is_purchasable && (v.max_qty === '' ? !managedStock : v.max_qty >= required),
    );
    if (!available) {
      const stockControl = managedStock ? ' e controle de estoque' : '';
      throw new Error(`Nenhuma variação de "${name}" com ${required}+ unidades em estoque${stockControl}`);
    }

    const { attribute_size: size, attribute_color: color } = available.attributes;
    await this.selectVariation(size, color);
    await expect(this.variationId).toHaveValue(String(available.variation_id));
    return {
      size,
      color,
      priceCents: Math.round(available.display_price * 100),
      stock: available.max_qty === '' ? Number.POSITIVE_INFINITY : available.max_qty,
      sku: available.sku,
      description: await this.page.evaluate((html) => {
        const el = document.createElement('div');
        el.innerHTML = html;
        return el.textContent ?? '';
      }, available.variation_description),
      cartName: `${name} - ${size}, ${color}`,
    };
  }

  // Antes de o plugin de variações marcar o formulário com wvs-loaded, os cliques em tamanho e cor são ignorados.
  async selectVariation(size: string, color: string) {
    await expect(this.form).toHaveClass(/\bwvs-loaded\b/);
    await this.sizeGroup.getByRole('radio', { name: size, exact: true }).click();
    await this.colorGroup.getByRole('radio', { name: color, exact: true }).click();
  }

  // Logo após a escolha da variação, o botão ainda tem a classe "disabled", e o clique apenas abre um alerta.
  async addToCart() {
    const expected = await this.expectedAddedMessage();
    await expect(this.addToCartButton).not.toHaveClass(/disabled/);
    await this.addToCartButton.click();
    await expect(this.successMessage).toContainText(expected);
  }

  async submitAddToCart(): Promise<boolean> {
    const sent = requestSent(this.page, isAddToCartRequest, SUBMIT_WINDOW_MS);
    await this.addToCartButton.click();
    return sent;
  }

  private async expectedAddedMessage(): Promise<RegExp> {
    return messages.product.addedToCart(await this.productName(), Number(await this.quantityInput.inputValue()));
  }

  // O tema oculta a mensagem de sucesso do plugin; a confirmação visível é o link mudar para "Browse wishlist".
  async addToWishlist() {
    await this.addToWishlistLink.click();
    await expect(this.browseWishlistLink).toBeVisible();
  }

  async addToCartExpectingDialog(): Promise<string> {
    let message = '';
    this.page.once('dialog', async (dialog) => {
      message = dialog.message();
      await dialog.dismiss();
    });
    await this.addToCartButton.click();
    await expect.poll(() => message, { message: 'nenhum alert foi exibido' }).not.toBe('');
    return message;
  }
}
