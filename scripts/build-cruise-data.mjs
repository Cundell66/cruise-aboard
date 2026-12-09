#!/usr/bin/env node
/**
 * Build the site's cruise snapshot from the Widgety API.
 *
 * The site used to call Widgety on every page render, capped at 10 pages, which
 * limited it to Southampton departures and a handful of ships. This script pulls
 * the full MSC catalogue once at build time and writes only the two sets the site
 * actually sells:
 *
 *   southampton  - cruise-only sailings departing Southampton
 *   flyCruises   - fly-cruise sailings departing UK/Ireland airports
 *
 * Usage:  node scripts/build-cruise-data.mjs
 * Env:    TOKEN, APPID  (or read from %LOCALAPPDATA%/hermes/.widgety.env)
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const OPERATOR = 'msc-cruises';
const PER_PAGE = 25;
const API = 'https://www.widgety.co.uk/api/cruises.json';
const UK_AIRPORTS = new Set(['MAN', 'LHR', 'LGW', 'STN', 'LTN', 'BHX', 'EDI', 'GLA', 'NCL', 'LPL', 'BRS', 'BFS', 'DUB']);
const OUT = path.join(process.cwd(), 'src', 'data', 'cruise-data.json');
const CACHE = path.join(process.cwd(), '.cache', 'widgety');

function credentials() {
  let token = process.env.TOKEN;
  let appId = process.env.APPID;
  if (token && appId) return { token, appId };
  const envPath = path.join(os.homedir(), 'AppData', 'Local', 'hermes', '.widgety.env');
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
      const [k, v] = trimmed.split('=');
      if (k.trim() === 'WIDGETY_TOKEN') token = v.trim();
      if (k.trim() === 'WIDGETY_APPID') appId = v.trim();
    }
  }
  if (!token || !appId) throw new Error('Widgety TOKEN/APPID not available');
  return { token, appId };
}

const { token, appId } = credentials();
const headers = { Accept: 'application/json;api_version=2', 'User-Agent': 'CruiseAboardSite/2.0' };

function cachePath(name) {
  return path.join(CACHE, `${name}.json`);
}

async function fetchCached(name, url, attempts = 3) {
  const file = cachePath(name);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const data = await fetchJson(url, attempts);
  fs.mkdirSync(CACHE, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data));
  return data;
}

async function fetchJson(url, attempts = 3) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      lastError = err;
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  throw lastError;
}

function cheapestAvailableFare(cruise) {
  const fares = [];
  for (const set of cruise.fare_sets ?? []) {
    for (const fare of set.fares ?? []) {
      const price = Number(fare.price);
      if (!Number.isFinite(price) || price <= 0) continue;
      fares.push({ price, available: fare.availability !== 'closed', set: set.name });
    }
  }
  if (!fares.length) return null;
  const open = fares.filter((f) => f.available);
  const pool = open.length ? open : fares;
  return { ...pool.reduce((a, b) => (b.price < a.price ? b : a)), anyAvailable: open.length > 0 };
}

function normalise(cruise) {
  const cheapest = cheapestAvailableFare(cruise);
  const cruiseOnly = Number(cruise.cruise_only_price) || 0;
  const flyPrice = Number(cruise.fly_cruise_price) || 0;
  const from = cruiseOnly > 0 ? cruiseOnly : cheapest?.price ?? 0;
  if (!from) return null;
  const start = (cruise.starts_on ?? '').slice(0, 10);
  const end = (cruise.ends_on ?? '').slice(0, 10);
  if (!start) return null;
  return {
    id: cruise.vendor_id ?? cruise.ref,
    ref: cruise.ref,
    ship: cruise.ship_title ?? '',
    shipUrl: cruise.ship ?? '',
    nights: Number(cruise.cruise_nights) || 0,
    startsOn: start,
    endsOn: end,
    fromPort: cruise.starts_at ?? '',
    ports: String(cruise.name ?? '').split(',').map((p) => p.trim()).filter(Boolean),
    airports: Array.isArray(cruise.airports) ? cruise.airports : [],
    travelType: cruise.travel_type ?? '',
    regions: Array.isArray(cruise.regions) ? cruise.regions : [],
    fromPrice: from,
    flyPrice: flyPrice || null,
    insidePrice: Number(cruise.inside_price) || null,
    balconyPrice: Number(cruise.balcony_price) || null,
    suitePrice: Number(cruise.suite_price) || null,
    available: cheapest ? cheapest.anyAvailable : true,
  };
}

async function main() {
  const first = await fetchCached('page-1', `${API}?operator=${OPERATOR}&page=1&token=${token}&app_id=${appId}`);
  const total = first.total ?? 0;
  const pages = Math.ceil(total / PER_PAGE);
  console.log(`catalogue: ${total} cruises across ${pages} pages`);

  const cruises = [...(first.cruises ?? [])];
  for (let page = 2; page <= pages; page += 1) {
    const data = await fetchCached(`page-${page}`, `${API}?operator=${OPERATOR}&page=${page}&token=${token}&app_id=${appId}`);
    cruises.push(...(data.cruises ?? []));
    if (page % 40 === 0) console.log(`  fetched page ${page}/${pages}`);
  }

  const southampton = [];
  const flyCruises = [];
  const barcelona = [];
  for (const cruise of cruises) {
    const row = normalise(cruise);
    if (!row) continue;
    // Fly-cruise prices must include flights, or the card would claim something untrue.
    if (row.travelType === 'fly cruise' && row.flyPrice && row.airports.some((a) => UK_AIRPORTS.has(String(a).toUpperCase()))) flyCruises.push(row);
    // Keep the grid browsable: drop one-night hops and 100+ night repositioning cruises.
    const saneLength = row.nights >= 2 && row.nights <= 30;
    if ((row.fromPort ?? '').startsWith('Barcelona') && row.travelType === 'cruise only' && saneLength) barcelona.push(row);
    if ((row.fromPort ?? '').startsWith('Southampton') && row.travelType === 'cruise only' && saneLength) southampton.push(row);
  }

  const shipUrls = new Map();
  [...southampton, ...flyCruises, ...barcelona].forEach((c) => {
    if (c.ship && c.shipUrl) shipUrls.set(c.ship, c.shipUrl);
  });
  const ships = Array.from(shipUrls.keys());
  const shipImages = {};
  for (const title of ships) {
    const slug = String(shipUrls.get(title)).split('/').pop()?.replace('.json', '') ?? title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    try {
      const ship = await fetchCached(`ship-${slug}`, `https://www.widgety.co.uk/api/ships/${slug}.json?token=${token}&app_id=${appId}`);
      const href = ship.cover_image_href ?? ship.profile_image_href ?? '';
      if (href) shipImages[title] = encodeURI(href).replace(/#/g, '%23');
    } catch (err) {
      console.warn(`  no ship image for ${title}: ${err.message}`);
    }
  }

  const payload = {
    generatedAt: new Date().toISOString(),
    source: 'widgety',
    counts: { catalogue: cruises.length, southampton: southampton.length, flyCruises: flyCruises.length, barcelona: barcelona.length },
    shipImages,
    southampton: southampton.sort((a, b) => a.startsOn.localeCompare(b.startsOn)),
    flyCruises: flyCruises.sort((a, b) => a.startsOn.localeCompare(b.startsOn)),
    barcelona: barcelona.sort((a, b) => a.startsOn.localeCompare(b.startsOn)),
  };

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(payload));
  const kb = (fs.statSync(OUT).size / 1024).toFixed(0);
  console.log(`wrote ${OUT} (${kb} KB)`);
  console.log(`  southampton: ${southampton.length}, fly-cruise: ${flyCruises.length}, barcelona: ${barcelona.length}, ships with images: ${Object.keys(shipImages).length}/${ships.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
