import { type AvailableVariation, type StoreApi, type VariationChoice } from '../api/StoreApi';
import { type Customer } from '../data/customers';
import { type CheckoutPage, type PaymentMethod } from '../pages/CheckoutPage';
import { type OrderReceivedPage } from '../pages/OrderReceivedPage';

export async function addAvailableItem(
  storeApi: StoreApi,
  slug: string,
  minStock = 1,
  choice: VariationChoice = {},
): Promise<AvailableVariation> {
  const item = await storeApi.availableVariation(slug, minStock, choice);
  await storeApi.addToCart(item);
  return item;
}

export async function placeOrder(
  checkoutPage: CheckoutPage,
  orderReceivedPage: OrderReceivedPage,
  customer: Customer,
  payment: PaymentMethod = 'Transferência bancária',
): Promise<string> {
  await checkoutPage.goto();
  await checkoutPage.expectLoaded();
  await checkoutPage.fillBilling(customer);
  await checkoutPage.selectPayment(payment);
  await checkoutPage.acceptTerms();
  await checkoutPage.placeOrder();
  return orderReceivedPage.orderId();
}
