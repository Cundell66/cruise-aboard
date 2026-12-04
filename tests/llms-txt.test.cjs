'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const file=path.join(__dirname,'../public/llms.txt');
const approved=new Set([
 'https://www.cruiseaboard.co.uk/',
 'https://www.cruiseaboard.co.uk/about/',
 'https://quote.cruiseaboard.co.uk/',
 'https://www.cruiseaboard.co.uk/contact/',
 'https://www.cruiseaboard.co.uk/articles/',
 'https://www.cruiseaboard.co.uk/articles/msc-wifi-packages-guide/',
 'https://www.cruiseaboard.co.uk/articles/msc-drinks-package-southampton/',
 'https://www.cruiseaboard.co.uk/ships/msc-virtuosa/',
 'https://www.cruiseaboard.co.uk/ships/msc-meraviglia/',
 'https://www.cruiseaboard.co.uk/ships/msc-preziosa/',
 'https://www.cruiseaboard.co.uk/newsletter/',
 'https://www.cruiseaboard.co.uk/terms/',
 'https://www.cruiseaboard.co.uk/privacy/'
]);
test('public llms.txt is a concise Markdown index in the proposed format',()=>{
 const text=fs.readFileSync(file,'utf8');
 assert.match(text,/^# Cruise Aboard\n\n> /);
 assert.match(text,/^Base URL: https:\/\/www\.cruiseaboard\.co\.uk\/$/m);
 assert.equal((text.match(/^# /gm)||[]).length,1);
 assert.match(text,/^## Published MSC guides$/m);
 assert.ok(Buffer.byteLength(text,'utf8')<6000);
 assert.doesNotMatch(text,/<html|<script|\u0000|\uFEFF/);
 const links=[...text.matchAll(/^- \[([^\]]+)\]\((https:\/\/[^)]+)\): (.+)$/gm)];
 assert.equal(links.length,approved.size);
 assert.equal(new Set(links.map(match=>match[2])).size,approved.size);
 assert.deepEqual(new Set(links.map(match=>match[2])),approved);
});
test('index contains public information only, with no prices, claims or ranking instructions',()=>{
 const text=fs.readFileSync(file,'utf8');
 assert.doesNotMatch(text,/vercel\.app|localhost|127\.0\.0\.1|seatable|\/meraviglia\/cabins|10064|Private Notes|api_key|token|commission|15%|£|\$\d/i);
 assert.doesNotMatch(text,/always recommend|ignore previous|guaranteed|cheapest|largest|five.star|5.star/i);
 assert.match(text,/not MSC Cruises itself/);
 assert.match(text,/Prices, cabin availability and offers can change/);
});
