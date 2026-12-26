// Partie complète à 6 téléphones (Playwright). SITE=url pour viser le site en ligne. SHOTS=dossier pour les captures. RECYCLE=1 vide le relais en route.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), { chromium, devices } = require('playwright');
const salle = require('../api/salle.js'), pub = path.join(import.meta.dirname, '../public');
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x').pathname;
  if (u === '/api/salle') { let b = ''; q.on('data', c => b += c).on('end', () => { q.body = b; salle(q, r); }); return; }
  const f = path.join(pub, u === '/' ? 'index.html' : u);
  if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)]); r.end(fs.readFileSync(f));
}).listen(0);
const url = process.env.SITE || `http://localhost:${srv.address().port}/`, nav = await chromium.launch(process.env.SITE && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}), erreurs = [];
const shot = (p, n) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/${n}.png` });
const tel = async () => { const c = await nav.newContext({ ...devices['iPhone 13'] , defaultBrowserType: undefined }); await c.route(/google|gstatic/, r => r.abort()); const p = await c.newPage(); p.on('pageerror', e => erreurs.push(e.message)); p.on('dialog', d => d.accept()); return p; };
const P = await Promise.all(Array.from({ length: 6 }, tel)), noms = ['Ana', 'Bob', 'Cléo', 'Dan', 'Eva', 'Félix'];
await P[0].goto(url); await shot(P[0], '1-accueil');
await P[0].fill('#nom', noms[0]); await P[0].click('form .b');
await P[0].waitForSelector('text=Salon'); const lien = P[0].url();
await Promise.all(P.slice(1).map(async (p, i) => { await p.goto(lien); await p.fill('#nom', noms[i + 1]); await p.click('form .b'); }));
await P[0].waitForFunction(() => document.querySelectorAll('.j').length === 6);
await P[1].click('[data-a=perso]'); await P[1].fill('#dval', '<b>Notre blague</b>'); await P[1].click('#dform [type=submit]'); await P[1].click('#dfermer');
await P[0].waitForSelector('text=cartes (1)'); await P[0].click('[data-a=n][data-v="20"]'); await P[0].click('[data-a=sec][data-v="30"]'); await shot(P[0], '2-salon');
await P[0].click('[data-a=lancer]');
let tours = 0, chronoTeste = false;
while (tours < 80) {
  const ph = () => P[0].evaluate(s => JSON.parse(localStorage['topla.etat.' + s]).phase, new URL(lien).searchParams.get('s'));
  if (await P[0].locator("text=Rejouer avec").count()) break;
  if (await P[0].locator('[data-a=suite]').count()) { await shot(P[0], '6-manche'); await P[0].click('[data-a=suite]'); await P[0].waitForTimeout(1200); continue; }
  let j; for (const p of P) if (await p.locator('[data-a=go]').count()) j = p;
  if (!j) { await P[0].waitForTimeout(200); continue; }
  if (!tours) { await P[0].waitForTimeout(1200); await shot(j, '3-pret'); }
  await j.click('[data-a=go]'); tours++;
  if (!chronoTeste) { // fin au chrono, avec relais vidé pendant le tour
    chronoTeste = true; await j.click('[data-a=trouve]'); await j.waitForTimeout(400); await j.click('[data-a=passer]');
    if (!process.env.SITE) globalThis.__salles.clear(); await j.waitForTimeout(8000);
    const autre = P.find(p => p !== j); assert(await autre.locator('text=1 trouvée').count(), 'suivi en direct'); await shot(j, '4-carte'); await shot(autre, '5-spectateur');
    const a = +await j.locator('.chrono').innerText(), b = +await autre.locator('.chrono').innerText(); assert(Math.abs(a - b) <= 1, `chronos ${a}/${b}`);
    await j.waitForSelector('[data-a=valider]', { timeout: 32000 }); await shot(j, '5-bilan');
  } else {
    for (let i = 0; i < 9 && await j.locator('[data-a=trouve]').count(); i++) { await j.click('[data-a=trouve]').catch(() => {}); await j.waitForTimeout(370); }
    if (await j.locator('[data-a=trouve]').count()) await j.evaluate(() => { const n = Date.now; Date.now = () => n() + 60000; setTimeout(() => Date.now = n, 300); });
    await j.waitForSelector('[data-a=valider]');
  }
  await j.click('[data-a=valider]'); await P[0].waitForTimeout(1300);
}
await shot(P[0], '7-fin');
const tot = await P[0].$$eval('tbody tr', r => r.map(x => [...x.cells].slice(1).map(c => +c.textContent)));
for (let m = 0; m < 3; m++) assert.equal(tot.reduce((a, l) => a + l[m], 0), 20, 'toutes les cartes comptées en manche ' + (m + 1));
await P[0].waitForTimeout(1200); for (const p of P) assert(await p.locator('text=Rejouer avec').count(), 'fin visible partout');
await P[2].click('[data-a=salon]'); await P[0].waitForSelector('[data-a=lancer]:not([disabled])');
assert.deepEqual(erreurs, []); console.log('OK', tours, 'tours', JSON.stringify(tot));
await nav.close(); srv.close();
