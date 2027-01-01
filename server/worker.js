// Waqtayn reminders: wakes each phone at the times its app asked for.
// It stores a push address and a list of times. No names, places or prayer names reach it:
// the message is empty, and the phone itself looks up what to show.
import { DurableObject } from 'cloudflare:workers';

const SITE = 'https://s9mnry5bvh-pixel.github.io';
const PUSH_HOSTS = [/(^|\.)push\.apple\.com$/, /^fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/];
const MAX_PHONES = 200, MAX_TIMES = 1500, LATE = 10 * 60e3, DAY = 864e5;

const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const text = s => new TextEncoder().encode(s);

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin'), ok = origin === SITE || (env.DEV_ORIGIN && origin === env.DEV_ORIGIN);
    const headers = { 'Access-Control-Allow-Origin': ok ? origin : SITE, 'Access-Control-Allow-Methods': 'GET, POST, DELETE', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
    const say = (body, status = 200) => Response.json(body, { status, headers });
    if (req.method === 'OPTIONS') return new Response(null, { headers });
    const path = new URL(req.url).pathname, hub = env.HUB.getByName('main');
    if (req.method === 'GET' && path === '/') return say({ service: 'Waqtayn reminders', ok: true });
    if (!ok) return say({ error: 'Not allowed' }, 403);
    if (req.method === 'GET' && path === '/key') return say({ key: await hub.publicKey() });
    if (path !== '/reminders' || !['POST', 'DELETE'].includes(req.method)) return say({ error: 'Not found' }, 404);
    const raw = await req.text();
    if (raw.length > 40000) return say({ error: 'Too large' }, 413);
    let data; try { data = JSON.parse(raw); } catch { return say({ error: 'Not JSON' }, 400); }
    let url; try { url = new URL(data.endpoint); } catch { return say({ error: 'Bad address' }, 400); }
    const dev = env.DEV_PUSH && url.origin === env.DEV_PUSH;
    if (!dev && (url.protocol !== 'https:' || url.port || !PUSH_HOSTS.some(h => h.test(url.hostname)))) return say({ error: 'Bad address' }, 400);
    if (req.method === 'DELETE') { await hub.remove(url.href); return say({ ok: true }); }
    const now = Date.now(), times = data.times;
    if (!Array.isArray(times) || times.length > MAX_TIMES || !times.every(t => Number.isSafeInteger(t) && t < now + 120 * DAY)) return say({ error: 'Bad times' }, 400);
    const saved = await hub.save(url.href, [...new Set(times)].filter(t => t > now - 60e3).sort((a, b) => a - b));
    return saved ? say({ ok: true, count: times.length }) : say({ error: 'Full' }, 503);
  }
};

export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS phones (endpoint TEXT PRIMARY KEY, times TEXT NOT NULL, next INTEGER)');
  }

  async keys() {
    let k = await this.ctx.storage.get('vapid');
    if (!k) {
      const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      k = { priv: await crypto.subtle.exportKey('jwk', pair.privateKey), pub: b64(await crypto.subtle.exportKey('raw', pair.publicKey)) };
      await this.ctx.storage.put('vapid', k);
    }
    return k;
  }
  async publicKey() { return (await this.keys()).pub; }

  async save(endpoint, times) {
    const known = this.sql.exec('SELECT 1 FROM phones WHERE endpoint = ?', endpoint).toArray().length;
    if (!known && this.sql.exec('SELECT COUNT(*) AS n FROM phones').one().n >= MAX_PHONES) return false;
    this.sql.exec('INSERT OR REPLACE INTO phones VALUES (?, ?, ?)', endpoint, JSON.stringify(times), times[0] ?? null);
    await this.plan();
    return true;
  }
  async remove(endpoint) { this.sql.exec('DELETE FROM phones WHERE endpoint = ?', endpoint); await this.plan(); }

  async plan() {
    const { t } = this.sql.exec('SELECT MIN(next) AS t FROM phones').one();
    if (t == null) await this.ctx.storage.deleteAlarm(); else await this.ctx.storage.setAlarm(Math.max(t, Date.now()));
  }

  async alarm() {
    const now = Date.now() + 500, due = [];
    for (const p of this.sql.exec('SELECT endpoint, times FROM phones WHERE next <= ?', now).toArray()) {
      const all = JSON.parse(p.times), left = all.filter(t => t > now), missed = all.filter(t => t <= now);
      // Move on before sending, so a retry can never send the same alert twice.
      this.sql.exec('UPDATE phones SET times = ?, next = ? WHERE endpoint = ?', JSON.stringify(left), left[0] ?? null, p.endpoint);
      if (missed.at(-1) > now - LATE) due.push(p.endpoint);
    }
    await this.plan();
    await Promise.all(due.map(e => this.send(e).catch(err => console.log('send failed', new URL(e).hostname, String(err)))));
  }

  async send(endpoint, again = true) {
    const { priv, pub } = await this.keys(), aud = new URL(endpoint).origin;
    const key = await crypto.subtle.importKey('jwk', priv, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const head = b64(text(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))), body = b64(text(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SITE + '/Waqtayn-Web/' })));
    const sign = b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, text(`${head}.${body}`)));
    const r = await fetch(endpoint, { method: 'POST', headers: { Authorization: `vapid t=${head}.${body}.${sign}, k=${pub}`, TTL: '900', Urgency: 'high', 'Content-Length': '0' } });
    await r.body?.cancel();
    if (r.status === 404 || r.status === 410) this.sql.exec('DELETE FROM phones WHERE endpoint = ?', endpoint); // the app was removed
    else if (r.status >= 500 && again) { await new Promise(ok => setTimeout(ok, 3000)); return this.send(endpoint, false); }
    else if (!r.ok) console.log('push refused', new URL(endpoint).hostname, r.status);
  }
}
