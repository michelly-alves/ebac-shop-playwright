import { test, expect } from '../../src/fixtures/test';
import { uniqueEmail } from '../../src/data/customers';
import { messages } from '../../src/data/messages';

// O trace grava a senha enviada à página, que no primeiro teste vem do secret LOJA_PASSWORD, e seria publicado no relatório.
test.use({ trace: 'off' });

test.describe('Login - Minha conta', () => {
  test.beforeEach(async ({ loginPage }) => {
    await loginPage.goto();
  });

  test(
    'realiza login com credenciais válidas',
    { tag: '@smoke' },
    async ({ existingAccount, loginPage, myAccountPage }) => {
      await loginPage.login(existingAccount.email, existingAccount.password);

      await myAccountPage.expectLoggedIn(existingAccount.email.split('@')[0]);
      await expect(loginPage.form).toBeHidden();
    },
  );

  test('exibe erro para senha incorreta de usuário existente', async ({ existingAccount, loginPage }) => {
    await loginPage.login(existingAccount.email, 'senha-errada-123');

    await loginPage.expectError(messages.login.wrongPassword(existingAccount.email));
  });

  test('exibe erro para e-mail não cadastrado', async ({ loginPage }) => {
    await loginPage.login(uniqueEmail(), 'qualquer123');

    await loginPage.expectError(messages.login.unknownEmail);
  });
});
