import { test as base, type BrowserContext, type Page, type Request } from '@playwright/test';
import { type ResponseRecord, type ResponseRecorder } from '../api/ApiClient';
import { StoreApi } from '../api/StoreApi';
import { WishlistApi } from '../api/WishlistApi';
import { HomePage } from '../pages/HomePage';
import { ProductPage } from '../pages/ProductPage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { OrderReceivedPage } from '../pages/OrderReceivedPage';
import { LoginPage } from '../pages/LoginPage';
import { LostPasswordPage } from '../pages/LostPasswordPage';
import { RegisterPage } from '../pages/RegisterPage';
import { MyAccountPage } from '../pages/MyAccountPage';
import { AccountDetailsPage } from '../pages/AccountDetailsPage';
import { AddressesPage } from '../pages/AddressesPage';
import { WishlistPage } from '../pages/WishlistPage';
import { ProductListPage } from '../pages/ProductListPage';
import { Header } from '../components/Header';
import { strongPassword, uniqueEmail } from '../data/customers';
import { reserveProduct, showcaseProduct, type ShowcaseProduct } from '../data/products';
import { SIMULATED_RESPONSE_HEADER } from '../utils/network';

type Pages = {
  homePage: HomePage;
  productPage: ProductPage;
  cartPage: CartPage;
  checkoutPage: CheckoutPage;
  orderReceivedPage: OrderReceivedPage;
  loginPage: LoginPage;
  lostPasswordPage: LostPasswordPage;
  registerPage: RegisterPage;
  myAccountPage: MyAccountPage;
  accountDetailsPage: AccountDetailsPage;
  addressesPage: AddressesPage;
  wishlistPage: WishlistPage;
  productListPage: ProductListPage;
  header: Header;
};

type Account = { email: string; password: string };

type Fixtures = Pages & {
  // Uma conta por teste, pois o WooCommerce persiste o carrinho por usuário.
  newCustomer: Account;
  // Somente para testes que não alteram a conta: com LOJA_USER e LOJA_PASSWORD, é compartilhada entre testes e execuções, e o arquivo de teste que digita a senha desliga o trace.
  existingAccount: Account;
  guestPage: Page;
  // Usam os cookies da página: o que adicionam aparece na sessão do navegador, logada ou não.
  storeApi: StoreApi;
  guestStoreApi: StoreApi;
  wishlistApi: WishlistApi;
  // Requisições de APIRequestContext não emitem eventos do contexto; as APIs as registram por recorder.
  networkMonitor: {
    watch: (session: BrowserContext, label: string) => void;
    recorder: (label?: string) => ResponseRecorder;
  };
};

type WorkerFixtures = {
  showcase: ShowcaseProduct;
};

// Uma execução completa compra cerca de 20 unidades do produto da vitrine.
const SHOWCASE_MIN_STOCK = 30;

const GATEWAY_STATUSES = new Set([502, 503, 504]);

async function registerAccount(page: Page): Promise<Account> {
  const account = { email: uniqueEmail(), password: strongPassword() };
  await base.step(`pré-condição: cadastrar ${account.email}`, async () => {
    const registerPage = new RegisterPage(page);
    await registerPage.goto();
    await registerPage.register(account.email, account.password);
    await new MyAccountPage(page).expectLoggedIn();
  });
  return account;
}

