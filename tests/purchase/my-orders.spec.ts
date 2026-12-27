import { test, expect } from '../../src/fixtures/test';
import { buildCustomer, strongPassword, uniqueEmail } from '../../src/data/customers';
import { messages } from '../../src/data/messages';
import { secondProduct } from '../../src/data/products';
import { addAvailableItem, placeOrder } from '../../src/flows/purchase';
import { CheckoutPage } from '../../src/pages/CheckoutPage';
import { MyAccountPage } from '../../src/pages/MyAccountPage';
import { OrderReceivedPage } from '../../src/pages/OrderReceivedPage';
import { RegisterPage } from '../../src/pages/RegisterPage';
import { attachScreenshot } from '../../src/utils/evidence';

test.describe('Meus pedidos', () => {
  test('pedido de dois produtos do cliente logado aparece em Meus Pedidos com os dados do checkout e não é exibido a terceiros', async ({
    page,
    guestPage,
    newCustomer,
    showcase,
    storeApi,
    checkoutPage,
    orderReceivedPage,
    myAccountPage,
  }, testInfo) => {
    const first = await addAvailableItem(storeApi, showcase.slug);
    const second = await addAvailableItem(storeApi, secondProduct.slug);
    const total = first.priceCents + second.priceCents;
    const address = buildCustomer({ email: newCustomer.email });

    const orderId = await test.step('finalizar a compra logado', async () => {
      const id = await placeOrder(checkoutPage, orderReceivedPage, address);
      await expect(orderReceivedPage.email).toHaveText(newCustomer.email);
      await expect(orderReceivedPage.item(first.cartName)).toContainText('× 1');
      await expect(orderReceivedPage.item(second.cartName)).toContainText('× 1');
      await expect(orderReceivedPage.total).toHaveCents(total);
      return id;
    });

    const orderReceivedUrl = page.url();
    testInfo.annotations.push({ type: 'pedido', description: orderId });

    await test.step('pedido listado em Meus Pedidos', async () => {
      await myAccountPage.gotoOrders();
      await expect(myAccountPage.order(orderId)).toBeVisible();
      await expect(myAccountPage.orderStatus(orderId)).toHaveText(messages.order.waitingStatus);
      await expect(myAccountPage.orderTotal(orderId)).toHaveCents(total);
    });

    await test.step('detalhe do pedido confere com o que foi comprado', async () => {
      await myAccountPage.openOrder(orderId);
      await expect(myAccountPage.orderSummary).toHaveText(
        messages.order.summary(orderId, messages.order.waitingStatus),
      );
      await expect(myAccountPage.orderDetailsItem(first.cartName)).toContainText('× 1');
      await expect(myAccountPage.orderDetailsItem(second.cartName)).toContainText('× 1');
      await expect(myAccountPage.orderDetailsTotal).toHaveCents(total);
      await expect(myAccountPage.orderBillingAddress).toContainText(address.address);
      await expect(myAccountPage.orderBillingAddress).toContainText(newCustomer.email);
    });

    await test.step('visitante com o link do pedido recebido precisa entrar e não vê os dados', async () => {
      const visitorView = new OrderReceivedPage(guestPage);
      await guestPage.goto(orderReceivedUrl);
      await expect(visitorView.loginForm).toBeVisible();
      await expect(visitorView.email).toBeHidden();
      await expect(visitorView.orderDetails).toBeHidden();
      await expect(visitorView.billingAddress).toBeHidden();
    });

    await test.step('outro cliente não acessa o pedido', async () => {
      const otherRegistration = new RegisterPage(guestPage);
      await otherRegistration.goto();
      await otherRegistration.register(uniqueEmail(), strongPassword());
      const otherAccount = new MyAccountPage(guestPage);
      await otherAccount.expectLoggedIn();

      await otherAccount.gotoOrder(orderId);
      await expect(otherAccount.errorNotice).toContainText(messages.order.invalid);
      await expect(otherAccount.orderDetails).toBeHidden();
      await expect(otherAccount.orderBillingAddress).toBeHidden();
    });
  });

  test('cliente que entra pelo checkout mantém o carrinho, e o pedido aparece em Meus Pedidos', async ({
    guestPage,
    guestStoreApi,
    newCustomer,
    showcase,
    myAccountPage,
  }, testInfo) => {
    const checkoutPage = new CheckoutPage(guestPage);

    const item = await test.step('visitante (sessão deslogada) leva o produto ao checkout', async () => {
      const added = await addAvailableItem(guestStoreApi, showcase.slug);
      await checkoutPage.goto();
      await checkoutPage.expectLoaded();
      return added;
    });

    await test.step('entrar pelo checkout mantém o carrinho e preenche o e-mail da conta', async () => {
      await checkoutPage.login(newCustomer.email, newCustomer.password);
      await expect(checkoutPage.reviewItem(item.cartName)).toContainText('× 1');
      await expect(checkoutPage.email).toHaveValue(newCustomer.email);
    });

    const orderId = await test.step('finalizar a compra', () =>
      placeOrder(checkoutPage, new OrderReceivedPage(guestPage), buildCustomer({ email: newCustomer.email })));

    testInfo.annotations.push({ type: 'pedido', description: orderId });

    await test.step('o pedido aparece em Meus Pedidos da conta', async () => {
      await myAccountPage.gotoOrders();
      await expect(myAccountPage.order(orderId)).toBeVisible();
      await expect(myAccountPage.orderTotal(orderId)).toHaveCents(item.priceCents);
    });
  });

  test('visitante que cria a conta no checkout vê o pedido em Meus Pedidos', async ({
    showcase,
    storeApi,
    checkoutPage,
    orderReceivedPage,
    myAccountPage,
  }, testInfo) => {
    const item = await addAvailableItem(storeApi, showcase.slug);

    const orderId = await test.step('finalizar a compra marcando "Criar uma conta?"', async () => {
      await checkoutPage.goto();
      await checkoutPage.expectLoaded();
      await checkoutPage.fillBilling(buildCustomer({ email: uniqueEmail() }));
      await checkoutPage.createAccount(strongPassword());
      await checkoutPage.acceptTerms();
      await checkoutPage.placeOrder();
      return orderReceivedPage.orderId();
    });

    testInfo.annotations.push({ type: 'pedido', description: orderId });

    await test.step('a conta criada já está autenticada e lista o pedido', async () => {
      await myAccountPage.gotoOrders();
      await expect(myAccountPage.order(orderId)).toBeVisible();
      await expect(myAccountPage.orderTotal(orderId)).toHaveCents(item.priceCents);
    });
  });

  // Caracteriza a regra do WooCommerce: o pedido de visitante só é vinculado à conta após a confirmação do e-mail.
  test('pedido feito como visitante não aparece em Meus Pedidos de conta com o mesmo e-mail', async ({
    newCustomer,
    guestPage,
    guestStoreApi,
    showcase,
    myAccountPage,
  }, testInfo) => {
    const orderId = await test.step('visitante (sessão deslogada) compra usando o e-mail da conta', async () => {
      await addAvailableItem(guestStoreApi, showcase.slug);
      const id = await placeOrder(
        new CheckoutPage(guestPage),
        new OrderReceivedPage(guestPage),
        buildCustomer({ email: newCustomer.email }),
        'Pagamento na entrega',
      );
      await attachScreenshot(testInfo, guestPage, 'pedido-do-visitante');
      return id;
    });

    testInfo.annotations.push({ type: 'pedido', description: orderId });

    await test.step('a conta com o mesmo e-mail não enxerga o pedido', async () => {
      await myAccountPage.gotoOrders();
      await expect(myAccountPage.orderLink(orderId)).toHaveCount(0);
      await expect(myAccountPage.confirmEmailNotice).toBeVisible();
      await expect(myAccountPage.confirmEmailLink).toBeVisible();
      await attachScreenshot(testInfo, myAccountPage.page, 'meus-pedidos-da-conta-sem-o-pedido');
    });
  });
});
