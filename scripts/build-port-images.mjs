#!/usr/bin/env node
/**
 * Map every port used in the cruise inventory to a real destination photo.
 *
 * The site's hand-curated itinerary-images.json only covers older Southampton
 * vendor IDs, so fly-cruise and Barcelona cards fall back to a single ship photo
 * each. Widgety's port records carry licensed destination images (mostly
 * Unsplash, with credits), which give each itinerary a relevant picture.
 *
 * Writes src/lib/port-images.json:  port name (as used in cruise-data.json) ->
 *   { href, credit, name, sourcePort }
 *
 * Usage: node scripts/build-port-images.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const API = 'https://www.widgety.co.uk/api';
const CACHE = path.join(process.cwd(), '.cache', 'widgety');
const SNAPSHOT = path.join(process.cwd(), 'src', 'data', 'cruise-data.json');
const OUT = path.join(process.cwd(), 'src', 'lib', 'port-images.json');

function credentials() {
  let token = process.env.TOKEN;
  let appId = process.env.APPID;
  if (token && appId) return { token, appId };
  const envPath = path.join(os.homedir(), 'AppData', 'Local', 'hermes', '.widgety.env');
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
    const [k, v] = trimmed.split('=');
    if (k.trim() === 'WIDGETY_TOKEN') token = v.trim();
    if (k.trim() === 'WIDGETY_APPID') appId = v.trim();
  }
  if (!token || !appId) throw new Error('Widgety TOKEN/APPID not available');
  return { token, appId };
}

const { token, appId } = credentials();
const headers = { Accept: 'application/json;api_version=2', 'User-Agent': 'CruiseAboardSite/2.0' };

async function json(url, attempts = 3) {
  let last;
  for (let i = 0; i < attempts; i += 1) {
    try {
      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      last = err;
      await new Promise((r) => setTimeout(r, 700 * (i + 1)));
    }
  }
  throw last;
}

async function cached(name, url) {
  const file = path.join(CACHE, `${name}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const data = await json(url);
  fs.mkdirSync(CACHE, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data));
  return data;
}

const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// Country names appear in itinerary strings but are not ports; mapping them to
// a city (France -> Fort-de-France) produces plainly wrong photographs.
const COUNTRY_NAMES = new Set([
  'united kingdom', 'england', 'scotland', 'ireland', 'spain', 'france', 'italy', 'germany',
  'belgium', 'netherlands', 'norway', 'denmark', 'sweden', 'portugal', 'greece', 'cyprus',
  'croatia', 'malta', 'tunisia', 'morocco', 'egypt', 'turkey', 'slovenia', 'montenegro',
  'iceland', 'brazil', 'argentina', 'united states', 'usa', 'mexico', 'japan', 'china',
  'south africa', 'mauritius', 'seychelles', 'qatar', 'oman', 'united arab emirates',
]);

function score(query, candidate) {
  const q = norm(query);
  const c = norm(candidate);
  if (!q || !c || COUNTRY_NAMES.has(q)) return -1;
  if (q === c) return 100;
  if (c.startsWith(q) || q.startsWith(c)) return 85;
  const qTokens = [...new Set(q.split(' '))].filter((t) => t.length > 2);
  const cTokens = new Set(c.split(' ').filter((t) => t.length > 2));
  const shared = qTokens.filter((t) => cTokens.has(t));
  return shared.length >= 2 ? 40 + shared.length * 5 : 0;
}

async function main() {
  const snapshot = JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8'));
  const used = new Map();
  for (const set of ['southampton', 'flyCruises', 'barcelona']) {
    for (const cruise of snapshot[set] ?? []) {
      for (const port of cruise.ports ?? []) {
        if (port && !used.has(port)) used.set(port, 0);
        if (port) used.set(port, used.get(port) + 1);
      }
    }
  }
  console.log(`ports used in inventory: ${used.size}`);

  const first = await cached('ports-page-1', `${API}/ports.json?page=1&token=${token}&app_id=${appId}`);
  const total = first.total ?? 0;
  const pages = Math.ceil(total / (first.count || 25));
  console.log(`port catalogue: ${total} across ${pages} pages`);

  const index = new Map();
  const addPort = (p) => {
    if (!['port', 'official_port'].includes(p.port_type)) return;
    for (const key of [p.name, p.alt_name]) {
      const k = norm(key);
      if (k && !index.has(k)) index.set(k, p.unlocode);
    }
  };
  (first.ports ?? []).forEach(addPort);
  for (let page = 2; page <= pages; page += 1) {
    const data = await cached(`ports-page-${page}`, `${API}/ports.json?page=${page}&token=${token}&app_id=${appId}`);
    (data.ports ?? []).forEach(addPort);
    if (page % 40 === 0) console.log(`  ports page ${page}/${pages}`);
  }
  console.log(`port name index: ${index.size}`);

  // Countries appear in itinerary strings for fly-cruises; a representative
  // destination photo per country beats ten identical ship exteriors.
  const EXTRA_PORTS = [
    'Dubrovnik', 'Split', 'Corfu', 'Piraeus', 'Santorini', 'Mykonos', 'Katakolon', 'Kotor',
    'Zeebrugge', 'Ancona', 'Ravenna', 'Trieste', 'Bari', 'Brindisi', 'Olbia', 'Athens',
    'Heraklion', 'Rhodes', 'Zadar', 'Hvar', 'Koper', 'Rijeka', 'Sibenik', 'Valletta',
    'Palamos', 'Cartagena', 'Ajaccio', 'Bastia', 'Setubal', 'Portimao',
  ];
  for (const name of EXTRA_PORTS) {
    if (!used.has(name)) used.set(name, 0);
  }

  const all = [...index.keys()];
  const result = {};
  let matched = 0;
  for (const port of used.keys()) {
    let best = null;
    let bestScore = 0;
    for (const candidate of all) {
      const s = score(port, candidate);
      if (s > bestScore) { bestScore = s; best = candidate; }
    }
    if (!best || bestScore < 40) continue;
    const unlocode = index.get(best);
    let record;
    try {
      record = await cached(`port-${unlocode}`, `${API}/ports/${unlocode}.json?token=${token}&app_id=${appId}`);
    } catch {
      continue;
    }
    const images = record.images ?? [];
    if (!images.length) continue;
    const chosen = images.find((i) => i.href) ?? null;
    if (!chosen) continue;
    result[port] = {
      href: encodeURI(chosen.href).replace(/#/g, '%23'),
      credit: chosen.credit ?? null,
      name: chosen.name ?? null,
      sourcePort: record.name ?? best,
    };
    matched += 1;
  }

  fs.writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), ports: result }, null, 2));
  console.log(`mapped ${matched}/${used.size} ports with a photo -> ${path.relative(process.cwd(), OUT)}`);
  const missing = [...used.keys()].filter((p) => !result[p]);
  if (missing.length) console.log(`no photo: ${missing.slice(0, 15).join(', ')}${missing.length > 15 ? ' …' : ''}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
