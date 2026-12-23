// Radar cultural: guarda as marcações e notas de cada perfil em um banco D1 (binding "DB").
// Cada pessoa tem um perfil próprio. Criar perfil exige um convite, que só o dono gera.
// O código de acesso nunca chega aqui: o navegador envia só uma chave derivada dele,
// e o banco guarda apenas o resumo (SHA-256) dessa chave.
const ORIGEM = 'https://heberalvares.github.io';
const MAX_ERROS = 10, JANELA = 15 * 60 * 1000, MAX_ITENS = 500, MAX_BYTES = 300000;
const CONVITE_USOS = 20, CONVITE_DIAS = 30, RECUPERA_HORAS = 24;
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

/* igual ao nomeId() da página: "José  Silva" e "jose silva" são o mesmo nome */
const nomeId = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
const publico = p => ({ id: p.id, nome: p.nome, dono: !!p.dono, ...('reserva' in p && { reserva: !!p.reserva }) });

async function criar(env, h, c) {
  const nome = typeof c.nome === 'string' ? c.nome.normalize('NFC').trim().replace(/\s+/g, ' ') : '', nid = nomeId(nome);
  if (nome.length > 30 || !/^[a-z0-9][a-z0-9 ._-]{1,29}$/.test(nid)) return json({ erro: 'nome_invalido' }, 400);
  /* repetir o mesmo pedido (internet caiu na volta) não dá erro nem gasta outro convite */
  const ja = await env.DB.prepare('SELECT id, nome, dono FROM perfis WHERE acesso = ?1 AND nome_id = ?2').bind(h, nid).first();
  if (ja) return json({ perfil: publico(ja) });
  const cv = await resumo('convite:' + (typeof c.convite === 'string' ? c.convite : '')), agora = Date.now();
  const vale = await env.DB.prepare('SELECT 1 AS ok FROM convites WHERE resumo = ?1 AND usos < maximo AND ate > ?2').bind(cv, agora).first();
  if (!vale) return null;
  if (await env.DB.prepare('SELECT 1 AS ok FROM perfis WHERE nome_id = ?').bind(nid).first()) return json({ erro: 'nome' }, 409);
  const id = crypto.randomUUID();
  /* os dois comandos valem juntos: o convite só é gasto se o perfil nascer */
  try {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO perfis (id, nome, nome_id, acesso, dono, criado) SELECT ?1, ?2, ?3, ?4, 0, ?5 WHERE EXISTS (SELECT 1 FROM convites WHERE resumo = ?6 AND usos < maximo AND ate > ?7)').bind(id, nome, nid, h, new Date(agora).toISOString(), cv, agora),
      env.DB.prepare('UPDATE convites SET usos = usos + 1 WHERE resumo = ?1 AND EXISTS (SELECT 1 FROM perfis WHERE id = ?2)').bind(cv, id)
    ]);
  } catch (e) {
    if (/UNIQUE/i.test(String(e))) return json({ erro: 'nome' }, 409);
    throw e;
  }
  const p = await env.DB.prepare('SELECT id, nome, dono FROM perfis WHERE id = ?').bind(id).first();
  return p ? json({ perfil: publico(p) }) : null;
}

const sorteia = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');

/* quem está conectado troca o próprio código; os outros aparelhos dele precisam entrar de novo */
async function trocar(env, p, c) {
  if (!/^[0-9a-f]{64}$/.test(c.nova || '')) return json({ erro: 'codigo_novo' }, 400);
  await env.DB.batch([
    env.DB.prepare('UPDATE perfis SET acesso = ?1 WHERE id = ?2').bind(await resumo(c.nova), p.id),
    env.DB.prepare('DELETE FROM recuperacoes WHERE perfil = ?').bind(p.id)
  ]);
  return json({ perfil: publico(p) });
}

async function amigos(env) {
  const r = await env.DB.prepare('SELECT id, nome FROM perfis WHERE dono = 0 ORDER BY nome_id').all();
  return json({ perfis: r.results });
}

async function recuperar(env, c) {
  const p = await env.DB.prepare('SELECT id, nome FROM perfis WHERE id = ? AND dono = 0').bind(String(c.perfil || '')).first();
  if (!p) return json({ erro: 'perfil' }, 404);
  const token = sorteia(), ate = Date.now() + RECUPERA_HORAS * 36e5;
  await env.DB.prepare('INSERT INTO recuperacoes (perfil, resumo, ate) VALUES (?1, ?2, ?3) ON CONFLICT(perfil) DO UPDATE SET resumo = ?2, ate = ?3').bind(p.id, await resumo('recuperar:' + token), ate).run();
  return json({ token, nome: p.nome, ate: new Date(ate).toISOString() });
}