export const test = base.extend<Fixtures, WorkerFixtures>({
  showcase: [
    async ({ playwright }, use, workerInfo) => {
      const request = await playwright.request.newContext({ baseURL: workerInfo.project.use.baseURL });
      // Se a consulta falhar, por exemplo com 502, mantém o principal: o teste acusará a falta de estoque, se houver.
      const stock = await new StoreApi(request)
        .purchasableUnits(showcaseProduct.slug)
        .catch(() => Number.POSITIVE_INFINITY);
      await request.dispose();
      await use(stock >= SHOWCASE_MIN_STOCK ? showcaseProduct : reserveProduct);
    },
    { scope: 'worker' },
  ],

  homePage: async ({ page }, use) => use(new HomePage(page)),
  productPage: async ({ page }, use) => use(new ProductPage(page)),
  cartPage: async ({ page }, use) => use(new CartPage(page)),
  checkoutPage: async ({ page }, use) => use(new CheckoutPage(page)),
  orderReceivedPage: async ({ page }, use) => use(new OrderReceivedPage(page)),
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  lostPasswordPage: async ({ page }, use) => use(new LostPasswordPage(page)),
  registerPage: async ({ page }, use) => use(new RegisterPage(page)),
  myAccountPage: async ({ page }, use) => use(new MyAccountPage(page)),
  accountDetailsPage: async ({ page }, use) => use(new AccountDetailsPage(page)),
  addressesPage: async ({ page }, use) => use(new AddressesPage(page)),
  wishlistPage: async ({ page }, use) => use(new WishlistPage(page)),
  productListPage: async ({ page }, use) => use(new ProductListPage(page)),
  header: async ({ page }, use) => use(new Header(page)),

  newCustomer: async ({ page }, use) => use(await registerAccount(page)),

  existingAccount: async ({ browser, networkMonitor }, use) => {
    const { LOJA_USER: email, LOJA_PASSWORD: password } = process.env;
    if (email && password) {
      await use({ email, password });
      return;
    }
    // Cadastrada em outro contexto, para que a página do teste continue deslogada.
    const context = await browser.newContext();
    networkMonitor.watch(context, 'pré-condição');
    const account = await registerAccount(await context.newPage());
    await context.close();
    await use(account);
  },

  guestPage: async ({ browser, networkMonitor }, use) => {
    const guest = await browser.newContext();
    networkMonitor.watch(guest, 'visitante');
    await use(await guest.newPage());
    await guest.close();
  },

  storeApi: async ({ page, networkMonitor }, use) => use(new StoreApi(page.request, networkMonitor.recorder())),
  guestStoreApi: async ({ guestPage, networkMonitor }, use) =>
    use(new StoreApi(guestPage.request, networkMonitor.recorder('visitante'))),
  wishlistApi: async ({ page, storeApi, networkMonitor }, use) =>
    use(new WishlistApi(page.request, storeApi, networkMonitor.recorder())),

  networkMonitor: [
    async ({ context }, use, testInfo) => {
      const SLOW_MS = 10_000;
      const relevantTypes = new Set(['document', 'xhr', 'fetch']);
      const serverErrors: { status: number; line: string }[] = [];
      const slowResponses: string[] = [];
      const startedAt = new WeakMap<Request, number>();

      const collect = (label: string | undefined, { status, method, url, ms }: ResponseRecord) => {
        const line = `${label ? `[${label}] ` : ''}${status} ${method} ${url} (${(ms / 1000).toFixed(1)}s)`;
        if (status >= 500) serverErrors.push({ status, line });
        else if (ms >= SLOW_MS) slowResponses.push(line);
      };
      const watch = (session: BrowserContext, label?: string) => {
        session.on('request', (req) => startedAt.set(req, Date.now()));
        session.on('response', (res) => {
          const req = res.request();
          if (!relevantTypes.has(req.resourceType()) || res.headers()[SIMULATED_RESPONSE_HEADER]) return;
          const ms = Date.now() - (startedAt.get(req) ?? Date.now());
          collect(label, { status: res.status(), method: req.method(), url: res.url(), ms });
        });
      };
      watch(context);

      await use({ watch, recorder: (label) => (record) => collect(label, record) });

      const summary = (errors: typeof serverErrors) =>
        `${errors.length} resposta(s) ${[...new Set(errors.map((e) => e.status))].join('/')}`;
      const gateway = serverErrors.filter((e) => GATEWAY_STATUSES.has(e.status));
      const application = serverErrors.filter((e) => !GATEWAY_STATUSES.has(e.status));
      const environment = [
        ...(gateway.length ? [summary(gateway)] : []),
        ...(slowResponses.length ? [`${slowResponses.length} resposta(s) acima de ${SLOW_MS / 1000}s`] : []),
      ];
      environment.forEach((description) => testInfo.annotations.push({ type: 'ambiente', description }));
      if (application.length) testInfo.annotations.push({ type: 'possível bug', description: summary(application) });
      if (serverErrors.length) {
        const body = serverErrors.map((e) => e.line).join('\n');
        await testInfo.attach('respostas-5xx.txt', { body, contentType: 'text/plain' });
      }
      if (slowResponses.length) {
        await testInfo.attach('respostas-lentas.txt', { body: slowResponses.join('\n'), contentType: 'text/plain' });
      }
      // Sem este erro, as regras de retries do playwright.config.ts não dariam a repetição extra da falha de ambiente nem repetiriam o teste de bug atingido por ela.
      if (environment.length && testInfo.status !== testInfo.expectedStatus) {
        throw new Error(`Ambiente: ${environment.join('; ')}`);
      }
    },
    { auto: true },
  ],
});

export { expect } from './matchers';
