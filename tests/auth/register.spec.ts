import { test, expect } from '../../src/fixtures/test';
import { strongPassword, uniqueEmail } from '../../src/data/customers';
import { messages } from '../../src/data/messages';
import { attachScreenshot, attachText } from '../../src/utils/evidence';

test.describe('Cadastro - Minha conta', () => {
  test.beforeEach(async ({ registerPage }) => {
    await registerPage.goto();
  });

  test(
    'cadastra com e-mail novo e entra logado no painel',
    { tag: '@smoke' },
    async ({ registerPage, myAccountPage }) => {
      const email = uniqueEmail();

      await registerPage.register(email, strongPassword());

      await myAccountPage.expectLoggedIn(email.split('@')[0]);
    },
  );

  test(
    'BUG-01: o primeiro clique em "Register" deveria cadastrar, mesmo com a senha preenchida sem digitar',
    { tag: '@bug' },
    async ({ registerPage, myAccountPage }, testInfo) => {
      const buttonPosition = () =>
        registerPage.registerButton.evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));

      await registerPage.fillCredentials(uniqueEmail(), strongPassword());
      const before = await buttonPosition();
      await attachScreenshot(testInfo, registerPage.form, 'bug01-antes-do-clique');

      await registerPage.registerButton.click();
      const after = await buttonPosition();
      await attachScreenshot(testInfo, registerPage.form, 'bug01-depois-do-clique');
      await attachText(testInfo, 'bug01-medicao', [
        `Posição do botão Register antes do clique: y=${before}px`,
        `Posição do botão Register depois do clique: y=${after}px`,
        `Deslocamento causado pelo medidor de força de senha: ${after - before}px`,
        `Medidor exibido: "${await registerPage.strengthMeter.innerText()}"`,
      ]);

      await expect
        .soft(myAccountPage.navigation, 'BUG-01: o primeiro clique deveria cadastrar e abrir o painel da conta')
        .toBeVisible({ timeout: 15_000 });
    },
  );

  test('conta cadastrada consegue fazer login depois', async ({ page, registerPage, loginPage, myAccountPage }) => {
    const email = uniqueEmail();
    const password = strongPassword();
    await registerPage.register(email, password);
    await myAccountPage.expectLoggedIn();

    await myAccountPage.logoutLink.click();
    await expect(loginPage.form).toBeVisible();
    await loginPage.login(email, password);

    await myAccountPage.expectLoggedIn(email.split('@')[0]);
    await expect(page).toHaveURL(/\/minha-conta\/$/);
  });

  test('não permite cadastrar e-mail já existente', async ({ existingAccount, registerPage }) => {
    await registerPage.register(existingAccount.email, strongPassword());

    // O idioma da mensagem é verificado no BUG-02a; aqui, apenas a recusa do cadastro.
    await expect(registerPage.errorNotice).toContainText(existingAccount.email);
    await expect(registerPage.form).toBeVisible();
  });

  test(
    'BUG-02a: mensagem de e-mail já cadastrado deveria estar em português',
    { tag: '@bug' },
    async ({ existingAccount, registerPage }, testInfo) => {
      await registerPage.register(existingAccount.email, strongPassword());
      await expect(registerPage.errorNotice).toBeVisible();
      const shown = (await registerPage.errorNotice.innerText()).trim();

      await attachScreenshot(testInfo, registerPage.errorNotice, 'bug02a-mensagem-em-ingles');
      await attachText(testInfo, 'bug02a-mensagem', [`Mensagem exibida: ${shown}`]);

      // Redação da tradução atual do WooCommerce, a mesma que a loja já exibe no checkout.
      expect.soft(shown, 'BUG-02a: a mensagem deveria estar em português').toContain('já está registrada');
    },
  );

  test('rejeita e-mail em formato inválido aceito pelo navegador (a@b)', async ({ registerPage }) => {
    await registerPage.register('a@b', strongPassword());

    await expect(registerPage.errorNotice).toContainText(messages.register.invalidEmail);
  });
});
