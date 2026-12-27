# EBAC Shop: automação E2E da jornada de compra

[![CI](https://github.com/michelly-alves/ebac-shop-playwright/actions/workflows/ci.yml/badge.svg?branch=main&event=push)](https://github.com/michelly-alves/ebac-shop-playwright/actions/workflows/ci.yml)

O badge reflete o smoke executado a cada push (compra, login e cadastro). Os 15 testes de bug, reprovados por escolha, rodam na suíte completa, cujo resultado está no [relatório](https://michelly-alves.github.io/ebac-shop-playwright/).

Automação e análise de qualidade do fluxo de compra da [EBAC Shop](https://lojaebac.ebaconline.art.br/): vitrine → produto → carrinho → checkout → pedido → "Meus pedidos".

**Resumo**

- **Fluxo obrigatório automatizado até a criação do pedido, no Chromium, no Firefox e no WebKit.** Como o ambiente aceita pagamento offline, a compra é efetivamente concluída.
- **64 cenários em 13 specs:** a jornada de compra em profundidade (carrinho, checkout, pagamentos, integridade e "Meus pedidos") e o caminho feliz das demais funcionalidades (lista de desejos, busca, menu, "Minha conta", login, cadastro e recuperação de senha).
- **13 bugs**, cobertos por 15 testes (o BUG-02 e o BUG-13 têm dois cada), que permanecem reprovados enquanto o defeito existir e anexam a evidência.
- **Parecer:** a compra funciona de ponta a ponta, com o valor correto e o estoque respeitado, mas a loja só está apta a vender com pagamento na entrega: na transferência bancária, selecionada por padrão, e no cheque, o cliente conclui o pedido sem receber os dados para pagar (BUG-13a), o que se corrige apenas na configuração. O principal risco está no servidor, não na interface.
- **Investigação:** o mecanismo da hipótese principal foi reproduzido, com pagamento offline: um pedido de visitante feito com o e-mail de uma conta existente não aparece em "Meus pedidos". A confirmação de que essa é a causa nos pedidos pagos depende da análise de casos reais, proposta como primeira ação. A hipótese do 502 no checkout também foi testada: o pedido aparece e não é duplicado.
- **Relatório da última execução completa** no [GitHub Pages](https://michelly-alves.github.io/ebac-shop-playwright/), com screenshot, vídeo e *trace* de cada bug.

## Índice

- [Stack](#stack)
- [Como executar](#como-executar)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Cenários automatizados](#cenários-automatizados)
- [Decisões técnicas](#decisões-técnicas)
- [Análise de qualidade](#análise-de-qualidade): [cenários críticos](#cenários-mais-críticos) · [riscos](#riscos-para-o-produto) · [o que testei](#o-que-decidi-testar) · [o que não testei](#o-que-decidi-não-testar-e-por-quê)
- [Desafio de investigação](#desafio-de-investigação)
- [Bugs encontrados](#bugs-encontrados) (relatos detalhados em [docs/BUGS.md](docs/BUGS.md))
- [Qualidade de código e CI](#qualidade-de-código-e-ci)
- [Evidências](#evidências)

## Stack

| | Escolha | Justificativa |
|---|---|---|
| Framework | Playwright Test 1.66 | Espera automática (*auto-waiting*), asserções *web-first*, *trace*, vídeo e relatório HTML nativos |
| Linguagem | TypeScript (strict) | Um nome incorreto de Page Object, método ou campo é detectado na checagem de tipos, e não durante a execução |
| Navegadores | Chromium na suíte completa; Firefox e WebKit no caminho crítico | Mais de 90% do uso em desktop no Brasil corresponde a navegadores baseados no Chromium: Chrome, Edge e Opera ([StatCounter](https://gs.statcounter.com/browser-market-share/desktop/brazil), nov/2026). O WebKit é o motor do Safari e de todos os navegadores do iPhone. Os três navegadores são fornecidos pelo Playwright em versão fixa, idênticos na máquina local e no CI |
| Padrões | Page Object, fixtures e *flows* | Locators centralizados e specs legíveis como cenários de negócio |
| Qualidade de código | ESLint, Prettier e `tsc` | Verificados no CI |

## Como executar

**Pré-requisito:** Node.js 20 ou superior.

```bash
npm install
npx playwright install chromium firefox webkit   # navegadores e gravador de vídeo (no Linux, com --with-deps)
npm test
```

Nenhuma configuração é necessária. Opcionalmente, no arquivo `.env` (modelo em `.env.example`):

- `BASE_URL` aponta a suíte para outro ambiente;
- `LOJA_USER` e `LOJA_PASSWORD` definem uma conta existente para os 6 testes que apenas leem a conta. Sem elas, esses testes cadastram uma conta própria;
- `CUPOM` informa um cupom válido para o teste de desconto no carrinho, ignorado sem ela, pois o ambiente não oferece cupom nem painel para criá-lo.

| Comando | Descrição |
|---|---|
| `npm test` | Suíte completa no Chromium e caminho crítico no Firefox e no WebKit (2 workers; 1 repetição, 2 quando a falha é do servidor, e nenhuma quando o teste de bug reproduz o defeito) |
| `npm run test:smoke` | Caminho crítico (`@smoke`): compra, login e cadastro, nos três navegadores |
| `npm run test:bugs` | Apenas os testes de bug (tag `@bug`) |
| `npx playwright test --grep-invert @bug` | Suíte sem os testes de bug |
| `npm run test:headed` / `test:ui` | Execução com o navegador visível / em modo interativo |
| `npm run report` | Relatório HTML da última execução |
| `npm run lint` / `format` / `typecheck` | Qualidade de código |

O vídeo e o *trace* são mantidos apenas nos testes que falham. Os testes de login são executados sem *trace*, e os formulários de login recebem a senha sem exibi-la nos passos, para que a senha de `LOJA_PASSWORD` não chegue ao relatório público. Com `VIDEO=on npm test`, o vídeo é mantido em todos (no PowerShell: `$env:VIDEO='on'; npm test`).

## Estrutura do projeto

```
├── .github/workflows/ci.yml    # lint, formatação, typecheck e smoke; suíte completa sob demanda
├── playwright.config.ts        # navegadores, timeouts, repetições, workers, reporters, vídeo e trace
├── docs/BUGS.md                # relatos detalhados dos bugs, observações e como ler o relatório
├── src/
│   ├── pages/                  # Page Objects (um por tela)
│   ├── components/Header.ts    # menu, busca, mini carrinho e lista de desejos (comum a todas as páginas)
│   ├── api/                    # Store API do WooCommerce e API da lista de desejos, usadas nas pré-condições
│   ├── flows/purchase.ts       # etapas reutilizadas como pré-condição
│   ├── fixtures/               # Page Objects, clientes de API, contas de teste, produto da vitrine, monitor de rede; matcher toHaveCents
│   ├── data/                   # mensagens da aplicação, produtos, geração de clientes
│   └── utils/                  # centavos, envio de senha, espera de layout, evidências, caixa de e-mail temporária, links, 502 simulado
└── tests/                      # cada bug fica no spec da área afetada, com a tag @bug
    ├── auth/                   # login, cadastro e recuperação de senha
    ├── account/                # Minha conta: dados, senha e endereços
    ├── navigation/             # menu e busca
    └── purchase/               # produto, carrinho, checkout, pagamentos, jornada, integridade, meus pedidos, lista de desejos
```

## Cenários automatizados

### Fluxo obrigatório: [purchase-flow.spec.ts](tests/purchase/purchase-flow.spec.ts) `@smoke`

Um único teste, com os 7 passos do enunciado implementados como `test.step`. O relatório indica o passo em que ocorreu a falha.

| Passo | Asserções |
|---|---|
| 1. Acessar a página inicial | Vitrine com o produto escolhido |
| 2. Escolher um produto | URL e título do produto |
| 3. Adicionar ao carrinho | Variação **com estoque**, escolhida durante a execução; mensagem de sucesso; mini carrinho com o preço e 1 item |
| 4. Acessar o carrinho | Variação correta, quantidade 1, preço unitário e total |
| 5. Alterar a quantidade (1 → 2) | Subtotal da linha **e** total = preço × 2 |
| 6. Seguir para o checkout | Revisão com "× 2" e total correto |
| 7. Finalizar (transferência bancária) | "Pedido recebido" com número, forma de pagamento, total, item × 2, endereço e CEP; carrinho esvaziado em seguida. O "Pedido recebido" não traz os dados bancários, o que o BUG-13a verifica e mantém reprovado |

### Demais cenários

| Spec | Cobertura |
|---|---|
| `purchase/product` | Bloqueio sem variação escolhida e com variação esgotada; descrição, estoque e SKU da variação; 2 unidades pelo "+"; quantidade limitada ao estoque |
| `purchase/cart` | Recálculo pelos botões "+" e "−"; dois produtos (subtotal, total, mini carrinho e remoção de um deles); "Desfazer"; quantidade acima do estoque e negativa; cupom inexistente e vazio; carrinho vazio |
| `purchase/checkout` | Campos obrigatórios (8 mensagens, na ordem); CEP, telefone e e-mails inválidos; "Criar uma conta?" com e-mail já cadastrado; bloqueio acima do estoque; termos e política de privacidade |
| `purchase/payments` | Pedido finalizado com cada uma das três formas de pagamento; forma de pagamento selecionada por padrão e instrução de cada forma |
| `purchase/integrity` | Baixa no estoque; duplo clique em "Finalizar compra" sem duplicação; resposta 502 após a criação do pedido: aviso com link para "Meus pedidos" e nova tentativa sem duplicação |
| `purchase/my-orders` | Pedido de dois produtos do cliente autenticado em "Meus pedidos", inacessível a visitantes e a outra conta; login e criação de conta no checkout, com o pedido vinculado à conta; pedido de visitante com o e-mail de uma conta não exibido nela |
| `purchase/wishlist` | Inclusão, remoção e compra a partir da lista, com o preço da lista cobrado no pedido |
| `navigation/navigation` | Menu "Comprar" e busca até a página do produto |
| `account/my-account` | Alteração de senha; endereço de faturamento salvo e usado no preenchimento do checkout |
| `auth/*` | Login válido e inválido; cadastro novo, duplicado e com e-mail inválido; recuperação de senha |

## Decisões técnicas

- **Esperas específicas da loja.** Cinco comportamentos assíncronos do tema e do WooCommerce provocavam falhas nos testes e receberam tratamento específico:

| Comportamento | Tratamento |
|---|---|
| "Comprar" permanece desabilitado por alguns instantes após a escolha da variação | Aguardar a remoção da classe `disabled` antes do clique |
| A atualização do carrinho é feita por AJAX e substitui o HTML do formulário | Marcar o formulário atual e aguardar o POST **e** um novo formulário; caso contrário, o teste lê o total anterior |
| O medidor de senha desloca o botão "Register" (BUG-01) | Retirar o foco do campo e aguardar a estabilização da posição do botão |
| Tamanho e cor só respondem após a inicialização do plugin de variações (observado no CI) | Aguardar a classe `wvs-loaded` e conferir o `variation_id` resolvido |
| A mensagem de erro do cupom só recebe `role="alert"` na atualização seguinte do carrinho, que às vezes retorna 502 | Localizar a mensagem pelo id, presente desde a primeira resposta |

- **Locators por atributo onde o texto não é estável.** Parte dos rótulos da loja está em inglês, e outros mudarão quando a tradução do WooCommerce, instalada em versão de 2021, for atualizada ("Comprar" passará a "Adicionar ao carrinho", e "Finalizar compra", a "Finalizar pedido"); nesses elementos, os locators usam atributo, classe ou id, que continuam válidos depois da tradução.
- **Isolamento.** Os testes que alteram a conta ou dependem do estado dela (senha, endereço e pedidos) cadastram uma conta nova (fixture `newCustomer`): o WooCommerce guarda o carrinho por usuário, e, com uma conta compartilhada, um teste interferiria no outro. Os 6 testes que apenas leem a conta (login, e-mail já cadastrado, no cadastro e no checkout, e pedido de redefinição) usam a conta definida em `LOJA_USER` e `LOJA_PASSWORD` (`existingAccount`) e, assim, não dependem do cadastro; sem essas variáveis, a conta é criada no próprio teste. Reaproveitar uma sessão (`storageState`) não traria ganho relevante: até 14 testes cadastram uma conta, a cerca de 3,5 s cada (menos de 1 min no total).
- **Dados independentes do estado da loja.** Nenhuma variação nem preço é fixado no código: o teste escolhe uma variação com estoque no momento da execução, com margem de 5 unidades para as compras simultâneas do outro worker, e calcula os valores esperados a partir do preço publicado pela loja. Os testes que conferem números de estoque usam a última variação, que os demais não compram. Se o produto da vitrine tiver menos de 30 unidades disponíveis, descontada a margem, a suíte usa um produto reserva (fixture `showcase`). Os e-mails são únicos, no domínio reservado `example.com`; a exceção é o BUG-11, que exige uma caixa capaz de receber mensagens (Maildrop): se o serviço falhar, o teste acusa "Maildrop indisponível", e não o bug.
- **Distinção entre instabilidade e falha real.** A fixture `networkMonitor` anexa a cada teste as respostas 5xx e as respostas lentas, do navegador e das APIs. As respostas 502, 503 e 504, em que o nginx não obteve resposta da aplicação, e as respostas lentas recebem a anotação `ambiente`; um 500 é erro da própria aplicação e recebe a anotação `possível bug`. O teste atingido por um 502 é repetido e, se passar, fica marcado como *flaky*, com a causa anexada. Na pré-condição, a adição ao carrinho é repetida após um 5xx somente se o item não tiver chegado ao carrinho, pois ela não é idempotente.
- **Falha do servidor simulada.** O 502 real é intermitente e não ocorre quando se quer; por isso, um teste o simula no envio do checkout: o servidor cria o pedido, e o navegador recebe um 502 no lugar da resposta (`page.route` com `route.fetch`). É o pior caso para a investigação: o pedido existe, e o cliente vê um erro. A resposta simulada é marcada, e o `networkMonitor` não a atribui ao servidor.
- **Bugs como código, reprovados até a correção.** Cada bug tem um teste `@bug` que verifica o comportamento **esperado**, no spec da área afetada. A asserção é um `expect.soft` com o ID do bug na mensagem ("BUG-07: …"). Após a correção, basta remover a tag.
- **Alternativa: suíte verde com os bugs sinalizados.** Os testes ficam vermelhos por escolha, para que os defeitos apareçam na entrega. Em uma pipeline que bloqueia o deploy, é possível adotar um helper `knownBug`: enquanto o bug existir, o teste passa e o relatório exibe uma anotação com o ID; quando o bug for corrigido, o teste falha e avisa que a marcação deve ser removida. O helper se aplica somente à asserção do bug, de modo que qualquer outra falha continua reprovando o teste. O `test.fail()` nativo não garante isso, pois aceita qualquer falha, inclusive um 502 do servidor.
- **Pré-condições pela API.** O item no carrinho é adicionado pela Store API do WooCommerce, e os produtos da lista de desejos, pela API REST do plugin, com os cookies da página, de modo que o navegador já encontra o carrinho e a lista prontos. Assim, uma mudança na página do produto afeta apenas os testes que a exercitam, e cada adição leva cerca de 1,7 s, contra 4 a 7 s pela interface. A interface permanece onde a adição é a ação verificada (fluxo obrigatório, página do produto, mesma variação adicionada duas vezes e compra a partir da lista) e no cadastro, que a loja não expõe por API (a criação de cliente e de usuário pela API REST retorna 401).
- **Configuração.** 2 workers, pois cada worker é um cliente simultâneo da loja, e as respostas 502 aumentam com a concorrência. Repetições conforme a causa da falha, local e no CI, pois uma execução completa recebe de 5 a 18 respostas 5xx: a falha comum é repetida 1 vez; a falha do servidor (502, 503, 504 ou resposta lenta), até 2 vezes, já que em 27/12 cinco testes receberam 502 em duas tentativas seguidas; e o teste de bug não é repetido quando a falha se resume à asserção do bug e a tentativa não recebeu 502, 503, 504 nem resposta lenta: o bug se reproduziu, e a repetição apenas dobraria o tempo e os pedidos criados. Timeouts amplos, pois o tempo de resposta varia muito: o mesmo login levou de 0,4 s a mais de 30 s.

## Análise de qualidade

### Cenários mais críticos

Ordenados pelo custo de uma falha para o negócio.

| # | Cenário | Por que é crítico | Coberto em |
|---|---|---|---|
| 1 | Compra ponta a ponta | Representa a receita da loja. Na transferência bancária e no cheque, o pedido é concluído sem os dados para pagamento (BUG-13a) | `purchase-flow`, `payments` |
| 2 | Integridade de valores e da transação | Preço × quantidade deve se manter consistente do carrinho ao pedido, sem cobrança nem baixa de estoque duplicadas | `purchase-flow`, `cart`, `integrity` |
| 3 | Exibição do pedido ao cliente, e somente a ele | Sintoma do desafio de investigação; um pedido "desaparecido" gera chamados de suporte e pagamentos duplicados, e um pedido exibido a terceiros expõe dados pessoais | `my-orders` |
| 4 | Proteção de estoque | O carrinho aceita quantidade acima do estoque (BUG-04); o checkout impede a finalização | `checkout`, `cart`, `product`, `integrity` |
| 5 | Validações do checkout | Um pedido com dados inválidos não pode ser faturado nem entregue | `checkout` |
| 6 | Login, cadastro e recuperação de senha | Dão acesso a "Meus pedidos" (BUG-01, BUG-11) | `login`, `register`, `password-reset` |
| 7 | Outras entradas da compra e dados da conta | Lista de desejos, busca e endereço salvo (BUG-08 a BUG-10) | `wishlist`, `navigation`, `my-account` |

### Riscos para o produto

Identificados no mapeamento da jornada, em ordem de impacto.

| Risco | Impacto | Evidência e cobertura |
|---|---|---|
| Transferência bancária, selecionada por padrão, e cheque sem os dados da loja para o pagamento | O pedido é concluído, mas o cliente não tem como pagar, e a venda não se completa | BUG-13a (`payments`) |
| Respostas 502 intermitentes do servidor, inclusive no envio do checkout | O pedido é criado, mas o cliente vê um erro em inglês e pode acreditar que não comprou | [Observações](docs/BUGS.md#observações-não-classificadas-como-bug); 502 simulado em `integrity`; `networkMonitor` em todos os testes |
| Pedido de visitante não vinculado à conta com o mesmo e-mail | O pedido não aparece em "Meus pedidos", sintoma do desafio de investigação | `my-orders`; [investigação](#desafio-de-investigação) |
| E-mails não entregues: redefinição de senha, pedido e confirmação de e-mail | Quem esquece a senha perde o acesso à conta, e o pedido de visitante nunca é vinculado a ela | BUG-11 (`password-reset`) |
| Carrinho aceita quantidade acima do estoque | Apenas o bloqueio do checkout impede a venda sem estoque | BUG-04 (`cart`); bloqueio verificado em `checkout` |
| Política de privacidade inexistente | A loja declara tratar os dados pessoais conforme uma política que não existe (LGPD) | BUG-12 (`checkout`) |
| Total exibido diferente do cobrado (mini carrinho e primeiro clique em "+") | O cliente vê dois valores para a mesma compra | BUG-07 e BUG-05 (`cart`); valor cobrado verificado em `purchase-flow` e `integrity` |

### O que decidi testar

A jornada do enunciado em profundidade, com os valores verificados em todas as etapas, e os comportamentos que a protegem: estoque, integridade, validações, formas de pagamento, "Meus pedidos" e autenticação. Os testes negativos concentram-se nos pontos em que o erro gera prejuízo financeiro ou demanda de suporte. Nas demais funcionalidades, o caminho feliz, com maior profundidade nos pontos em que elas se conectam à compra.

### O que decidi **não** testar, e por quê

O critério foi o risco para a compra: tiveram prioridade os comportamentos que podem impedir o pedido, alterar o valor cobrado ou ocultar o pedido do cliente.

| Fora do escopo | Justificativa |
|---|---|
| Gateway real, frete, impostos, país e estado | Não existem no ambiente: há apenas pagamento offline e nenhuma regra de frete ou de imposto; portanto, país e estado não alteram o valor |
| Cupom válido e painel administrativo | Sem acesso ao painel administrativo, não é possível criar um cupom nem inspecionar o pedido internamente. O teste do cupom válido, que confere total = subtotal − desconto, está pronto e é executado quando `CUPOM` informa um código; sem ela, aparece como ignorado no relatório |
| E-mails do pedido e de boas-vindas; redefinição de senha até a criação da nova senha | A loja não entrega e-mails (BUG-11). O teste do BUG-11 já consulta uma caixa real e verificará a chegada do link quando o envio funcionar; a criação da nova senha pelo link seria a etapa seguinte |
| Segurança ofensiva e carga | Exigem autorização e ambiente isolado: neste ambiente compartilhado, um teste de carga tornaria a loja indisponível para todos os usuários. Foram registrados os achados obtidos sem ataque: a enumeração de contas e a busca, que escapa o termo pesquisado (sem XSS refletido) |
| Avaliações de produto e alteração do e-mail da conta | Não alteram o pedido nem o valor. Com a jornada coberta, seriam os próximos itens |
| Nome da conta, endereço de entrega, "Limpar" na página do produto e duplo clique em "Comprar" | Não impedem o pedido nem alteram o valor cobrado: a loja não tem regra de frete, o bloqueio da compra sem variação escolhida já é verificado, e o formulário da conta continua exercitado na alteração de senha. No duplo clique em "Comprar", o pior caso é uma unidade a mais no carrinho, visível antes do pagamento; a duplicação que gera cobrança, no "Finalizar compra", permanece coberta |
| Comparação de produtos, *quick view*, filtros, barra flutuante e busca no modal | Caminhos alternativos até o mesmo produto e o mesmo carrinho, já cobertos pela vitrine, pelo menu e pela busca |
| Suíte completa no Firefox e no WebKit, e dispositivos móveis | Executei a suíte completa uma vez nos dois navegadores, em 26/12: os 13 bugs se reproduziram, e a loja se comportou como no Chromium. Executá-la sempre nos três triplicaria os pedidos e as contas criados a cada execução, além da carga sobre um servidor que já retorna 502. Em dispositivos móveis, o tema substitui o cabeçalho, o que exigiria uma versão mobile do `Header` |
| Regressão visual | Exigiria imagens de referência aprovadas, uma por sistema operacional (Windows e Linux renderizam fontes de forma diferente), e máscaras nas áreas que mudam a cada execução (variação escolhida pelo estoque, estoque exibido e número do pedido). Os problemas visuais encontrados (BUG-01 e BUG-06) já são medidos nos respectivos testes |
| Auditoria de acessibilidade | Uma varredura exploratória com o axe (regras automatizáveis da WCAG 2.1 A e AA) não encontrou violação crítica nos formulários da compra: escolha da variação, carrinho e checkout. As violações críticas estão no cabeçalho, nas abas e no login (ver [docs/BUGS.md](docs/BUGS.md#observações-não-classificadas-como-bug)), fora do critério de risco para a compra. Uma auditoria conclusiva exigiria, além disso, verificação manual com teclado e leitor de tela; seria o próximo passo |

## Desafio de investigação

> **Cenário:** "Às vezes, o cliente paga, mas o pedido não aparece na tela de 'Meus Pedidos'."
> Sem acesso ao código-fonte; com acesso ao ambiente de produção, a logs básicos e ao apoio dos times de Produto e Backend.

### Primeira ação

**Selecionar 2 ou 3 casos reais e reconstruir a linha do tempo de cada um**, a partir do identificador do pagamento, com as fontes disponíveis:

1. **Backend:** o status do pagamento no gateway e, no banco, se o pedido existe, com qual status e vinculado a qual cliente (`customer_id`).
2. **Logs básicos (nginx e aplicação):** se o checkout e a notificação do gateway (webhook) foram recebidos, e com qual status.

**Por quê:** "pagou e não aparece" pode indicar falha de criação, de vínculo ou de exibição, cada uma com responsáveis e correções diferentes. Os casos reais mostram em qual etapa o fluxo se interrompe e indicam qual hipótese verificar primeiro.

### Hipótese inicial

**O pedido é criado, mas não é vinculado à conta.** Reproduzi esse cenário em [my-orders.spec.ts](tests/purchase/my-orders.spec.ts): um cliente com conta realiza uma compra sem estar autenticado, usando o mesmo e-mail. O pedido é registrado como pedido de visitante, e "Meus pedidos" exibe "Nenhum pedido", com o aviso "Confirm your email address to check for past orders…". No mesmo spec, o pedido de quem entra ou cria a conta no próprio checkout aparece imediatamente. O ambiente só oferece pagamento offline: o teste comprova o mecanismo, e a confirmação de que essa é a causa nos pedidos pagos depende dos casos reais analisados na primeira ação.

**Evidência:** [ver no relatório](https://michelly-alves.github.io/ebac-shop-playwright/#?q=visitante%20mesmo)

![Pedido de visitante recebido, feito sem login e com o e-mail da conta](docs/evidencias/investigacao-pedido-do-visitante.png)

![Meus pedidos da conta com o mesmo e-mail: "Nenhum pedido foi feito ainda." e o aviso para confirmar o e-mail](docs/evidencias/investigacao-meus-pedidos-sem-o-pedido.png)

Desde a versão 11.0, o WooCommerce só vincula o pedido de visitante depois que o cliente confirma o e-mail ([documentação](https://woocommerce.com/document/the-my-account-page/customer-email-confirmation/)). Neste ambiente, esse e-mail não é entregue: em uma verificação manual, com uma caixa do Maildrop e o pedido de visitante #5109, a loja informou o envio ao acionar "Confirm your email address", mas nenhuma mensagem foi recebida, o mesmo problema do BUG-11. Como o aviso só é exibido quando esse e-mail está habilitado nas configurações, a falha está na entrega, e não na configuração. Nesta loja, portanto, o pedido de visitante nunca é incorporado à conta. Isso explica o "às vezes" (afeta apenas quem comprou sem estar autenticado) e o fato de o suporte localizar o pedido enquanto o cliente não o encontra.

Se os casos reais não envolverem pedidos de visitante, as hipóteses seguintes são:

- **Falha ou atraso no webhook do gateway:** o pedido permanece "Pendente", com o pagamento aprovado.
- **502 no checkout:** o cliente recebe um erro enquanto o backend conclui o processamento. Testei esse caso em [integrity.spec.ts](tests/purchase/integrity.spec.ts), com o 502 simulado depois da criação do pedido ([ver no relatório](https://michelly-alves.github.io/ebac-shop-playwright/#?q=resposta%20502)). A loja exibe uma mensagem em inglês que orienta o cliente a conferir o histórico de pedidos, e a nova tentativa é recusada com "Desculpe, sua sessão expirou.", pois o carrinho já foi esvaziado. O pedido aparece em "Meus pedidos" e não é duplicado. Essa hipótese explica, portanto, o cliente que viu um erro e acredita não ter comprado, mas não um pedido ausente da lista. Com um gateway de pagamento real, a pergunta para o time de Backend é se a cobrança também é protegida contra a repetição (**idempotência**).

### Como reduzir a incerteza rapidamente

| Pergunta | Como verificar | O que a resposta indica |
|---|---|---|
| O pedido existe no backend? | Busca pelo ID da transação, pelo e-mail e pelo horário | Se existe, a falha é de vínculo ou de exibição, e não de criação |
| Está vinculado ao cliente? | `customer_id` (0 = visitante) | Se é de visitante, compra sem autenticação e e-mail não confirmado |
| Qual é o status? | Painel administrativo ou Backend | "Pendente" com pagamento aprovado indica falha no webhook |
| Houve 5xx ou timeout no checkout ou no webhook? | Logs do nginx e da aplicação no horário da compra | No checkout, o cliente viu um erro, embora o pedido exista; no webhook, o pagamento pode não ter sido registrado no pedido |
| Qual é o recorte afetado? | Com Produto: autenticado × visitante, forma de pagamento, dispositivo e horário | Dimensão e prioridade do problema |

### Após identificar a causa

- **Resolução dos casos em aberto:** se a causa for o vínculo, o suporte não precisa aguardar a correção: o administrador marca "Email address confirmed" no perfil do cliente, e o WooCommerce vincula imediatamente os pedidos de visitante feitos com o mesmo e-mail.
- **Detecção em produção antes do cliente:** conciliar periodicamente os pagamentos aprovados no gateway com os pedidos pagos no backend, com um alerta sempre que houver divergência.

## Bugs encontrados

Cada bug tem um teste `@bug` que anexa a evidência (screenshot e medição) e verifica o comportamento esperado; `npm run test:bugs` executa todos. **Os relatos detalhados (passos, resultado atual/esperado e causa), as observações não classificadas como bug e o guia "como ler o relatório" estão em [docs/BUGS.md](docs/BUGS.md).**

| ID | Título | Severidade | Teste |
|---|---|---|---|
| [BUG-01](docs/BUGS.md#bug-01-primeiro-clique-em-register-é-ignorado) | Primeiro clique em "Register" é ignorado quando a senha é colada pelo menu de contexto | Baixa | `auth/register` |
| [BUG-02](docs/BUGS.md#bug-02-mensagens-de-erro-em-inglês) | Mensagens de erro em inglês (02a no cadastro, 02b no cupom) | Baixa | `auth/register`, `purchase/cart` |
| [BUG-03](docs/BUGS.md#bug-03-cep-vazio-com-mensagem-de-formato) | CEP vazio exibe "não é um CEP válido" em vez de "campo obrigatório" | Baixa | `purchase/checkout` |
| [BUG-04](docs/BUGS.md#bug-04-carrinho-aceita-quantidade-acima-do-estoque) | Carrinho salva quantidade acima do estoque, com mensagens contraditórias | Média | `purchase/cart` |
| [BUG-05](docs/BUGS.md#bug-05-atualização-automática-do-carrinho-é-inconsistente) | Primeiro clique em "+" ou "−" não atualiza o carrinho | Baixa | `purchase/cart` |
| [BUG-06](docs/BUGS.md#bug-06-campos-do-checkout-não-limitam-o-tamanho-do-texto) | Campos do checkout não limitam o tamanho do texto | Média | `purchase/checkout` |
| [BUG-07](docs/BUGS.md#bug-07-mini-carrinho-não-acompanha-o-carrinho) | Mini carrinho não acompanha as alterações feitas no carrinho | Baixa | `purchase/cart` |
| [BUG-08](docs/BUGS.md#bug-08-menu-com-itens-sem-destino-e-páginas-de-demonstração) | Menu com itens sem destino e páginas de demonstração do tema | Baixa | `navigation/navigation` |
| [BUG-09](docs/BUGS.md#bug-09-ver-opções-da-lista-de-desejos-deixa-de-abrir-o-produto-após-uma-remoção) | "Ver opções" da lista de desejos deixa de abrir o produto após uma remoção | Baixa | `purchase/wishlist` |
| [BUG-10](docs/BUGS.md#bug-10-produto-comprado-a-partir-da-lista-de-desejos-permanece-nela) | Produto comprado a partir da lista de desejos permanece nela | Baixa | `purchase/wishlist` |
| [BUG-11](docs/BUGS.md#bug-11-e-mail-de-redefinição-de-senha-não-é-entregue) | E-mail de redefinição de senha não é entregue, embora a loja confirme o envio | Alta | `auth/password-reset` |
| [BUG-12](docs/BUGS.md#bug-12-link-da-política-de-privacidade-leva-a-uma-página-inexistente) | Link da política de privacidade leva a uma página inexistente | Média | `purchase/checkout` |
| [BUG-13](docs/BUGS.md#bug-13-duas-formas-de-pagamento-sem-os-dados-da-loja-e-termos-em-lorem-ipsum) | Cheque e transferência bancária sem os dados da loja para o pagamento (13a), e termos em "Lorem ipsum" (13b) | Alta | `purchase/payments`, `purchase/checkout` |

### Parecer de qualidade

**A loja está apta a vender somente com pagamento na entrega, até a correção do BUG-13a.** A compra funciona de ponta a ponta, cobra o valor correto, e o checkout impede a venda sem estoque; nenhum bug impede o pedido ou altera o valor cobrado. Na transferência bancária, selecionada por padrão, e no cheque, porém, o cliente conclui o pedido sem receber os dados para pagar, e a venda não se completa. A correção é apenas de configuração.

**O principal risco está no servidor, não na interface.** As respostas 502 intermitentes atingem inclusive o envio do checkout, e, nesse caso, nenhuma mensagem informa ao cliente que a compra foi concluída (ver a investigação). Em paralelo à correção do BUG-13, levaria ao time de Backend a capacidade do servidor (ver [Observações](docs/BUGS.md#observações-não-classificadas-como-bug)).

**Ordem de correção proposta**, considerando frequência, impacto e custo:

| # | Bugs | Justificativa |
|---|---|---|
| 1 | BUG-13 | Duas das três formas de pagamento estão sem os dados para pagamento. A correção é apenas de configuração |
| 2 | BUG-11 | Sem e-mail, não há redefinição de senha nem vínculo do pedido de visitante à conta |
| 3 | BUG-12 | Risco de conformidade com a LGPD; basta publicar a política |
| 4 | BUG-07 e BUG-05 | O total exibido diverge a cada alteração de quantidade; as correções são pequenas |
| 5 | BUG-04 e BUG-06 | O sistema armazena dados que deveria recusar |
| 6 | BUG-01 | O cadastro parece não funcionar para quem cola a senha pelo menu de contexto; a correção é de CSS |
| 7 | BUG-02, 03, 08, 09 e 10 | Ajustes de texto, de menu e da lista de desejos, sem efeito sobre o valor ou o pedido |

**Decisão de produto, e não bug:** o pedido de visitante só é exibido em "Meus pedidos" depois que o cliente confirma o e-mail. Essa é uma regra do WooCommerce e produz o sintoma descrito na investigação.

## Qualidade de código e CI

- **ESLint** com `eslint-plugin-playwright` e duas regras com informação de tipos do `typescript-eslint` (`no-floating-promises` e `await-thenable`), com `--max-warnings 0`. Um `await` omitido em uma ação de Page Object faz o teste prosseguir antes do término da ação, e apenas a regra com informação de tipos (`no-floating-promises`) detecta esse caso.
- **Prettier** e **tsc** em modo strict.
- **GitHub Actions** ([ci.yml](.github/workflows/ci.yml)): em cada PR e a cada push na `main`, são executados lint, verificação de formatação, typecheck e o smoke (compra, login e cadastro) nos três navegadores; o merge de um PR não repete o smoke, já executado no próprio PR. A suíte completa é executada sob demanda, porque cria cerca de 16 pedidos e 14 contas reais (22 sem a conta existente configurada), e o relatório da execução na `main` é publicado no GitHub Pages. Apenas uma execução E2E por vez acessa a loja, e as demais aguardam em fila (`concurrency` com `queue: max`). A conta existente dos testes de leitura vem dos *secrets* `LOJA_USER` e `LOJA_PASSWORD`.
- **Execução em Linux no CI:** expõe diferenças que a máquina local (Windows) não mostra, como o texto da validação nativa, que varia com o idioma do sistema, e a inicialização mais lenta do plugin de variações; por isso, os testes não dependem desse texto e aguardam a inicialização do plugin.

## Evidências

| Onde | Conteúdo |
|---|---|
| [Relatório da suíte completa](https://michelly-alves.github.io/ebac-shop-playwright/) | Última execução completa no CI, com screenshot, vídeo e *trace* dos bugs, disponível sem necessidade de executar a suíte |
| [Execuções do CI](https://github.com/michelly-alves/ebac-shop-playwright/actions/workflows/ci.yml) | Histórico do smoke e da suíte completa |
| `npm run report` | Relatório HTML local, com passos, screenshots, vídeos e *traces* |
| Anexos de cada teste | Medições dos bugs, mensagens do 502 simulado e respostas 5xx ou lentas de cada tentativa |
| `test-results/results.json` e `junit.xml` | Saída estruturada para CI |

Como interpretar verde, vermelho e *flaky* (com e sem a tag `@bug`): ver [docs/BUGS.md › Como ler o relatório](docs/BUGS.md#como-ler-o-relatório).
