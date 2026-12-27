import { type Locator, expect, test } from '@playwright/test';

// O relatório é público: fill() exibiria a senha no título do passo, e o campo é limpo antes que a falha anexe o retrato da página.
export async function submitPassword(field: Locator, submit: Locator, password: string) {
  await test.step(
    'Preencher a senha e enviar',
    async () => {
      await expect(field).toBeEditable();
      await field.evaluate((input: HTMLInputElement, value: string) => {
        input.value = value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }, password);
      await submit.click().catch(async (error: unknown) => {
        await field.clear().catch(() => undefined);
        throw error;
      });
    },
    { box: true },
  );
}
