#!/usr/bin/env node

// Measure how much data it would take to load the full transaction history
// into the browser. Fetches transactions one year at a time (the same `where`
// date-range query the app uses) going back from now, and reports per year:
// count, raw JSON bytes, gzipped bytes and request time.
//
// Usage:
//   export env=prod # or env=dev
//   ./bin/measure_history_size.js
//   ./bin/measure_history_size.js --list tri --stop-after-empty 2 --json

import 'dotenv/config';
import { gzipSync } from 'node:zlib';
import { program } from 'commander';
import { stringify } from 'qs';
import { getToken } from '@tridnguyen/auth/server.js';

program
  .option('--list <name>', 'ledge list name', 'tri')
  .option(
    '--stop-after-empty <number>',
    'stop after this many consecutive years with no transactions',
    '2'
  )
  .option('--earliest-year <year>', 'do not go back further than this year')
  .option('--json', 'print results as JSON');
program.parse();

const options = program.opts();

const LISTS_URLS = {
  dev: 'http://localhost:13050',
  prod: 'https://lists.cloud.tridnguyen.com'
};
const baseUrl = LISTS_URLS[process.env.env];
if (!baseUrl) {
  throw new Error("Set env to 'dev' or 'prod'");
}

const token = await getToken({
  clientId: process.env.AUTH0_CLIENT_ID,
  clientSecret: process.env.AUTH0_CLIENT_SECRET,
  audience: 'https://lists.cloud.tridnguyen.com'
});

async function fetchYear(year) {
  const query = stringify({
    where: [
      {
        field: 'date',
        op: '>=',
        value: new Date(Date.UTC(year, 0, 1)).toISOString()
      },
      {
        field: 'date',
        op: '<',
        value: new Date(Date.UTC(year + 1, 0, 1)).toISOString()
      }
    ]
  });
  const started = performance.now();
  const res = await fetch(`${baseUrl}/ledge/${options.list}/items?${query}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Accept-Encoding': 'gzip, br'
    }
  });
  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText} fetching ${year}`);
  }
  const text = await res.text();
  const ms = Math.round(performance.now() - started);
  const items = JSON.parse(text);
  return {
    year,
    count: items.length,
    rawBytes: Buffer.byteLength(text),
    gzipBytes: gzipSync(text).length,
    // what the server actually sent over the wire, if it compresses
    contentEncoding: res.headers.get('content-encoding') || 'none',
    ms
  };
}

const results = [];
const stopAfterEmpty = Number(options.stopAfterEmpty);
const earliestYear = options.earliestYear ? Number(options.earliestYear) : 0;
let emptyStreak = 0;
for (
  let year = new Date().getUTCFullYear();
  year >= earliestYear && emptyStreak < stopAfterEmpty;
  year--
) {
  const result = await fetchYear(year);
  results.push(result);
  emptyStreak = result.count ? 0 : emptyStreak + 1;
  if (!options.json) {
    process.stderr.write(`fetched ${year}: ${result.count} items\n`);
  }
}

const withData = results.filter((r) => r.count);
const total = withData.reduce(
  (sum, r) => ({
    count: sum.count + r.count,
    rawBytes: sum.rawBytes + r.rawBytes,
    gzipBytes: sum.gzipBytes + r.gzipBytes,
    ms: sum.ms + r.ms
  }),
  { count: 0, rawBytes: 0, gzipBytes: 0, ms: 0 }
);

if (options.json) {
  console.log(JSON.stringify({ years: withData, total }, null, 2));
} else {
  const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
  console.table(
    [...withData, { year: 'total', ...total }].map((r) => ({
      year: r.year,
      count: r.count,
      raw: kb(r.rawBytes),
      gzip: kb(r.gzipBytes),
      'bytes/item': r.count ? Math.round(r.rawBytes / r.count) : 0,
      ms: r.ms,
      encoding: r.contentEncoding ?? ''
    }))
  );
}
