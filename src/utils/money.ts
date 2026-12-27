// Exige um único valor, pois o preço promocional e a faixa de preços exibem dois.
export function toCents(text: string): number {
  const amounts = text.match(/\d+(?:\.\d{3})*,\d{2}/g) ?? [];
  if (amounts.length !== 1) throw new Error(`Esperado um único valor monetário em: "${text}"`);
  return Number(amounts[0].replace(/\D/g, ''));
}

export function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
