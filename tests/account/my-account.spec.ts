import { test, expect } from '../../src/fixtures/test';
import { buildCustomer, strongPassword } from '../../src/data/customers';
import { messages } from '../../src/data/messages';
import { addAvailableItem } from '../../src/flows/purchase';

test.describe('Minha conta', () => {
  test('alterar a senha: a conta entra com a nova e recusa a antiga', async ({
    newCustomer,
    accountDetailsPage,
    myAccountPage,
    loginPage,
  }) => {
    const newPassword = strongPassword();

    await accountDetailsPage.goto();
    await accountDetailsPage.fillName('Ana', 'Souza', 'Ana QA');
    await accountDetailsPage.fillPasswordChange(newCustomer.password, newPassword);
    await accountDetailsPage.save();

    await myAccountPage.logoutLink.click();
    await expect(loginPage.form).toBeVisible();

    await loginPage.login(newCustomer.email, newCustomer.password);
    await loginPage.expectError(messages.login.wrongPassword(newCustomer.email));

    await loginPage.login(newCustomer.email, newPassword);
    await myAccountPage.expectLoggedIn();
  });

  test('endereço de faturamento salvo aparece em Endereços e vem preenchido no checkout', async ({
    newCustomer,
    showcase,
    addressesPage,
    storeApi,
    checkoutPage,
  }) => {
    const address = buildCustomer({ email: newCustomer.email });

    await test.step('salvar o endereço de faturamento', async () => {
      await addressesPage.gotoEdit('faturamento');
      await addressesPage.fillAddress(address);
      await addressesPage.save();

      await expect(addressesPage.billingAddress).toContainText(`${address.firstName} ${address.lastName}`);
      await expect(addressesPage.billingAddress).toContainText(address.address);
      await expect(addressesPage.billingAddress).toContainText(address.postcode);
    });

    await test.step('o checkout já vem com o endereço salvo', async () => {
      await addAvailableItem(storeApi, showcase.slug);
      await checkoutPage.goto();
      await checkoutPage.expectLoaded();

      await expect(checkoutPage.firstName).toHaveValue(address.firstName);
      await expect(checkoutPage.lastName).toHaveValue(address.lastName);
      await expect(checkoutPage.address).toHaveValue(address.address);
      await expect(checkoutPage.city).toHaveValue(address.city);
      await expect(checkoutPage.postcode).toHaveValue(address.postcode);
      await expect(checkoutPage.phone).toHaveValue(address.phone);
      await expect(checkoutPage.email).toHaveValue(newCustomer.email);
    });
  });
});
