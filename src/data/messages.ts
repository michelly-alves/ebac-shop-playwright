const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// "O campo … do endereço de faturamento" é a redação da tradução desatualizada da loja; "Campo … de cobrança", a da atual.
const billingField = (field: string) =>
  `(O campo "${literal(field)}" do endereço de faturamento|Campo "${literal(field)}" de cobrança)`;

export const messages = {
  login: {
    unknownEmail: 'Endereço de e-mail desconhecido.',
    wrongPassword: (email: string) => `a senha fornecida para o e-mail ${email} está incorreta.`,
  },
  passwordReset: {
    sent: 'O e-mail de redefinição de senha foi enviado.',
    invalidLogin: 'Nome de usuário ou e-mail inválido.',
  },
  register: {
    invalidEmail: 'Informe um endereço de e-mail válido.',
  },
  product: {
    // "no" é a redação da tradução desatualizada da loja; "ao", a da tradução atual do WooCommerce.
    addedToCart: (product: string, quantity = 1) =>
      new RegExp(
        quantity === 1
          ? `“${literal(product)}” foi adicionado (no|ao) seu carrinho\\.`
          : `${quantity} × “${literal(product)}” foram adicionados (no|ao) seu carrinho\\.`,
      ),
    selectVariation: 'Selecione uma das opções do produto antes de adicioná-lo ao carrinho.',
    variationUnavailable: 'Desculpe, este produto não está disponível. Escolha uma combinação diferente.',
    outOfStock: 'Fora de estoque',
    inStock: (quantity: number) => `${quantity} em estoque`,
  },
  cart: {
    updated: 'Carrinho atualizado.',
    removed: (product: string) => `“${product}” removido.`,
    empty: 'Seu carrinho está vazio.',
    insufficientStock: 'não temos a quantidade suficiente',
    couponRequired: 'Informe o código do cupom.',
  },
  checkout: {
    fieldError: (field: string) => new RegExp(billingField(field)),
    required: (field: string) => new RegExp(`${billingField(field)} é um campo obrigatório\\.`),
    invalidPostcode: new RegExp(`${billingField('CEP')} não é um CEP válido\\.`),
    invalidPhone: new RegExp(`${billingField('Telefone')} não é um número de telefone válido\\.`),
    invalidEmail: new RegExp(`${billingField('Endereço de e-mail')} não é um endereço de e-mail válido\\.`),
    acceptTerms: 'Leia e aceite os termos e condições para prosseguir com o seu pedido.',
    cartProblems: 'Existem alguns problemas com os itens em seu carrinho.',
    emailAlreadyRegistered: 'Uma conta já está registrada com seu endereço de e-mail. Faça login.',
    // Apenas o início de cada instrução, para não fixar no teste o endereço de exemplo do cheque (BUG-13).
    paymentInstructions: {
      'Transferência bancária': 'Faça seu pagamento diretamente em nossa conta bancária.',
      Cheque: 'Envie seu cheque para',
      'Pagamento na entrega': 'Pagar em dinheiro na entrega.',
    },
    chequeTemplateAddress: 'Nome da loja, Rua da loja',
    termsPlaceholder: 'Lorem ipsum',
  },
  account: {
    detailsSaved: 'Detalhes da conta modificados com sucesso.',
    addressSaved: 'Endereço alterado com sucesso.',
  },
  wishlist: {
    // Texto original do site, incluindo o erro de concordância em "removida".
    removed: 'Produto removida com sucesso.',
  },
  search: {
    resultsHeading: (term: string) => new RegExp(`Resultados da pesquisa por: “${literal(term)}”`, 'i'),
    noResults: 'Nenhum produto foi encontrado para a sua seleção.',
  },
  order: {
    received: 'Obrigado. Seu pedido foi recebido.',
    waitingStatus: 'Aguardando',
    invalid: 'Pedido inválido.',
    summary: (id: string, status: string) =>
      new RegExp(`O pedido #${id} foi realizado em .+ e atualmente está ${status}\\.`),
  },
} as const;