/* 20 letras e números, sem os que se confundem (0/O, 1/I/L) */
async function reservar(env, p) {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let r = '';
  while (r.length < 20) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < 248 && r.length < 20) r += abc[b % 31];
  await env.DB.prepare('INSERT INTO reservas (perfil, resumo, criado) VALUES (?1, ?2, ?3) ON CONFLICT(perfil) DO UPDATE SET resumo = ?2, criado = ?3').bind(p.id, await resumo('reserva:' + r), new Date().toISOString()).run();
  return json({ reserva: r.match(/.{5}/g).join('-') });
}

async function usarReserva(env, h, nid, texto) {
  const rs = await resumo('reserva:' + texto.toUpperCase().replace(/[^A-Z0-9]/g, ''));
  const p = await env.DB.prepare('SELECT p.id, p.nome, p.dono FROM reservas r JOIN perfis p ON p.id = r.perfil WHERE r.resumo = ?1 AND p.nome_id = ?2').bind(rs, nid).first();
  if (!p) return null;
  await env.DB.batch([
    env.DB.prepare('UPDATE perfis SET acesso = ?1 WHERE id = ?2 AND EXISTS (SELECT 1 FROM reservas WHERE perfil = ?2 AND resumo = ?3)').bind(h, p.id, rs),
    env.DB.prepare('DELETE FROM reservas WHERE perfil = ?1 AND resumo = ?2').bind(p.id, rs),
    env.DB.prepare('DELETE FROM recuperacoes WHERE perfil = ?').bind(p.id)
  ]);
  const ok = await env.DB.prepare('SELECT 1 AS ok FROM perfis WHERE id = ?1 AND acesso = ?2').bind(p.id, h).first();
  return ok ? json({ perfil: publico({ ...p, reserva: 0 }) }) : null;
}

/* o nome entra na conta da chave, então precisa ser o do perfil dono do link */
async function redefinir(env, h, c) {
  const nid = nomeId(typeof c.nome === 'string' ? c.nome : ''), agora = Date.now();
  const ja = await env.DB.prepare('SELECT id, nome, dono FROM perfis WHERE acesso = ?1 AND nome_id = ?2').bind(h, nid).first();
  if (ja) return json({ perfil: publico(ja) });
  if (typeof c.reserva === 'string') return usarReserva(env, h, nid, c.reserva);
  const rs = await resumo('recuperar:' + (typeof c.token === 'string' ? c.token : ''));
  const p = await env.DB.prepare('SELECT p.id, p.nome, p.dono FROM recuperacoes r JOIN perfis p ON p.id = r.perfil WHERE r.resumo = ?1 AND r.ate > ?2 AND p.nome_id = ?3').bind(rs, agora, nid).first();
  if (!p) return null;
  await env.DB.batch([
    env.DB.prepare('UPDATE perfis SET acesso = ?1 WHERE id = ?2 AND EXISTS (SELECT 1 FROM recuperacoes WHERE perfil = ?2 AND resumo = ?3 AND ate > ?4)').bind(h, p.id, rs, agora),
    env.DB.prepare('DELETE FROM recuperacoes WHERE perfil = ?1 AND resumo = ?2').bind(p.id, rs)
  ]);
  /* dois pedidos ao mesmo tempo: só o primeiro vale */
  const ok = await env.DB.prepare('SELECT 1 AS ok FROM perfis WHERE id = ?1 AND acesso = ?2').bind(p.id, h).first();
  return ok ? json({ perfil: publico(p) }) : null;
}

async function convidar(env) {
  const token = sorteia();
  const ate = Date.now() + CONVITE_DIAS * 864e5;
  await env.DB.prepare('INSERT INTO convites (id, resumo, usos, maximo, ate) VALUES (1, ?1, 0, ?2, ?3) ON CONFLICT(id) DO UPDATE SET resumo = ?1, usos = 0, maximo = ?2, ate = ?3').bind(await resumo('convite:' + token), CONVITE_USOS, ate).run();
  return json({ convite: token, maximo: CONVITE_USOS, ate: new Date(ate).toISOString() });
}

