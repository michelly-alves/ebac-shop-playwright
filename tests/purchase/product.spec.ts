import { test, expect } from '../../src/fixtures/test';
import { messages } from '../../src/data/messages';
import { soldOutVariationProduct } from '../../src/data/products';

test.describe('Página de produto', () => {
  test('exige escolher tamanho e cor antes de adicionar ao carrinho', async ({ showcase, productPage, cartPage }) => {
    await productPage.goto(showcase.slug);
    await expect(productPage.addToCartButton).toHaveClass(/wc-variation-selection-needed/);

    expect(await productPage.addToCartExpectingDialog()).toBe(messages.product.selectVariation);

    await cartPage.goto();
    await expect(cartPage.emptyState).toBeVisible();
  });

  test('bloqueia a compra de variação fora de estoque', async ({ productPage, cartPage }) => {
    await productPage.goto(soldOutVariationProduct.slug);
    const soldOut = (await productPage.variations()).find((v) => !v.is_in_stock);
    test.skip(!soldOut, 'Nenhuma variação esgotada no momento: o estoque do ambiente mudou');

    await productPage.selectVariation(soldOut!.attributes.attribute_size, soldOut!.attributes.attribute_color);
    await expect(productPage.availability).toHaveText(messages.product.outOfStock);
    await expect(productPage.addToCartButton).toHaveClass(/wc-variation-is-unavailable/);

    expect(await productPage.addToCartExpectingDialog()).toBe(messages.product.variationUnavailable);

    await cartPage.goto();
    await expect(cartPage.emptyState).toBeVisible();
  });

  test('escolher tamanho e cor mostra a descrição, o estoque e o SKU da variação', async ({
    showcase,
    productPage,
  }) => {
    await productPage.goto(showcase.slug);
    await expect(productPage.variationDescription).toBeHidden();
    await expect(productPage.availability).toBeHidden();
    const productSku = (await productPage.sku.innerText()).trim();

    const item = await productPage.selectAvailableVariation(1, { managedStock: true });

    await expect(productPage.variationDescription).toHaveText(item.description);
    await expect(productPage.availability).toHaveText(messages.product.inStock(item.stock));
    await expect(productPage.sku).toHaveText(item.sku);
    expect(item.sku, 'a variação tem SKU próprio, diferente do produto').not.toBe(productSku);
  });
});

test.describe('Página de produto - quantidade', () => {
  test('comprar 2 unidades pelo "+" da página do produto leva as 2 ao carrinho', async ({
    showcase,
    productPage,
    cartPage,
    header,
  }) => {
    await productPage.goto(showcase.slug);
    const item = await productPage.selectAvailableVariation(2);

    await productPage.quantityPlusButton.click();
    await expect(productPage.quantityInput).toHaveValue('2');
    await productPage.addToCart();
    await expect(header.miniCartCount).toHaveText('2');

    await cartPage.goto();
    await expect(cartPage.quantityInput(item.cartName)).toHaveValue('2');
    await expect(cartPage.lineSubtotal(item.cartName)).toHaveCents(item.priceCents * 2);
    await expect(cartPage.total).toHaveCents(item.priceCents * 2);
  });

  test('a quantidade fica entre 1 e o estoque da variação escolhida', async ({ showcase, productPage, cartPage }) => {
    await productPage.goto(showcase.slug);
    const item = await productPage.selectAvailableVariation(1, { managedStock: true });
    const quantity = productPage.quantityInput;

    await test.step('o campo é limitado ao estoque da variação', async () => {
      await expect(quantity).toHaveAttribute('min', '1');
      await expect(quantity).toHaveAttribute('max', String(item.stock));
    });

    await test.step('"−" não desce de 1 e "+" não passa do estoque', async () => {
      await productPage.quantityMinusButton.click();
      await expect(quantity).toHaveValue('1');
      await quantity.fill(String(item.stock));
      await productPage.quantityPlusButton.click();
      await expect(quantity).toHaveValue(String(item.stock));
    });

    await test.step('digitar acima do estoque não adiciona ao carrinho', async () => {
      await quantity.fill(String(item.stock + 1));
      // Com o botão desabilitado, o clique abriria o alerta de seleção, e o teste passaria por um motivo incorreto.
      await expect(productPage.addToCartButton).not.toHaveClass(/disabled/);
      const sent = await productPage.submitAddToCart();
      // Verifica o estado da validação, e não o texto, que varia conforme o idioma do navegador.
      expect(await quantity.evaluate((el: HTMLInputElement) => el.validity.rangeOverflow)).toBe(true);
      expect(sent, 'a quantidade acima do estoque não deveria ser enviada ao servidor').toBe(false);

      await cartPage.goto();
      await expect(cartPage.emptyState).toBeVisible();
    });
  });
});
