// Stand-ins for Stripe and Resend, so the whole money flow runs on this machine without accounts or keys.
// Implements only what the app calls, keeps Stripe's idempotency rule, and sends properly signed webhooks.
import { createServer, type IncomingMessage } from 'node:http';
import Stripe from 'stripe';
import { APP, FAKES, PLATFORM_SECRET, CONNECT_SECRET } from './config';

type Obj = Record<string, unknown> & { id: string };
const accounts = new Map<string, Obj>(); const sessions = new Map<string, Obj>(); const intents = new Map<string, Obj>();
const transfers: Obj[] = []; const refunds: Obj[] = []; const emails: Obj[] = [];
const idempotent = new Map<string, unknown>();
let n = 0;
const id = (prefix: string) => `${prefix}_fake_${Date.now().toString(36)}_${++n}`;
const now = () => Math.floor(Date.now() / 1000);

export function signedEvent(type: string, object: unknown, account?: string, secret = account ? CONNECT_SECRET : PLATFORM_SECRET) {
  const payload = JSON.stringify({ id: id('evt'), object: 'event', type, created: now(), account, data: { object } });
  return { payload, signature: Stripe.webhooks.generateTestHeaderString({ payload, secret }) };
}
async function webhook(type: string, object: unknown, account?: string) {
  const { payload, signature } = signedEvent(type, object, account);
  const send = () => fetch(`${APP}/api/webhooks/stripe`, { method: 'POST', body: payload, headers: { 'stripe-signature': signature } });
  const r = await send();
  if (!r.ok) throw new Error(`${type} webhook answered ${r.status}`);
  await send(); // Stripe delivers at least once: everything must survive a duplicate
}

/** a[b][0][c]=1 to nested objects */
function decode(body: string) {
  const out: Record<string, unknown> = {};
  for (const [key, value] of new URLSearchParams(body)) {
    const path = key.replaceAll(']', '').split('[');
    let at = out;
    path.forEach((p, i) => { if (i === path.length - 1) at[p] = value; else at = (at[p] ??= {}) as Record<string, unknown>; });
  }
  return out;
}
const read = (q: IncomingMessage) => new Promise<string>((r) => { let b = ''; q.on('data', (d) => (b += d)).on('end', () => r(b)); });
const page = (title: string, button: string) => `<!doctype html><html lang="en"><title>${title}</title><h1>${title}</h1><form method="post"><button>${button}</button></form></html>`;

function api(method: string, path: string, query: URLSearchParams, p: Record<string, any>): unknown { // eslint-disable-line @typescript-eslint/no-explicit-any
  const m = (re: RegExp) => path.match(re)?.[1];
  let x: string | undefined;
  if (method === 'POST') {
    if (path === '/v1/accounts') { const a = { id: id('acct'), object: 'account', payouts_enabled: false, capabilities: { transfers: 'inactive' }, metadata: p.metadata }; accounts.set(a.id, a); return a; }
    if (path === '/v1/account_links') return { object: 'account_link', url: `${FAKES}/connect/${p.account}?back=${encodeURIComponent(p.return_url)}` };
    if ((x = m(/^\/v1\/accounts\/(\w+)\/login_links$/))) return { object: 'login_link', url: `${FAKES}/dashboard/${x}` };
    if (path === '/v1/checkout/sessions') {
      const amount = Object.values(p.line_items as Record<string, { quantity: string; price_data: { unit_amount: string } }>).reduce((s, l) => s + Number(l.quantity) * Number(l.price_data.unit_amount), 0);
      const s = { id: id('cs'), object: 'checkout.session', amount_total: amount, currency: 'usd', metadata: p.metadata, payment_status: 'unpaid', status: 'open', success_url: p.success_url, group: p.payment_intent_data.transfer_group };
      sessions.set(s.id, s);
      return { ...s, url: `${FAKES}/pay/${s.id}` };
    }
    if ((x = m(/^\/v1\/checkout\/sessions\/(\w+)\/expire$/))) { const s = sessions.get(x)!; if (s.status !== 'open') return null; s.status = 'expired'; return s; }
    if (path === '/v1/transfers') {
      const charge = [...intents.values()].find((i) => (i.latest_charge as Obj).id === p.source_transaction);
      if (!charge || !accounts.get(p.destination)?.payouts_enabled) return null;
      const t = { id: id('tr'), object: 'transfer', amount: Number(p.amount), currency: p.currency, destination: p.destination, metadata: p.metadata, transfer_group: charge.group };
      transfers.push(t); setTimeout(() => webhook('transfer.created', t).catch(console.error), 50); return t;
    }
    if (path === '/v1/refunds') { const r = { id: id('re'), object: 'refund', amount: Number(p.amount), payment_intent: p.payment_intent, metadata: p.metadata, status: 'succeeded' }; refunds.push(r); setTimeout(() => webhook('refund.created', r).catch(console.error), 50); return r; }
  } else {
    if ((x = m(/^\/v1\/accounts\/(\w+)$/))) return accounts.get(x);
    if ((x = m(/^\/v1\/payment_intents\/(\w+)$/))) return intents.get(x);
    const listOf = (data: Obj[]) => ({ object: 'list', data, has_more: false });
    if (path === '/v1/transfers') return listOf(transfers.filter((t) => t.transfer_group === query.get('transfer_group')));
    if (path === '/v1/refunds') return listOf(refunds.filter((r) => r.payment_intent === query.get('payment_intent')));
  }
  return null;
}

