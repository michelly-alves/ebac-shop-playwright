// O termo de busca precisa listar o produto na primeira página de resultados.
export type ShowcaseProduct = { name: string; slug: string; searchTerm: string };

export const showcaseProduct: ShowcaseProduct = {
  name: 'Ingrid Running Jacket',
  slug: 'ingrid-running-jacket',
  searchTerm: 'Jacket',
};

// Margem para compras simultâneas: entre a adição e o checkout de um teste, o outro worker conclui até duas compras de até 2 unidades.
export const STOCK_MARGIN = 5;

export const reserveProduct: ShowcaseProduct = {
  name: 'Circe Hooded Ice Fleece',
  slug: 'circe-hooded-ice-fleece',
  searchTerm: 'Fleece',
};

// Preço com centavos, para que a soma das linhas valide também o arredondamento.
export const secondProduct = {
  name: 'Josie Yoga Jacket',
  slug: 'josie-yoga-jacket',
};

export const soldOutVariationProduct = {
  name: 'Augusta Pullover Jacket',
  slug: 'augusta-pullover-jacket',
};
