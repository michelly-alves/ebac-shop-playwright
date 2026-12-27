import { type APIRequestContext, test } from '@playwright/test';
import { ApiClient, type ResponseRecorder } from './ApiClient';
import { type StoreApi } from './StoreApi';

const WISHLIST_API = '/wp-json/yith/wishlist/v1';

export class WishlistApi extends ApiClient {
  constructor(
    request: APIRequestContext,
    private readonly store: StoreApi,
    recorder?: ResponseRecorder,
  ) {
    super(request, recorder);
  }

  async add(slug: string) {
    await test.step(`pré-condição: adicionar ${slug} à lista de desejos`, async () => {
      const productId = await this.store.productId(slug);
      const headers = await this.authHeaders();
      // O plugin recusa um produto que já está na lista, então repetir após um 5xx não o duplica.
      const add = () => this.send('POST', `${WISHLIST_API}/items`, { headers, data: { product_id: productId } });
      let response = await add();
      if (response.status() >= 500) response = await add();

      const { body } = await this.getJson<{ isAdded: boolean }>(`${WISHLIST_API}/products/${productId}`, headers);
      if (!body.isAdded) {
        const detail = `HTTP ${response.status()} ${(await response.text()).slice(0, 200)}`;
        throw new Error(`"${slug}" não entrou na lista de desejos: ${detail}`);
      }
    });
  }

  // Sem X-WP-Nonce, a sessão logada é atendida como visitante e o item vai para a lista da sessão; visitante não recebe nonce.
  private async authHeaders(): Promise<Record<string, string>> {
    const response = await this.get('/wp-admin/admin-ajax.php?action=rest-nonce');
    return response.ok() ? { 'X-WP-Nonce': (await response.text()).trim() } : {};
  }
}
