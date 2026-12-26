// Relais des salons. L'état vit en mémoire et dans le Runtime Cache, partagé entre instances ; chaque téléphone en garde une copie
// et la renvoie si l'instance a été recyclée. Ordre total sur (v, k) : le plus récent gagne.
const salles = globalThis.__salles || (globalThis.__salles = new Map());
let cache = null;
if (process.env.VERCEL) try { cache = require('@vercel/functions').getCache({ namespace: 'topla' }); } catch (e) { console.error('cache indisponible', e); }
const TTL = 12 * 3600e3, MAX = 500;
const plusRecent = (a, b) => a.v > b.v || (a.v === b.v && a.k > b.k);

module.exports = async (req, res) => {
  const rep = (code, o) => {
    res.statusCode = code;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.setHeader('cache-control', 'no-store');
    res.end(JSON.stringify({ now: Date.now(), ...o }));
  };
  if (req.method !== 'POST') return rep(200, { ok: true });
  let b;
  try { b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; } catch { return rep(400, {}); }
  if (!b || !/^[A-Z0-9]{5}$/.test(b.salle)) return rep(400, {});
  let cur = salles.get(b.salle)?.etat;
  if (cache) try { const c = await cache.get(b.salle); if (c && (!cur || plusRecent(c, cur))) cur = c; } catch (x) { console.error(x); }
  const base = b.base; // {v,k} dernier état connu du téléphone, ou null
  const e = b.etat;
  if (e) {
    if (!Number.isInteger(e.v) || typeof e.k !== 'string' || !Array.isArray(e.players) || JSON.stringify(e).length > 60000)
      return rep(400, {});
    if (cur && (!base || plusRecent(cur, base)) && cur.k !== e.k) return rep(200, { etat: cur, conflit: true });
    const t = Date.now();
    if (salles.size >= MAX) for (const [c, s] of salles) if (t - s.t > TTL || salles.size >= MAX) salles.delete(c);
    salles.set(b.salle, { etat: e, t });
    if (cache) try { await cache.set(b.salle, e, { ttl: TTL / 1000 }); } catch (x) { console.error(x); }
    return rep(200, { pris: true });
  }
  if (!cur) return rep(200, { absent: true });
  if (!base || plusRecent(cur, base)) return rep(200, { etat: cur });
  if (plusRecent(base, cur)) return rep(200, { absent: true });
  rep(200, {});
};
