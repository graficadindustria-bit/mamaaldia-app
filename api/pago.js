// Pago con QR de Mamá al Día: la mamá avisa que pagó y el dueño lo aprueba con un toque.
// La aprobación se hace desde la página central de pagos (espacio-al-dia.vercel.app/pro-admin.html),
// que llama aquí con la misma clave de dueño (variable CLAVE_PRO o EAD_CLAVE_PRO en Vercel).
// POST {modo:'precio', dispositivo}                                  -> { mes, anio, fundadora }
// POST {modo:'solicitar', dispositivo, periodo:'mes'|'anio', nombre, codigo} -> { id, monto }
// POST {modo:'estado', id, dispositivo}                              -> { aprobada, codigo, vence }   (lo consulta el celular)
// POST {modo:'solicitudes', clave}                                   -> { solicitudes: [...] }
// POST {modo:'aprobar', clave, id}                                   -> { codigo, vence, sol }
// Mamás fundadoras: las primeras 100 que pagan tienen Bs 19 al mes (Bs 190 al año) para siempre.
const crypto = require('crypto');
const { tipoDe, crearPro } = require('./_codigos');
function env(fin) { const k = Object.keys(process.env).find(n => n.endsWith(fin) && process.env[n]); return k ? process.env[k] : ''; }
const RURL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || env('_KV_REST_API_URL') || env('_REST_API_URL');
const RTOK = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || env('_KV_REST_API_TOKEN') || env('_REST_API_TOKEN');
const PRE = 'mad:';
const FUNDADORAS = 100, PRECIO = { mes: 29, anio: 249 }, PRECIO_F = { mes: 19, anio: 190 };
async function redis(cmds) {
  cmds = cmds.map(c => c.length > 1 ? [c[0], PRE + c[1]].concat(c.slice(2)) : c);
  const r = await fetch(RURL.replace(/\/$/, '') + '/pipeline', { method: 'POST', headers: { authorization: 'Bearer ' + RTOK, 'content-type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('redis ' + r.status);
  return (await r.json()).map(x => x.result);
}
function claveDueno() { return process.env.CLAVE_PRO || process.env.EAD_CLAVE_PRO || ''; }
function claveOk(c) {
  const k = claveDueno(); if (!k || !c) return false;
  const a = Buffer.from(String(c)), b = Buffer.from(k);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const B32 = 'abcdefghjkmnpqrstuvwxyz23456789';
function nuevoId() { const b = crypto.randomBytes(10); let s = ''; for (let i = 0; i < 10; i++) s += B32[b[i] % B32.length]; return s; }
const limpioId = x => String(x || '').replace(/[^a-z0-9]/g, '').slice(0, 12);
const dispDe = x => /^[a-z0-9]{12,40}$/i.test(String(x || '')) ? crypto.createHash('sha256').update('disp:' + x).digest('hex').slice(0, 24) : '';
function hoyBolivia() { return new Date(Date.now() - 4 * 3600e3).toISOString().slice(0, 10); }
function cuerpo(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  if (typeof req.body === 'string') { try { return Promise.resolve(JSON.parse(req.body)); } catch (e) { return Promise.resolve({}); } }
  return new Promise(res => { let s = ''; req.on('data', c => { s += c; if (s.length > 1e5) req.destroy(); }); req.on('end', () => { try { res(JSON.parse(s || '{}')); } catch (e) { res({}); } }); });
}
function json(res, code, obj) { res.statusCode = code; res.setHeader('content-type', 'application/json; charset=utf-8'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(obj)); }
async function esFundadora(dh) {
  const [ya, n] = await redis([['SISMEMBER', 'fundadoras', dh || '-'], ['SCARD', 'fundadoras']]);
  return !!ya || +n < FUNDADORAS;
}

module.exports = async (req, res) => {
  // La página central de pagos vive en otro dominio: se permite llamarla desde ahí.
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-headers', 'content-type');
  res.setHeader('access-control-allow-methods', 'POST, OPTIONS');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  try {
    if (req.method !== 'POST') return json(res, 405, { error: 'solo POST' });
    if (!RURL || !RTOK) return json(res, 503, { error: 'Falta conectar Upstash Redis en Vercel' });
    const b = await cuerpo(req);
    if (b.modo === 'precio' || b.modo === 'solicitar') {
      const dh = dispDe(b.dispositivo); if (!dh) return json(res, 400, { error: 'dispositivo' });
      const fundadora = await esFundadora(dh), pr = fundadora ? PRECIO_F : PRECIO;
      if (b.modo === 'precio') return json(res, 200, Object.assign({ fundadora }, pr));
      const [n] = await redis([['INCR', 'pago-n:' + dh + ':' + hoyBolivia()], ['EXPIRE', 'pago-n:' + dh + ':' + hoyBolivia(), 86400]]);
      if (n > 6) return json(res, 429, { error: 'Demasiados avisos hoy' });
      const periodo = b.periodo === 'anio' ? 'anio' : 'mes', id = nuevoId();
      // Si ya tiene Pro vigente, al aprobar se suma el tiempo al que le queda.
      const ant = b.codigo ? tipoDe(b.codigo) : null, vence = ant && ant.tipo === 'pro' && ant.vence ? ant.vence : '';
      const sol = { app: 'mamaaldia', periodo, monto: pr[periodo], fundadora, nombre: String(b.nombre || '').slice(0, 60), vence, disp: dh, creado: Date.now() };
      await redis([['SET', 'pagosol:' + id, JSON.stringify(sol), 'EX', 60 * 86400], ['LPUSH', 'pagosols', id], ['LTRIM', 'pagosols', 0, 199]]);
      return json(res, 200, { id, monto: sol.monto });
    }
    if (b.modo === 'estado') {
      const [raw] = await redis([['GET', 'pagosol:' + limpioId(b.id)]]);
      if (!raw) return json(res, 404, { error: 'no existe' });
      const sol = JSON.parse(raw);
      if (sol.disp && sol.disp !== dispDe(b.dispositivo)) return json(res, 404, { error: 'no existe' });
      return json(res, 200, sol.aprobada ? { aprobada: true, codigo: sol.codigo, vence: sol.nuevoVence } : { aprobada: false });
    }
    if (b.modo === 'solicitudes' || b.modo === 'aprobar') {
      if (!claveDueno()) return json(res, 501, { error: 'Falta la variable EAD_CLAVE_PRO en Vercel de Mamá al Día' });
      if (!claveOk(b.clave)) return json(res, 401, { error: 'Clave incorrecta' });
      const sinSecreto = s => Object.assign({}, s, { codigo: undefined, disp: undefined });
      if (b.modo === 'solicitudes') {
        const ids = (await redis([['LRANGE', 'pagosols', 0, 49]]))[0] || [];
        if (!ids.length) return json(res, 200, { solicitudes: [] });
        const vals = await redis(ids.map(i => ['GET', 'pagosol:' + i]));
        return json(res, 200, { solicitudes: vals.map((v, i) => v ? Object.assign({ id: ids[i] }, sinSecreto(JSON.parse(v))) : null).filter(Boolean) });
      }
      const id = limpioId(b.id);
      const [raw] = await redis([['GET', 'pagosol:' + id]]);
      if (!raw) return json(res, 404, { error: 'Esa solicitud no existe o ya venció' });
      const sol = JSON.parse(raw);
      if (sol.aprobada) return json(res, 409, { error: 'Esa solicitud ya se aprobó', sol: sinSecreto(sol) });
      const hoy = hoyBolivia(), base = sol.vence && sol.vence >= hoy ? sol.vence : hoy;
      const fin = new Date(base + 'T12:00:00Z'); fin.setUTCMonth(fin.getUTCMonth() + (sol.periodo === 'anio' ? 12 : 1));
      const dias = Math.round((fin - new Date(hoy + 'T12:00:00Z')) / 864e5);
      const n = crearPro(dias);
      if (!n) return json(res, 503, { error: 'Falta la variable PRO_SECRETO o GEMINI_API_KEY en Vercel de Mamá al Día' });
      Object.assign(sol, { aprobada: Date.now(), codigo: n.codigo, nuevoVence: n.vence });
      await redis([['SET', 'pagosol:' + id, JSON.stringify(sol), 'EX', 60 * 86400]].concat(sol.fundadora && sol.disp ? [['SADD', 'fundadoras', sol.disp]] : []));
      return json(res, 200, { codigo: n.codigo, vence: n.vence, sol: Object.assign({ id }, sinSecreto(sol)) });
    }
    return json(res, 400, { error: 'modo desconocido' });
  } catch (e) { return json(res, 500, { error: String(e.message || e) }); }
};
