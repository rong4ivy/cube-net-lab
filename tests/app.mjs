// Checks the home-screen version in a hidden Chrome window: can it be installed, does it open
// without a connection, and does it pick up a new version?   node tests/app.mjs   (Node 22+)
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';

const root = join(import.meta.dirname, '..'), chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const type = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let title = '', offline = false, slow = false;
const server = createServer(async (q, a) => {
  if (offline) return q.socket.destroy();
  if (slow) return;                                          // never answers
  const path = new URL(q.url, 'http://x').pathname.replace('/cube-net-lab/', '') || 'index.html';
  try { let body = await readFile(join(root, path)); if (title && path === 'index.html') body = String(body).replace('id="steps"', `id="steps" data-version="${title}"`); a.writeHead(200, { 'content-type': type[extname(path)] || 'text/plain' }).end(body); }
  catch { a.writeHead(404).end(); }
}).listen(0);
await new Promise(r => server.once('listening', r));
const url = `http://localhost:${server.address().port}/cube-net-lab/`, dir = await mkdtemp(join(tmpdir(), 'cube-'));
const agent = 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36';
const run = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', `--user-agent=${agent}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const limit = setTimeout(() => { console.log('FAIL  took longer than a minute'); run.kill(); process.exit(1); }, 60000);
const port = await new Promise(r => { let log = ''; run.stderr.on('data', d => { log += d; const m = log.match(/ws:\/\/[^:]+:(\d+)/); if (m) r(m[1]); }); });
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const waiting = {}; let loaded = () => {};
ws.onmessage = m => { m = JSON.parse(m.data); if (m.id) waiting[m.id]?.(m.result); if (m.method === 'Page.loadEventFired') loaded(); };
const send = (method, params = {}) => new Promise(r => { waiting[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
const js = async expression => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value;
const open = async (u = url) => { const done = new Promise(r => loaded = r); await send('Page.navigate', { url: u }); await done; };
let failed = 0; const check = (name, ok, note = '') => { if (!ok) failed++; console.log((ok ? 'ok    ' : 'FAIL  ') + name + (note ? `  (${note})` : '')); };
const works = `document.querySelectorAll('#nets button').length===11&&!!document.querySelector('#flat svg')`;

await send('Page.enable');
await open(url + '?lang=de');
await js(`navigator.serviceWorker.ready.then(async()=>{while(!navigator.serviceWorker.controller)await new Promise(r=>setTimeout(r,50))})`);
const problems = (await send('Page.getInstallabilityErrors')).installabilityErrors.map(e => e.errorId).filter(e => e !== 'in-incognito');
check('can be installed', !problems.length, problems.join());
const manifest = JSON.parse((await send('Page.getAppManifest')).data); check('app name follows the language', manifest.lang === 'de', manifest.short_name);
check('phones see the home-screen hint', await js(`!document.getElementById('install').hidden`));
title = 'second'; await open(); check('a new version shows at once', await js(`document.getElementById('steps').dataset.version`) === 'second');
offline = true; server.closeAllConnections(); await open(); check('opens offline, newest version', await js(works) && await js(`document.getElementById('steps').dataset.version`) === 'second');
await open(url + '?lang=en'); check('opens offline with a language link', await js(works) && await js('document.documentElement.lang') === 'en');
offline = false; slow = true; const t = Date.now(); await open(); check('opens on a hanging network', await js(works), Math.round((Date.now() - t) / 1000) + ' s');

clearTimeout(limit); ws.close(); run.kill(); server.closeAllConnections(); server.close(); await new Promise(r => run.once('exit', r)); await rm(dir, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
console.log(failed ? `\n${failed} failed` : '\nall passed'); process.exit(failed ? 1 : 0);
