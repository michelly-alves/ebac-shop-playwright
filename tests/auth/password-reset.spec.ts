import { test, expect } from '../../src/fixtures/test';
import { strongPassword, uniqueEmail } from '../../src/data/customers';
import { messages } from '../../src/data/messages';
import { attachScreenshot, attachText } from '../../src/utils/evidence';
import { TempInbox } from '../../src/utils/mailbox';

// O e-mail costuma chegar em segundos; 1 minuto oferece margem sem prolongar o teste.
const MAIL_TIMEOUT_MS = 60_000;

test.describe('Senha perdida', () => {
  test('pedido de redefinição com o e-mail da conta confirma o envio', async ({
    page,
    existingAccount,
    lostPasswordPage,
  }) => {
    await lostPasswordPage.goto();

    await lostPasswordPage.requestReset(existingAccount.email);

    await expect(page).toHaveURL(/[?&]reset-link-sent=true/);
    await expect(lostPasswordPage.sentMessage).toBeVisible();
  });

  test('recusa o pedido de redefinição para e-mail sem conta', async ({ lostPasswordPage }) => {
    await lostPasswordPage.goto();

    await lostPasswordPage.requestReset(uniqueEmail());

    await expect(lostPasswordPage.errorNotice).toContainText(messages.passwordReset.invalidLogin);
    await expect(lostPasswordPage.sentMessage).toBeHidden();
  });

  test(
    'BUG-11: o e-mail de redefinição de senha deveria chegar, com o link para criar a senha nova',
    { tag: '@bug' },
    async ({ page, registerPage, myAccountPage, lostPasswordPage }, testInfo) => {
      test.setTimeout(180_000);
      const inbox = TempInbox.create();

      await test.step(`pré-condição: cadastrar ${inbox.address}, uma caixa que recebe e-mail`, async () => {
        await registerPage.goto();
        await registerPage.register(inbox.address, strongPassword());
        await myAccountPage.expectLoggedIn();
        await myAccountPage.logoutLink.click();
      });

      await lostPasswordPage.goto();
      await lostPasswordPage.requestReset(inbox.address);
      await expect(lostPasswordPage.sentMessage).toBeVisible();
      const requestedAt = new Date();
      await attachScreenshot(testInfo, page, 'bug11-loja-confirma-envio');

      await expect.soft
        .poll(() => inbox.findLink(/[?&]key=/), {
          message: `BUG-11: o e-mail com o link de redefinição deveria chegar em até ${MAIL_TIMEOUT_MS / 1000}s`,
          timeout: MAIL_TIMEOUT_MS,
          intervals: [5_000],
        })
        .toBeTruthy();

      const received = await inbox.messages();
      await attachText(testInfo, 'bug11-medicao', [
        `Caixa: ${inbox.address} (Maildrop)`,
        `Pedido de redefinição: ${requestedAt.toISOString()}; a loja respondeu "${messages.passwordReset.sent}"`,
        `Espera pelo e-mail: ${MAIL_TIMEOUT_MS / 1000}s`,
        `Mensagens na caixa: ${received.length}`,
        ...received.map((m) => `  - de ${m.from}: ${m.subject}`),
      ]);
    },
  );
});