async function sincronizar(env, p, c) {
  const lote = [];
  const grava = env.DB.prepare('INSERT INTO marcas_perfil (perfil, id, dados, em) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(perfil, id) DO UPDATE SET dados = ?3, em = ?4 WHERE ?4 > em');
  for (const [id, x] of Object.entries(c.items || {}).slice(0, MAX_ITENS)) {
    const o = /^[a-z0-9][\w-]{0,119}$/i.test(id) && limpa(x);
    if (o) lote.push(grava.bind(p.id, id, JSON.stringify(o), o.updatedAt));
  }
  const m = c.meta;
  if (m && typeof m.lastReview === 'string' && m.lastReview.length <= 30) {
    const v = { lastReview: m.lastReview, prevReview: typeof m.prevReview === 'string' ? m.prevReview.slice(0, 30) : null };
    lote.push(env.DB.prepare("UPDATE perfis SET meta = ?1 WHERE id = ?2 AND (meta IS NULL OR json_extract(?1, '$.lastReview') > json_extract(meta, '$.lastReview'))").bind(JSON.stringify(v), p.id));
  }
  if (lote.length) await env.DB.batch(lote);
  const r = await env.DB.prepare('SELECT id, dados FROM marcas_perfil WHERE perfil = ?').bind(p.id).all();
  const g = await env.DB.prepare('SELECT meta FROM perfis WHERE id = ?').bind(p.id).first();
  return json({ perfil: publico(p), items: Object.fromEntries(r.results.map(x => [x.id, JSON.parse(x.dados)])), meta: g?.meta ? JSON.parse(g.meta) : null });
}

export default {
  async fetch(req, env) {
    if (req.headers.get('Origin') !== ORIGEM) return json({ erro: 'origem' }, 403);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cab, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' } });
    const rota = new URL(req.url).pathname;
    if (req.method !== 'POST' || !['/criar', '/sync', '/convite', '/trocar', '/amigos', '/recuperar', '/redefinir', '/reserva'].includes(rota)) return json({ erro: 'rota' }, 404);
    try {
      const chave = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get('Authorization') || '')?.[1];
      if (!chave) return json({ erro: 'codigo' }, 401);
      if (+(req.headers.get('Content-Length') || 0) > MAX_BYTES) return json({ erro: 'tamanho' }, 413);

      const ip = await resumo('radar:' + (req.headers.get('CF-Connecting-IP') || '')), agora = Date.now();
      const t = await env.DB.prepare('SELECT erros, desde FROM tentativas WHERE ip = ?').bind(ip).first();
      if (t && t.erros >= MAX_ERROS && agora - t.desde < JANELA) return json({ erro: 'espera' }, 429);
      const falhou = async erro => {
        await env.DB.prepare('INSERT INTO tentativas (ip, erros, desde) VALUES (?1, 1, ?2) ON CONFLICT(ip) DO UPDATE SET erros = CASE WHEN ?2 - desde < ?3 THEN erros + 1 ELSE 1 END, desde = CASE WHEN ?2 - desde < ?3 THEN desde ELSE ?2 END').bind(ip, agora, JANELA).run();
        return json({ erro }, erro === 'codigo' ? 401 : 403);
      };

      const h = await resumo(chave), txt = await req.text();
      if (txt.length > MAX_BYTES) return json({ erro: 'tamanho' }, 413);
      const c = JSON.parse(txt || '{}') || {};
      if (rota === '/criar') return await criar(env, h, c) || await falhou('convite');
      if (rota === '/redefinir') return await redefinir(env, h, c) || await falhou('link');

      const p = await env.DB.prepare('SELECT id, nome, dono, EXISTS (SELECT 1 FROM reservas r WHERE r.perfil = perfis.id) AS reserva FROM perfis WHERE acesso = ?').bind(h).first();
      if (!p) return await falhou('codigo');
      if (t) await env.DB.prepare('DELETE FROM tentativas WHERE ip = ?').bind(ip).run();
      if (rota === '/trocar') return await trocar(env, p, c);
      if (rota === '/reserva') return await reservar(env, p);
      if (rota !== '/sync') {
        if (!p.dono) return json({ erro: 'dono' }, 403);
        return rota === '/convite' ? await convidar(env) : rota === '/amigos' ? await amigos(env) : await recuperar(env, c);
      }
      return await sincronizar(env, p, c);
    } catch (e) {
      console.error(e);
      return json({ erro: 'servidor' }, 500);
    }
  }
};