createServer(async (q, r) => {
  const url = new URL(q.url!, FAKES);
  const body = await read(q);
  const json = (code: number, v: unknown) => { r.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(v)); };
  const html = (v: string) => r.writeHead(200, { 'content-type': 'text/html' }).end(v);
  const go = (to: string) => r.writeHead(303, { location: to }).end();
  try {
    if (url.pathname === '/health') return json(200, {});
    // --- Resend
    if (url.pathname === '/emails') { if (q.method === 'POST') { emails.push(JSON.parse(body)); return json(200, { id: id('email') }); } return json(200, emails); }
    // --- test controls
    if (url.pathname === '/_state') return json(200, { transfers, refunds });
    if (url.pathname === '/_payout') {
      const { account, amount } = JSON.parse(body);
      await webhook('payout.paid', { id: id('po'), object: 'payout', amount, currency: 'usd', status: 'paid', created: now(), arrival_date: now() }, account);
      return json(200, {});
    }
    // --- Stripe's hosted pages
    const pay = url.pathname.match(/^\/pay\/(\w+)$/)?.[1];
    if (pay) {
      const s = sessions.get(pay)!;
      if (q.method === 'GET') return html(page('Stripe Checkout (fake)', `Pay $${Number(s.amount_total) / 100}`));
      const intent = { id: id('pi'), object: 'payment_intent', latest_charge: { id: id('ch'), object: 'charge' }, group: s.group };
      intents.set(intent.id, intent);
      Object.assign(s, { payment_status: 'paid', status: 'complete', payment_intent: intent.id });
      await webhook('checkout.session.completed', s);
      return go(String(s.success_url));
    }
    const connect = url.pathname.match(/^\/connect\/(\w+)$/)?.[1];
    if (connect) {
      if (q.method === 'GET') return html(page('Stripe Connect (fake)', 'Finish setup'));
      Object.assign(accounts.get(connect)!, { payouts_enabled: true, capabilities: { transfers: 'active' } });
      await webhook('account.updated', accounts.get(connect), connect);
      return go(url.searchParams.get('back')!);
    }
    // --- Stripe API
    const key = q.headers['idempotency-key'] as string | undefined;
    if (q.method === 'POST' && key && idempotent.has(key)) return json(200, idempotent.get(key));
    const result = api(q.method!, url.pathname, url.searchParams, decode(body));
    if (!result) return json(400, { error: { type: 'invalid_request_error', message: `Fake Stripe refused ${q.method} ${url.pathname}` } });
    if (q.method === 'POST' && key) idempotent.set(key, result);
    return json(200, result);
  } catch (e) {
    console.error(e);
    return json(500, { error: { type: 'api_error', message: String(e) } });
  }
}).listen(Number(new URL(FAKES).port), '127.0.0.1', () => console.log(`Fakes on ${FAKES}`));
