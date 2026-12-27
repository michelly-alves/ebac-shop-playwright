// As caixas do Maildrop são públicas; devem ser usadas apenas com contas descartáveis.
const API = 'https://api.maildrop.cc/graphql';

export type InboxMessage = { id: string; from: string; subject: string };

export class TempInbox {
  readonly address: string;

  private constructor(private readonly mailbox: string) {
    this.address = `${mailbox}@maildrop.cc`;
  }

  static create(prefix = 'qa-aarin'): TempInbox {
    const random = Math.random().toString(36).slice(2, 8);
    return new TempInbox(`${prefix}-${Date.now().toString(36)}${random}`);
  }

  async messages(): Promise<InboxMessage[]> {
    const data = await query<{ inbox: { id: string; headerfrom: string; subject: string }[] }>(
      `{ inbox(mailbox: "${this.mailbox}") { id headerfrom subject } }`,
    );
    return data.inbox.map((m) => ({ id: m.id, from: m.headerfrom, subject: m.subject }));
  }

  async findLink(pattern: RegExp): Promise<string | undefined> {
    for (const { id } of await this.messages()) {
      const data = await query<{ message: { html: string } | null }>(
        `{ message(mailbox: "${this.mailbox}", id: "${id}") { html } }`,
      );
      const links = [...(data.message?.html ?? '').matchAll(/href="([^"]+)"/g)].map((m) =>
        m[1].replaceAll('&amp;', '&'),
      );
      const link = links.find((l) => pattern.test(l));
      if (link) return link;
    }
    return undefined;
  }
}

// Erro específico, para que "Maildrop indisponível" não seja confundido, no relatório, com o e-mail não entregue.
async function query<T>(graphql: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: graphql }),
    });
  } catch (error) {
    throw new Error(`Maildrop indisponível: ${(error as Error).message}`);
  }
  const body = (await res.json().catch(() => ({}))) as { data?: T; errors?: unknown };
  if (!res.ok || body.errors || !body.data) {
    throw new Error(`Maildrop indisponível (HTTP ${res.status}): ${JSON.stringify(body.errors ?? body).slice(0, 200)}`);
  }
  return body.data;
}
