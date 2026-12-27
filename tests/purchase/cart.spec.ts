import { type AvailableVariation } from '../../src/api/StoreApi';
import { test, expect } from '../../src/fixtures/test';
import { messages } from '../../src/data/messages';
import { secondProduct } from '../../src/data/products';
import { addAvailableItem } from '../../src/flows/purchase';
import { AUTO_UPDATE_TIMEOUT_MS } from '../../src/pages/CartPage';
import { attachScreenshot, attachText } from '../../src/utils/evidence';
import { formatBRL, toCents } from '../../src/utils/money';

const COUPON = process.env.CUPOM;

test.describe('Carrinho', () => {
  let item: AvailableVariation;

  test.beforeEach(async ({ showcase, storeApi, cartPage }) => {
    item = await addAvailableItem(storeApi, showcase.slug, 3, { managedStock: true, from: 'end' });
    await cartPage.goto();
    await expect(cartPage.item(item.cartName)).toBeVisible();
  });

  test('aumentar a quantidade pelo botão + recalcula subtotal e total', async ({ cartPage }) => {
    await cartPage.incrementOnceAndUpdate(item.cartName);

    await expect(cartPage.quantityInput(item.cartName)).toHaveValue('2');
    await expect(cartPage.lineSubtotal(item.cartName)).toHaveCents(item.priceCents * 2);
    await expect(cartPage.total).toHaveCents(item.priceCents * 2);
  });

  test('diminuir a quantidade pelo botão − recalcula subtotal e total', async ({ cartPage }) => {
    await cartPage.changeQuantity(item.cartName, 2);
    await expect(cartPage.total).toHaveCents(item.priceCents * 2);

    await cartPage.decrementOnceAndUpdate(item.cartName);

    await expect(cartPage.quantityInput(item.cartName)).toHaveValue('1');
    await expect(cartPage.lineSubtotal(item.cartName)).toHaveCents(item.priceCents);
    await expect(cartPage.total).toHaveCents(item.priceCents);
  });

  test(
    'BUG-05: o primeiro clique em "+" deveria atualizar o carrinho como os seguintes',
    { tag: '@bug' },
    async ({ page, cartPage }, testInfo) => {
      const plusButton = cartPage.plusButton(item.cartName);
      const expectedSubtotal = item.priceCents * 2;
      const autoUpdate = page
        .waitForRequest((r) => r.method() === 'POST' && r.url().includes('/carrinho'), {
          timeout: AUTO_UPDATE_TIMEOUT_MS,
        })
        .then(
          () => 'sim',
          () => 'não',
        );

      await plusButton.click();
      await expect(cartPage.quantityInput(item.cartName)).toHaveValue('2');
      await expect
        .soft(cartPage.lineSubtotal(item.cartName), 'BUG-05: o 1º clique em "+" deveria atualizar o subtotal')
        .toHaveCents(expectedSubtotal, { timeout: AUTO_UPDATE_TIMEOUT_MS });
      const subtotalAfterFirstClick = await cartPage.lineSubtotalCents(item.cartName);
      await attachScreenshot(testInfo, cartPage.item(item.cartName), 'bug05-qtd-2-subtotal-de-1');

      await cartPage.waitForCartUpdate(() => plusButton.click());
      const subtotalAfterSecondClick = await cartPage.lineSubtotalCents(item.cartName);
      await attachText(testInfo, 'bug05-medicao', [
        `Preço unitário: ${formatBRL(item.priceCents)}`,
        `1º clique em "+": quantidade 2, update automático: ${await autoUpdate}, subtotal ${formatBRL(subtotalAfterFirstClick)} (esperado ${formatBRL(expectedSubtotal)})`,
        `2º clique em "+": quantidade 3, update automático, subtotal ${formatBRL(subtotalAfterSecondClick)}`,
      ]);
    },
  );

  test('com dois produtos, o total é a soma das linhas e é recalculado ao remover um', async ({
    storeApi,
    cartPage,
    header,
  }) => {
    const second = await addAvailableItem(storeApi, secondProduct.slug);
    await cartPage.goto();

    await expect(cartPage.items).toHaveCount(2);
    await expect(cartPage.lineSubtotal(item.cartName)).toHaveCents(item.priceCents);
    await expect(cartPage.lineSubtotal(second.cartName)).toHaveCents(second.priceCents);
    await expect(cartPage.subtotal).toHaveCents(item.priceCents + second.priceCents);
    await expect(cartPage.total).toHaveCents(item.priceCents + second.priceCents);
    await expect(header.miniCartCount).toHaveText('2');
    await expect(header.miniCartTotal).toHaveCents(item.priceCents + second.priceCents);

    await cartPage.removeItem(item.cartName);

    await expect(cartPage.items).toHaveCount(1);
    await expect(cartPage.item(second.cartName)).toBeVisible();
    await expect(cartPage.total).toHaveCents(second.priceCents);
  });

  test(
    'BUG-07: mini carrinho deveria acompanhar a alteração de quantidade feita no carrinho',
    { tag: '@bug' },
    async ({ page, cartPage, header }, testInfo) => {
      const expectedTotal = item.priceCents * 2;
      await cartPage.changeQuantity(item.cartName, 2);
      await expect(cartPage.total).toHaveCents(expectedTotal);

      await expect
        .soft(header.miniCartTotal, 'BUG-07: o mini carrinho deveria mostrar o total novo')
        .toHaveCents(expectedTotal, { timeout: 5_000 });
      const miniCartBeforeReload = (await header.miniCart.innerText()).replace(/\s+/g, ' ').trim();
      const cartFragmentsLoaded = (await page.locator('script[src*="cart-fragments"]').count()) > 0;
      await attachScreenshot(testInfo, page, 'bug07-mini-carrinho-desatualizado');

      await cartPage.goto();
      await expect(header.miniCartTotal).toHaveCents(expectedTotal);
      await attachText(testInfo, 'bug07-medicao', [
        `Total na tabela do carrinho: ${formatBRL(expectedTotal)}`,
        `Mini carrinho 5s após alterar a quantidade para 2: ${miniCartBeforeReload}`,
        `Mini carrinho após recarregar a página: ${(await header.miniCart.innerText()).replace(/\s+/g, ' ').trim()}`,
        `Script wc-cart-fragments, que atualiza o mini carrinho, carregado na página: ${cartFragmentsLoaded ? 'sim' : 'não'}`,
      ]);
    },
  );

  test('remover o item esvazia o carrinho e oferece desfazer', async ({ cartPage }) => {
    await cartPage.removeItem(item.cartName);

    const productName = item.cartName.split(' - ')[0];
    await expect(cartPage.notice).toContainText(messages.cart.removed(productName));
    await expect(cartPage.notice.getByRole('link', { name: 'Desfazer?' })).toBeVisible();
    await expect(cartPage.emptyState).toBeVisible();

    await cartPage.notice.getByRole('link', { name: 'Desfazer?' }).click();
    await expect(cartPage.items).toHaveCount(1);
    await expect(cartPage.item(item.cartName)).toBeVisible();
  });

  test('não aceita quantidade acima do estoque disponível', async ({ cartPage }) => {
    const input = cartPage.quantityInput(item.cartName);
    await expect(input).toHaveAttribute('max', String(item.stock));

    const sent = await cartPage.submitQuantity(item.cartName, item.stock + 1);

    // Verifica o estado da validação, e não o texto, que varia conforme o idioma do navegador.
    expect(await input.evaluate((el: HTMLInputElement) => el.validity.rangeOverflow)).toBe(true);
    expect(sent, 'a quantidade acima do estoque não deveria ser enviada ao servidor').toBe(false);
    await cartPage.goto();
    await expect(cartPage.quantityInput(item.cartName)).toHaveValue('1');
    await expect(cartPage.total).toHaveCents(item.priceCents);
  });

  test(
    'BUG-04: carrinho não deveria salvar quantidade acima do estoque nem dizer "Carrinho atualizado."',
    { tag: '@bug' },
    async ({ page, cartPage, header }, testInfo) => {
      const requested = item.stock + 5;
      await cartPage.forceQuantity(item.cartName, requested);

      await expect(cartPage.errorNotice).toContainText(messages.cart.insufficientStock);
      const alertMessages = await cartPage.alerts.allInnerTexts();
      const savedQuantity = Number(await cartPage.quantityInput(item.cartName).inputValue());
      const total = await cartPage.totalCents();
      await attachScreenshot(testInfo, page, 'bug04-mensagens-contraditorias');
      await attachText(testInfo, 'bug04-medicao', [
        `Estoque da variação: ${item.stock}`,
        `Quantidade enviada: ${requested}`,
        `Quantidade salva no carrinho: ${savedQuantity}`,
        `Total do carrinho: ${formatBRL(total)}`,
        `Mini carrinho: ${(await header.miniCart.innerText()).replace(/\s+/g, ' ').trim()}`,
        'Mensagens exibidas:',
        ...alertMessages.map((m) => `  - ${m.replace(/\s+/g, ' ').trim()}`),
      ]);

      expect
        .soft(alertMessages.join('\n'), 'BUG-04: não deveria dizer "Carrinho atualizado." acima do estoque')
        .not.toContain(messages.cart.updated);
      expect
        .soft(savedQuantity, 'BUG-04: a quantidade salva não deveria passar do estoque')
        .toBeLessThanOrEqual(item.stock);
    },
  );

  test('não aceita quantidade negativa', async ({ cartPage }) => {
    const input = cartPage.quantityInput(item.cartName);

    const sent = await cartPage.submitQuantity(item.cartName, -1);

    expect(await input.evaluate((el: HTMLInputElement) => el.validity.rangeUnderflow)).toBe(true);
    expect(sent, 'a quantidade negativa não deveria ser enviada ao servidor').toBe(false);
    await cartPage.goto();
    await expect(cartPage.quantityInput(item.cartName)).toHaveValue('1');
    await expect(cartPage.total).toHaveCents(item.priceCents);
  });

  test('cupom inexistente é recusado e o total não muda', async ({ cartPage }) => {
    const code = 'CUPOMINEXISTENTE';

    await cartPage.applyCoupon(code);

    // O idioma da mensagem é verificado no BUG-02b; aqui, apenas a recusa do código.
    await expect(cartPage.couponMessage(code)).toBeVisible();
    await expect(cartPage.total).toHaveCents(item.priceCents);
  });

  test('cupom vazio pede o código e o total não muda', async ({ cartPage }) => {
    await cartPage.applyCoupon('');

    await expect(cartPage.couponError).toHaveText(messages.cart.couponRequired);
    await expect(cartPage.total).toHaveCents(item.priceCents);
  });

  test('cupom válido aplica desconto e o total vira subtotal − desconto', async ({ cartPage }) => {
    test.skip(!COUPON, 'Defina CUPOM com um cupom válido: o ambiente não oferece cupom nem painel para criá-lo');

    const subtotal = toCents(await cartPage.subtotal.innerText());
    await cartPage.applyCoupon(COUPON!);

    await expect(cartPage.cartDiscount, 'o cupom deveria gerar uma linha de desconto').toBeVisible();
    const discount = toCents(await cartPage.cartDiscount.locator('.amount').innerText());

    expect(discount, 'o desconto deveria ser maior que zero').toBeGreaterThan(0);
    await expect(cartPage.total).toHaveCents(subtotal - discount);
  });

  test(
    'BUG-02b: mensagem de cupom inexistente deveria estar em português',
    { tag: '@bug' },
    async ({ cartPage }, testInfo) => {
      const code = 'CUPOMINEXISTENTE';
      await cartPage.applyCoupon(code);

      const alert = cartPage.couponMessage(code);
      await expect(alert).toBeVisible();
      const shown = (await alert.innerText()).trim();

      await attachScreenshot(testInfo, alert, 'bug02b-mensagem-em-ingles');
      await attachText(testInfo, 'bug02b-mensagem', [`Mensagem exibida: ${shown}`]);

      expect.soft(shown, 'BUG-02b: a mensagem deveria estar em português').toContain('não existe');
    },
  );
});

test.describe('Carrinho vazio', () => {
  test('carrinho vazio avisa na tela e no mini carrinho do cabeçalho', async ({ cartPage, header }) => {
    await cartPage.goto();

    await expect(cartPage.emptyState).toBeVisible();
    await expect(cartPage.items).toHaveCount(0);
    await expect(header.miniCartCount).toHaveText('0');
    await expect(header.miniCartTotal).toHaveCents(0);

    await header.openMiniCart();
    await expect(header.miniCartEmpty).toBeVisible();
  });
});
