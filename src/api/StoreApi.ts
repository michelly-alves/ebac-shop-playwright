import { test } from '@playwright/test';
import { STOCK_MARGIN } from '../data/products';
import { ApiClient } from './ApiClient';

const STORE_API = '/wp-json/wc/store/v1';

type Product = { id: number; name: string; variations: { id: number; attributes: { value: string }[] }[] };

type Variation = {
  id: number;
  is_in_stock: boolean;
  is_purchasable: boolean;
  prices: { price: string; currency_minor_unit: number };
  stock_availability: { text: string };
  add_to_cart: { maximum: number };
};

type Cart = { items: { id: number; quantity: number }[] };

// "end" atende os testes que afirmam números de estoque: as compras dos demais testes usam o início da lista.
export type VariationChoice = { managedStock?: boolean; from?: 'start' | 'end' };

export type AvailableVariation = { id: number; cartName: string; priceCents: number; stock: number };

// O texto ("76 em estoque") traz o estoque, limite do campo no carrinho; add_to_cart.maximum desconta as reservas.
const stockOf = (variation: Variation) => {
  const units = variation.stock_availability.text.match(/\d+/);
  return units ? Number(units[0]) : Number.POSITIVE_INFINITY;
};

export class StoreApi extends ApiClient {
  async productId(slug: string): Promise<number> {
    return (await this.product(slug)).id;
  }

  async availableVariation(
    slug: string,
    minStock = 1,
    { managedStock = false, from = 'start' }: VariationChoice = {},
  ): Promise<AvailableVariation> {
    const product = await this.product(slug);
    const required = minStock + STOCK_MARGIN;
    const candidates = (await this.variations(product.id)).filter(
      (variation) =>
        variation.is_in_stock &&
        variation.is_purchasable &&
        variation.add_to_cart.maximum >= required &&
        (!managedStock || Number.isFinite(stockOf(variation))),
    );
    const chosen = from === 'end' ? candidates.at(-1) : candidates[0];
    if (!chosen) {
      const stockControl = managedStock ? ' e controle de estoque' : '';
      throw new Error(`Nenhuma variação de "${product.name}" com ${required}+ unidades em estoque${stockControl}`);
    }

    const values = product.variations.find((variation) => variation.id === chosen.id)?.attributes ?? [];
    return {
      id: chosen.id,
      cartName: `${product.name} - ${values.map((attribute) => attribute.value).join(', ')}`,
      priceCents: Math.round(Number(chosen.prices.price) * 10 ** (2 - chosen.prices.currency_minor_unit)),
      stock: stockOf(chosen),
    };
  }

  async purchasableUnits(slug: string): Promise<number> {
    const variations = await this.variations(await this.productId(slug));
    return variations
      .filter((variation) => variation.is_in_stock)
      .reduce((sum, variation) => sum + Math.max(stockOf(variation) - STOCK_MARGIN, 0), 0);
  }

  async variationStock(variationId: number): Promise<number> {
    const { body } = await this.getJson<Variation>(`${STORE_API}/products/${variationId}`);
    return body.is_in_stock ? stockOf(body) : 0;
  }

  // add-item não é idempotente: após um 5xx, repete só se o item não chegou ao carrinho.
  async addToCart({ id, cartName }: AvailableVariation, quantity = 1) {
    await test.step(`pré-condição: adicionar ${quantity} × ${cartName} ao carrinho`, async () => {
      let cart = await this.cart();
      for (let attempt = 1; ; attempt++) {
        const response = await this.send('POST', `${STORE_API}/cart/add-item`, {
          headers: { Nonce: cart.nonce },
          data: { id, quantity },
        });
        if (response.ok()) return;
        if (response.status() < 500 || attempt > 1) {
          const body = (await response.text()).slice(0, 200);
          throw new Error(`Store API recusou ${cartName}: HTTP ${response.status()} ${body}`);
        }

        const current = await this.cart();
        const alreadyAdded = current.quantityOf(id) > cart.quantityOf(id);
        test.info().annotations.push({
          type: 'ambiente',
          description: `5xx na adição ao carrinho pela Store API: ${alreadyAdded ? 'o item já estava no carrinho' : 'adição repetida'}`,
        });
        if (alreadyAdded) return;
        cart = current;
      }
    });
  }

  private async product(slug: string): Promise<Product> {
    const { body } = await this.getJson<Product[]>(`${STORE_API}/products?slug=${slug}`);
    if (!body[0]) throw new Error(`Produto "${slug}" não encontrado na Store API`);
    return body[0];
  }

  // Sem orderby, a API lista do maior id para o menor; a ordem crescente é a da página do produto.
  private async variations(parentId: number): Promise<Variation[]> {
    const query = `type=variation&parent=${parentId}&per_page=100&orderby=id&order=asc`;
    return (await this.getJson<Variation[]>(`${STORE_API}/products?${query}`)).body;
  }

  private async cart() {
    const { body, headers } = await this.getJson<Cart>(`${STORE_API}/cart`);
    return {
      nonce: headers['nonce'],
      quantityOf: (variationId: number) =>
        body.items.filter((item) => item.id === variationId).reduce((sum, item) => sum + item.quantity, 0),
    };
  }
}
