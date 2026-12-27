import { test, expect } from '../../src/fixtures/test';
import { buildCustomer } from '../../src/data/customers';
import { addAvailableItem, placeOrder } from '../../src/flows/purchase';
import { attachText } from '../../src/utils/evidence';

test.describe('Integridade transacional', () => {
  test('a compra dá baixa no estoque da variação', async ({
    showcase,
    storeApi,
    checkoutPage,
    orderReceivedPage,
  }, testInfo) => {
    const quantity = 2;
    // Só este teste compra a última variação: a baixa observada é a do próprio pedido.
    const item = await storeApi.availableVariation(showcase.slug, quantity, { managedStock: true, from: 'end' });
    await storeApi.addToCart(item, quantity);

    const orderId = await placeOrder(checkoutPage, orderReceivedPage, buildCustomer());

    const stockAfter = await storeApi.variationStock(item.id);
    await attachText(testInfo, 'baixa-de-estoque', [
      `Pedido: #${orderId}`,
      `Variação: ${item.cartName}`,
      `Estoque antes: ${item.stock}`,
      `Unidades compradas: ${quantity}`,
      `Estoque depois: ${stockAfter}`,
    ]);

    expect(stockAfter, 'a baixa deveria ser exatamente a quantidade comprada').toBe(item.stock - quantity);
  });

  test('a mesma variação adicionada duas vezes soma em uma única linha', async ({
    showcase,
    productPage,
    cartPage,
  }) => {
    await productPage.goto(showcase.slug);
    const first = await productPage.selectAvailableVariation(2);
    await productPage.addToCart();
    await productPage.goto(showcase.slug);
    const second = await productPage.selectAvailableVariation(2);
    await productPage.addToCart();
    expect(second.cartName, 'as duas adições devem ser da mesma variação').toBe(first.cartName);

    await cartPage.goto();
    await expect(cartPage.items).toHaveCount(1);
    await expect(cartPage.quantityInput(first.cartName)).toHaveValue('2');
    await expect(cartPage.lineSubtotal(first.cartName)).toHaveCents(first.priceCents * 2);
    await expect(cartPage.total).toHaveCents(first.priceCents * 2);
  });

  test('duplo clique em "Finalizar compra" cria apenas um pedido', async ({
    page,
    newCustomer,
    showcase,
    storeApi,
    checkoutPage,
    orderReceivedPage,
    myAccountPage,
  }) => {
    await addAvailableItem(storeApi, showcase.slug);
    await checkoutPage.goto();
    await checkoutPage.expectLoaded();
    await checkoutPage.fillBilling(buildCustomer({ email: newCustomer.email }));
    await checkoutPage.selectPayment('Pagamento na entrega');
    await checkoutPage.acceptTerms();

    await Promise.all([
      page.waitForURL('**/checkout/order-received/**'),
      checkoutPage.placeOrderButton.dblclick({ delay: 50 }).catch(() => undefined),
    ]);
    await expect(orderReceivedPage.heading).toBeVisible();

    await myAccountPage.gotoOrders();
    await expect(myAccountPage.orderRows).toHaveCount(1);
  });

  test('resposta 502 após a criação do pedido: a nova tentativa não duplica o pedido', async ({
    newCustomer,
    showcase,
    storeApi,
    checkoutPage,
    myAccountPage,
  }, testInfo) => {
    await addAvailableItem(storeApi, showcase.slug);
    await checkoutPage.goto();
    await checkoutPage.expectLoaded();
    await checkoutPage.fillBilling(buildCustomer({ email: newCustomer.email }));
    await checkoutPage.selectPayment('Pagamento na entrega');
    await checkoutPage.acceptTerms();

    const orderId = await test.step('o servidor cria o pedido, e o navegador recebe 502', () =>
      checkoutPage.placeOrderLosingResponse());

    await expect(checkoutPage.orderHistoryLink, 'o aviso deve direcionar o cliente a "Meus pedidos"').toBeVisible();
    const lostReplyNotice = await checkoutPage.submitNotices.innerText();

    await test.step('o cliente tenta novamente, e a loja recusa o envio', () => checkoutPage.submitExpectingErrors());

    const retryNotice = await checkoutPage.errorNotice.innerText();
    await attachText(testInfo, 'resposta-perdida', [
      `Pedido criado pelo servidor: #${orderId}`,
      `Aviso exibido após o 502: ${lostReplyNotice}`,
      `Aviso exibido na nova tentativa: ${retryNotice}`,
    ]);

    await myAccountPage.gotoOrders();
    await expect(myAccountPage.orderRows).toHaveCount(1);
    await expect(myAccountPage.orderLink(orderId)).toBeVisible();
  });
});
