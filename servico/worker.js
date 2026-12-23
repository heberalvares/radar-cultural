// Radar cultural: guarda as marcações e notas em um banco D1 (binding "DB").
// O código de acesso nunca chega aqui: o navegador envia só uma chave derivada dele,
// e o banco guarda apenas o resumo (SHA-256) dessa chave.
const ORIGEM = 'https://heberalvares.github.io';
const MAX_ERROS = 10, JANELA = 15 * 60 * 1000, MAX_ITENS = 500, MAX_BYTES = 300000;
const DECISOES = ['', 'vou', 'talvez', 'nao', 'fui'];

const cab = { 'Access-Control-Allow-Origin': ORIGEM, 'Vary': 'Origin', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...cab, 'Content-Type': 'application/json; charset=utf-8' } });
const resumo = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
const iso = s => typeof s === 'string' && s.length <= 30 && !isNaN(Date.parse(s));

function limpa(x) {
  if (!x || typeof x !== 'object' || !iso(x.updatedAt)) return null;
  const o = { updatedAt: new Date(Math.min(Date.parse(x.updatedAt), Date.now())).toISOString() };
  if (typeof x.follow === 'boolean') o.follow = x.follow;
  if (DECISOES.includes(x.decision)) o.decision = x.decision;
  for (const [k, n] of [['wentAt', 30], ['noteAt', 30], ['note', 5000]]) if (typeof x[k] === 'string') o[k] = x[k].slice(0, n);
  return o;
}

export default {
  async fetch(req, env) {
    if (req.headers.get('Origin') !== ORIGEM) return json({ erro: 'origem' }, 403);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cab, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' } });
    const rota = new URL(req.url).pathname;
    if (req.method !== 'POST' || !['/criar', '/sync'].includes(rota)) return json({ erro: 'rota' }, 404);
    try {
      const chave = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get('Authorization') || '')?.[1];
      if (!chave) return json({ erro: 'codigo' }, 401);

      const ip = await resumo('radar:' + (req.headers.get('CF-Connecting-IP') || '')), agora = Date.now();
      const t = await env.DB.prepare('SELECT erros, desde FROM tentativas WHERE ip = ?').bind(ip).first();
      if (t && t.erros >= MAX_ERROS && agora - t.desde < JANELA) return json({ erro: 'espera' }, 429);

      const h = await resumo(chave);
      let dono = await env.DB.prepare("SELECT valor FROM config WHERE chave = 'acesso'").first();
      if (!dono) {
        if (rota !== '/criar') return json({ erro: 'sem_codigo' }, 409);
        await env.DB.prepare("INSERT OR IGNORE INTO config (chave, valor) VALUES ('acesso', ?)").bind(h).run();
        dono = await env.DB.prepare("SELECT valor FROM config WHERE chave = 'acesso'").first();
      }
      if (dono.valor !== h) {
        await env.DB.prepare('INSERT INTO tentativas (ip, erros, desde) VALUES (?1, 1, ?2) ON CONFLICT(ip) DO UPDATE SET erros = CASE WHEN ?2 - desde < ?3 THEN erros + 1 ELSE 1 END, desde = CASE WHEN ?2 - desde < ?3 THEN desde ELSE ?2 END').bind(ip, agora, JANELA).run();
        return json({ erro: 'codigo' }, 401);
      }
      if (t) await env.DB.prepare('DELETE FROM tentativas WHERE ip = ?').bind(ip).run();
      if (rota === '/criar') return json({ ok: true });

      const txt = await req.text();
      if (txt.length > MAX_BYTES) return json({ erro: 'tamanho' }, 413);
      const c = JSON.parse(txt || '{}'), lote = [];
      const grava = env.DB.prepare('INSERT INTO marcas (id, dados, em) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET dados = ?2, em = ?3 WHERE ?3 > em');
      for (const [id, x] of Object.entries(c.items || {}).slice(0, MAX_ITENS)) {
        const o = /^[a-z0-9][\w-]{0,119}$/i.test(id) && limpa(x);
        if (o) lote.push(grava.bind(id, JSON.stringify(o), o.updatedAt));
      }
      const m = c.meta;
      if (m && typeof m.lastReview === 'string' && m.lastReview.length <= 30) {
        const v = { lastReview: m.lastReview, prevReview: typeof m.prevReview === 'string' ? m.prevReview.slice(0, 30) : null };
        lote.push(env.DB.prepare("INSERT INTO config (chave, valor) VALUES ('meta', ?1) ON CONFLICT(chave) DO UPDATE SET valor = ?1 WHERE json_extract(?1, '$.lastReview') > json_extract(valor, '$.lastReview')").bind(JSON.stringify(v)));
      }
      if (lote.length) await env.DB.batch(lote);
      const r = await env.DB.prepare('SELECT id, dados FROM marcas').all();
      const g = await env.DB.prepare("SELECT valor FROM config WHERE chave = 'meta'").first();
      return json({ items: Object.fromEntries(r.results.map(x => [x.id, JSON.parse(x.dados)])), meta: g ? JSON.parse(g.valor) : null });
    } catch (e) {
      console.error(e);
      return json({ erro: 'servidor' }, 500);
    }
  }
};
