import { defineConfig, devices } from '@playwright/test';
import 'dotenv/config';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // Repete toda falha, exceto a que se resume às asserções "BUG-xx" (o bug se reproduziu); a falha do servidor ("Ambiente: …") tem uma repetição a mais.
  retries: [
    { count: 1, condition: /^(?!(?:Error: )?BUG-\d+[a-z]?:)/ },
    { count: 2, condition: /^(?:Error: )?Ambiente:/ },
  ],
  // Com 3 workers, as respostas 502 do servidor tornaram-se frequentes.
  workers: 2,
  // Servidor lento: na exploração, o mesmo login levou entre 0,4 s e mais de 30 s.
  timeout: 120_000,
  expect: { timeout: 20_000 },
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['json', { outputFile: 'test-results/results.json' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
  ],
  use: {
    baseURL: process.env.BASE_URL ?? 'https://lojaebac.ebaconline.art.br',
    locale: 'pt-BR',
    actionTimeout: 20_000,
    navigationTimeout: 60_000,
    trace: 'retain-on-failure',
    screenshot: 'on',
    video: process.env.VIDEO === 'on' ? 'on' : 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'], grep: /@smoke/ },
    { name: 'webkit', use: devices['Desktop Safari'], grep: /@smoke/ },
  ],
});
