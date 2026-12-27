# Bugs, observações e como ler o relatório

Detalhamento dos 13 bugs resumidos no [README](../README.md#bugs-encontrados). Cada bug tem um teste `@bug` que anexa a evidência (screenshot e medição) e verifica o comportamento esperado; `npm run test:bugs` executa todos. Ambiente: https://lojaebac.ebaconline.art.br, viewport de 1280×720. Em 26/12, os 13 bugs se reproduziram no Chromium 161 (CI, Linux), no Firefox 162 e no WebKit 27.2 (Windows).

**Onde ver as evidências:** o link "ver no relatório" de cada bug abre o [relatório da suíte completa](https://michelly-alves.github.io/ebac-shop-playwright/) filtrado pelo ID, sem necessidade de instalar nada. Ao clicar no teste, a seção de anexos, no fim da página, traz o screenshot, as medições, o vídeo e o *trace*. Se uma tentativa foi interrompida por um 502 do servidor, a evidência está na aba de outra tentativa ("Run", "Retry #1" ou "Retry #2").

## BUG-01: Primeiro clique em "Register" é ignorado

- **Passos para reproduzir:**
  1. Acessar "Minha conta" sem estar autenticado.
  2. Informar um e-mail novo no formulário de cadastro.
  3. Colar uma senha forte pelo menu de contexto (botão direito do mouse).
  4. Clicar uma vez em "Register".
- **Resultado atual:**
  - O clique não produz efeito; somente o segundo clique conclui o cadastro.
  - Quando a senha é digitada ou colada com Ctrl+V, o primeiro clique funciona.
- **Resultado esperado:** o primeiro clique deve concluir o cadastro, qualquer que seja a forma de preenchimento da senha. Sem resposta ao clique, o cliente conclui que o cadastro falhou.
- **Causa:** o medidor de força de senha reage a teclas (`keyup`) e à alteração do campo (`change`). Ao digitar ou colar com Ctrl+V, ele aparece antes do clique. Ao colar pelo menu de contexto, nenhuma tecla é pressionada, e o medidor só aparece no `change`, disparado quando o campo perde o foco, o que ocorre no próprio clique em "Register": entre pressionar e soltar o botão do mouse, o medidor surge e empurra o botão 29 px para baixo. O mouse é solto fora do botão, e o navegador não registra o clique. **Sugestão:** reservar a altura do medidor no layout.
- **Evidência:** [ver no relatório](https://michelly-alves.github.io/ebac-shop-playwright/#?q=BUG-01)

## BUG-02: Mensagens de erro em inglês

- **Passos para reproduzir:**
  - 02a: acessar "Minha conta" sem estar autenticado, preencher o cadastro com o e-mail de uma conta existente e clicar em "Register".
  - 02b: adicionar um produto ao carrinho, acessar o carrinho, informar o cupom "CUPOMINEXISTENTE" e clicar em "Apply Coupon".
- **Resultado atual:**
  - No cadastro: "An account is already registered with…"
  - No cupom: "Coupon "cupominexistente" cannot be applied because it does not exist."
  - No checkout, quando o envio falha: "There was an error processing your order. Please check for any charges in your payment method and review your order history before placing the order again."
  - Também ficam em inglês o cabeçalho ("Cart", "Login"), os formulários de "Minha conta", os controles do carrinho e os botões da lista de desejos ("Add to wishlist").
- **Resultado esperado:** as mensagens devem ser exibidas em português, como o restante da loja, para que o cliente entenda o que ocorreu e como proceder.
- **Causa:** três fontes, verificadas na loja: a tradução do WooCommerce instalada é de 2021 e não contém essas mensagens, presentes no pacote atual; o tema não tem tradução para português; e os rótulos da lista de desejos foram configurados em inglês no plugin.
- **Cobertura:** 02a e 02b são testes separados, para que a correção de cada mensagem seja verificada de forma independente. A mensagem do checkout só aparece após uma falha do servidor e é registrada pelo teste do 502 simulado (`integrity`), sem teste próprio, que criaria mais um pedido a cada execução.
- **Evidência:** [ver no relatório](https://michelly-alves.github.io/ebac-shop-playwright/#?q=BUG-02)

## BUG-03: CEP vazio com mensagem de formato

- **Passos para reproduzir:**
  1. Adicionar um produto ao carrinho.
  2. Acessar o checkout.
  3. Clicar em "Finalizar compra" sem preencher os campos.
- **Resultado atual:**
  - O CEP recebe a mensagem "O campo "CEP" do endereço de faturamento não é um CEP válido."
  - Os demais campos vazios recebem a mensagem de que "é um campo obrigatório".
- **Resultado esperado:** o CEP vazio deve receber a mesma mensagem de campo obrigatório dos demais campos. A mensagem de formato leva o cliente a procurar um erro de digitação em um campo que nem sequer preencheu.
- **Evidência:** [ver no relatório](https://michelly-alves.github.io/ebac-shop-playwright/#?q=BUG-03)

## BUG-04: Carrinho aceita quantidade acima do estoque

- **Passos para reproduzir:**
  1. Adicionar ao carrinho uma variação com estoque controlado.
  2. Acessar o carrinho.
  3. Pelas ferramentas de desenvolvedor, remover o atributo `max` do campo de quantidade. O `max` reflete o estoque no carregamento da página; removê-lo reproduz o caso em que o estoque diminui enquanto o cliente está com o carrinho aberto.
  4. Informar uma quantidade igual ao estoque + 5 e atualizar o carrinho.
- **Resultado atual:**
  - A tela exibe simultaneamente as mensagens "não temos a quantidade suficiente" e "Carrinho atualizado."
  - A quantidade inválida permanece salva no carrinho.
- **Resultado esperado:** o carrinho deve recusar a quantidade acima do estoque, manter a quantidade anterior e exibir apenas a mensagem de estoque insuficiente, para que o cliente saiba exatamente o que será cobrado.
- **Severidade média, e não alta:** o checkout impede a finalização, e um teste regular garante esse bloqueio.
- **Evidência:** [ver no relatório](https://michelly-alves.github.io/ebac-shop-playwright/#?q=BUG-04)

  ![Mensagem de estoque insuficiente e "Carrinho atualizado." na mesma tela, com 49 unidades salvas para um estoque de 44](evidencias/bug04-mensagens-contraditorias.png)

## BUG-05: Atualização automática do carrinho é inconsistente

- **Passos para reproduzir:**
  1. Adicionar um produto ao carrinho, com quantidade 1.
  2. Acessar o carrinho.
  3. Clicar uma vez em "+" na linha do produto.
- **Resultado atual:**
  - A quantidade passa para 2, mas o subtotal e o total continuam com o valor de 1 unidade, e nenhuma requisição é enviada.
  - O mesmo ocorre no primeiro clique em "−"; a partir do segundo clique, o carrinho é atualizado automaticamente.
- **Resultado esperado:** todo clique em "+" ou "−" deve atualizar o subtotal e o total, como ocorre a partir do segundo, para que a quantidade exibida corresponda sempre ao valor cobrado.
- **Causa:** no primeiro clique, o tema aciona o botão "Update Cart" enquanto ele ainda está desabilitado, e a atualização não é enviada; a partir do segundo, o botão já está habilitado. Nos testes de outras funcionalidades, o `CartPage` clica em "Update Cart" quando o tema não envia a atualização, para que este bug não os reprove; o teste do BUG-05 verifica o clique sem esse contorno.
- **Evidência:** [ver no relatório](https://michelly-alves.github.io/ebac-shop-playwright/#?q=BUG-05)

## BUG-06: Campos do checkout não limitam o tamanho do texto

- **Passos para reproduzir:**
  1. Adicionar um produto ao carrinho e acessar o checkout.
  2. Preencher o campo "Nome" com 200 caracteres e os demais campos com dados válidos.
  3. Selecionar "Pagamento na entrega", aceitar os termos e clicar em "Finalizar compra".
- **Resultado atual:**
  - Nenhum campo do checkout possui `maxlength`.
  - O pedido é criado com o nome de 200 caracteres, que compromete o layout da página "Pedido recebido".
- **Resultado esperado:** cada campo deve aceitar apenas um tamanho compatível com o dado que armazena. Valores sem limite comprometem o layout e podem exceder os limites de integrações como NF-e, transportadora e ERP.
- **Evidência:** [ver no relatório](https://michelly-alves.github.io/ebac-shop-playwright/#?q=BUG-06)

## BUG-07: Mini carrinho não acompanha o carrinho

- **Passos para reproduzir:**
  1. Adicionar um produto ao carrinho, com quantidade 1.
  2. Acessar o carrinho.
  3. Alterar a quantidade para 2 ou remover o item.
- **Resultado atual:**
  - A tabela do carrinho exibe o novo total.
  - O mini carrinho do cabeçalho, na mesma página, mantém o valor anterior até que a página seja recarregada.
- **Resultado esperado:** o mini carrinho deve refletir imediatamente as alterações feitas no carrinho, pois dois totais diferentes na mesma tela deixam o cliente em dúvida sobre o valor da compra.
- **Causa:** a página não carrega o script `wc-cart-fragments`, responsável por atualizar o mini carrinho, e o teste registra essa ausência na medição. Desde o WooCommerce 7.8, o script só é carregado quando algum componente o solicita, e o mini carrinho do tema não o solicita. A cobrança permanece correta, pois o checkout lê o carrinho do servidor.
- **Evidência:** [ver no relatório](https://michelly-alves.github.io/ebac-shop-playwright/#?q=BUG-07)

  ![Mini carrinho com 1 item e R$ 84,00, enquanto o carrinho mostra 2 unidades e R$ 168,00](evidencias/bug07-mini-carrinho-desatualizado.png)

## BUG-08: Menu com itens sem destino e páginas de demonstração

- **Passos para reproduzir:**
  1. Acessar a página inicial.
  2. Clicar em "Categorias" e em "Mais vendidos", no menu principal.
  3. Abrir os submenus de "Home" e "Blog".
- **Resultado atual:**
  - "Categorias" e "Mais vendidos" apontam para `#` e não levam a nenhuma página.
  - Os submenus listam páginas de demonstração do tema, como a Home 3, cuja seção "MOBILE - SMARTPHONE" exibe jaquetas.
- **Resultado esperado:** todo item do menu deve levar a uma página da loja, e o menu não deve expor páginas de demonstração, que transmitem ao cliente a impressão de uma loja inacabada.
- **Causa provável:** o menu foi importado do conteúdo de demonstração do tema e não foi revisado.
- **Evidência:** [ver no relatório](https://michelly-alves.github.io/ebac-shop-playwright/#?q=BUG-08)

## BUG-09: "Ver opções" da lista de desejos deixa de abrir o produto após uma remoção

- **Passos para reproduzir:**
  1. Adicionar dois produtos com variações à lista de desejos.
  2. Acessar a lista de desejos e remover um dos produtos.
  3. Clicar em "Ver opções" no produto restante.
- **Resultado atual:**
  - O link passa a apontar para a própria lista, com `?add-to-cart=`, e tenta adicionar o produto ao carrinho sem tamanho e cor.
  - O WooCommerce recusa, e a lista recarrega com o aviso "Escolha as opções de produtos visitando Ingrid Running Jacket"; o cliente só chega ao produto pelo link desse aviso.
- **Resultado esperado:** "Ver opções" deve abrir a página do produto, como ocorre antes da remoção, para que o cliente escolha tamanho e cor sem passar por uma mensagem de erro.
- **Causa provável:** ao remover um item, o plugin redesenha a lista e gera para os demais o link de adição direta ao carrinho, próprio de produtos sem variações, em vez do link da página do produto, usado antes da remoção.
- **Evidência:** [ver no relatório](https://michelly-alves.github.io/ebac-shop-playwright/#?q=BUG-09)

## BUG-10: Produto comprado a partir da lista de desejos permanece nela

- **Passos para reproduzir:**
  1. Adicionar um produto com variações à lista de desejos.
  2. Acessar a lista de desejos e clicar em "Ver opções".
  3. Escolher tamanho e cor e clicar em "Comprar".
  4. Acessar a lista de desejos novamente.
- **Resultado atual:** o produto permanece na lista.
- **Resultado esperado:** o produto adicionado ao carrinho a partir da lista deve ser removido dela, comportamento que o próprio link "Ver opções" solicita, para que a lista reúna apenas os itens ainda desejados.
- **Causa:** o link "Ver opções" inclui o parâmetro `remove_from_wishlist_after_add_to_cart`, mas o botão "Comprar" da página do produto não o repassa.
- **Evidência:** [ver no relatório](https://michelly-alves.github.io/ebac-shop-playwright/#?q=BUG-10)

## BUG-11: E-mail de redefinição de senha não é entregue

- **Passos para reproduzir:**
  1. Ter uma conta cadastrada com um e-mail capaz de receber mensagens (no teste, uma caixa do Maildrop).
  2. Acessar a página de senha perdida (`/minha-conta/lost-password/`) sem estar autenticado.
  3. Informar o e-mail da conta e clicar em "Redefinir senha".
  4. Aguardar o e-mail na caixa.
- **Resultado atual:**
  - A loja exibe "O e-mail de redefinição de senha foi enviado.", mas nenhuma mensagem é recebida.
  - Com caixas de dois provedores (Guerrilla Mail e Maildrop), nenhuma mensagem chegou em 4 minutos nem na nova verificação, cerca de 10 minutos depois.
  - Também não são entregues o e-mail de boas-vindas da conta nova, o do pedido e o de confirmação de e-mail.
- **Resultado esperado:** o e-mail com o link de redefinição deve chegar à caixa do cliente em instantes; o teste aguarda até 1 minuto.
- **Causa provável:** envio de e-mail não configurado ou descartado pelo servidor. A pergunta para o time de Backend é se há um servidor SMTP configurado e o que registra o log de envio.
- **Severidade alta:** quem esquece a senha perde o acesso à conta, e o e-mail que vincula pedidos de visitante à conta também não é entregue.
- **Evidência:** [ver no relatório](https://michelly-alves.github.io/ebac-shop-playwright/#?q=BUG-11)

## BUG-12: Link da política de privacidade leva a uma página inexistente

- **Passos para reproduzir:**
  1. Adicionar um produto ao carrinho e acessar o checkout.
  2. Clicar em "política de privacidade", no aviso sobre dados pessoais acima do botão "Finalizar compra".
- **Resultado atual:** o link abre "Página não encontrada" (HTTP 404, `/?page_id=3`). O link do cadastro, em "Minha conta", leva à mesma página.
- **Resultado esperado:** o link deve abrir a política de privacidade da loja, à qual o checkout remete o cliente.
- **Causa:** a política existe, mas não está publicada: a API REST do WordPress responde 401 ("Sem permissão") para a página 3 e 404 para uma página inexistente, e o teste registra essa verificação na medição. `?page_id=` é o endereço que o WordPress usa para páginas sem publicação; a política criada na instalação permaneceu como rascunho ou privada.
- **Severidade média:** a loja declara tratar os dados pessoais conforme uma política inexistente, o que representa um risco de conformidade com a LGPD.
- **Evidência:** [ver no relatório](https://michelly-alves.github.io/ebac-shop-playwright/#?q=BUG-12)

  ![Página de erro 404 aberta pelo link da política de privacidade](evidencias/bug12-politica-de-privacidade.png)

## BUG-13: Duas formas de pagamento sem os dados da loja, e termos em "Lorem ipsum"

- **Passos para reproduzir:**
  - 13a: adicionar um produto ao carrinho, acessar o checkout e selecionar "Cheque"; em seguida, selecionar "Transferência bancária", preencher os dados e finalizar o pedido.
  - 13b: no checkout, clicar em "termos e condições".
- **Resultado atual:**
  - A instrução do cheque direciona o pagamento para "Nome da loja, Rua da loja, Cidade da loja…"
  - A página "Pedido recebido" da transferência bancária não exibe banco, agência nem conta.
  - Os termos que o cliente aceita para concluir a compra são "Lorem ipsum".
- **Resultado esperado:** as instruções de pagamento devem trazer os dados reais da loja (o endereço para o cheque; banco, agência e conta para a transferência), e os termos devem ser os da loja.
- **Causa provável:** a conta bancária, a instrução do cheque e a página de termos mantiveram o conteúdo de exemplo do WooCommerce e do tema.
- **Severidade alta:** em duas das três formas de pagamento, o cliente conclui o pedido sem saber para onde pagar, e o e-mail do pedido, que também conteria esses dados, não é entregue (BUG-11).
- **Evidência:** [ver no relatório](https://michelly-alves.github.io/ebac-shop-playwright/#?q=BUG-13)

  ![Instrução do cheque com o endereço de exemplo "Nome da loja, Rua da loja, Cidade da loja"](evidencias/bug13a-instrucao-do-cheque.png)

  ![Pedido recebido por transferência bancária, sem banco, agência nem conta](evidencias/bug13a-pedido-sem-dados-bancarios.png)

## Observações (não classificadas como bug)

- **Instabilidade do servidor:** respostas 502 (nginx) intermitentes, em requisições GET e POST, retornadas em até cerca de 1 s. Não se trata de timeout; o comportamento sugere saturação do pool de processos do PHP. Nas três execuções completas de 27/12, as 39 respostas 502 se distribuíram por páginas, formulários, AJAX e APIs, sem concentração em um endereço: o problema é de capacidade do servidor, e não de uma funcionalidade.
- **Enumeração de contas:** o login e a página "Senha perdida" respondem de forma diferente para e-mails com e sem conta, o que permite a qualquer pessoa descobrir quem é cliente. São as mensagens padrão do WordPress (login) e do WooCommerce (senha perdida); uma mensagem única elimina a exposição.
- **Acessibilidade:** a caixa de seleção "Remember me" não possui `<label>`, o seletor de categoria da busca, no cabeçalho, não tem nome acessível, e as abas do produto e da página inicial têm marcação ARIA inválida. O link "Limpar" é anunciado em inglês ("Clear options"). Na página inicial, o botão que abre a busca é apenas um ícone, sem nome acessível, e os 5 banners e as imagens dos posts do blog são links cuja imagem tem `alt` vazio: o leitor de tela não informa o destino. Os banners, além disso, apontam para `#` e não levam a nenhuma página.

## Sugestões de melhoria

- **"Comprar" não leva à compra:** o botão apenas adiciona o produto ao carrinho. Renomeá-lo para "Adicionar ao carrinho" ou redirecionar o cliente ao carrinho após a inclusão, opção já disponível no WooCommerce.
- **Aviso de variação em janela nativa do navegador:** ao clicar em "Comprar" sem escolher tamanho e cor, a loja exibe um `alert()` do navegador com "Selecione uma das opções do produto antes de adicioná-lo ao carrinho."; com uma combinação esgotada, o mesmo tipo de janela informa que o produto não está disponível. A janela bloqueia a página até ser fechada e não indica se falta o tamanho ou a cor. É o comportamento padrão do WooCommerce; a sugestão é substituí-lo por uma mensagem junto ao botão que aponte a opção que falta, como "Escolha um tamanho".

## Como ler o relatório

| No relatório | Significado |
|---|---|
| Verde | Comportamento correto verificado |
| Vermelho com `@bug` | O bug continua presente. A mensagem de erro começa com o ID ("BUG-07: …"), e os anexos trazem a evidência. Se a mensagem não começar com o ID e houver a anotação `ambiente`, aquela tentativa falhou por instabilidade do servidor. Sem interferência do servidor, não há repetição |
| Verde com `@bug` | O bug foi corrigido: basta remover a tag |
| *Flaky* com `@bug` | A repetição não reproduziu o bug. Se as tentativas anteriores falharam só pelo servidor (erro "Ambiente: …", sem a asserção do bug), o bug foi corrigido; se alguma delas também falhou na asserção do bug, o bug é intermitente ou a instabilidade afetou a verificação, e vale executar de novo |
| *Flaky* | Falhou e passou na repetição. A anotação `ambiente` indica se a causa foi o servidor |
| Anotação `possível bug` | A aplicação respondeu com 500 ou outro 5xx que não vem do nginx, mesmo que o teste tenha passado: deve ser investigado como defeito |
| Vermelho sem `@bug` | Regressão, exceto quando todas as tentativas terminam com o erro "Ambiente: …": nesse caso, o servidor interrompeu o teste antes da verificação, e o anexo `respostas-5xx.txt` indica a requisição atingida |
