#!/usr/bin/env node
// Local verification server for the gated $149 sizing order path.
// It serves the real sizing page and replaces only the checkout configuration
// with a local test-mode checkout. It never calls Stripe and never moves money.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { orderReferenceFor, recordFromParams } from '../data-portal/src/sizing-intake-core.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT || 8787);
const INTAKE_FILE = process.env.SIZING_TEST_INTAKE || path.join(os.tmpdir(), 'signalfeed-sizing-intake.jsonl');
const CONFIG = {
  checkout_url: '/sizing-test-checkout.html',
  mode: 'test',
  intake_url: '/api/sizing-intake'
};
const QUALIFIED = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/sizing-qualified.json'), 'utf8'));
const CITY_BY_SLUG = new Map((QUALIFIED.cities || []).map(city => [city.slug, city]));
const PENDING = new Map();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf'
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
}

function send(res, status, body, type = 'text/plain; charset=utf-8', extra = {}) {
  const data = Buffer.from(body, 'utf8');
  res.writeHead(status, {
    'content-type': type,
    'content-length': data.byteLength,
    'cache-control': 'no-store',
    'x-robots-tag': 'noindex, nofollow',
    ...extra
  });
  res.end(data);
}

function json(res, status, body) {
  send(res, status, JSON.stringify(body), 'application/json; charset=utf-8');
}

function redirect(res, location) {
  res.writeHead(303, { location, 'cache-control': 'no-store' });
  res.end();
}

function safeFile(pathname) {
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return null; }
  if (decoded.includes('\0')) return null;
  const file = path.resolve(ROOT, '.' + decoded);
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return null;
  return file;
}

function intakeRecords() {
  try {
    return fs.readFileSync(INTAKE_FILE, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line));
  } catch {
    return [];
  }
}

function testCheckoutPage(city, sessionId) {
  const orderReference = orderReferenceFor(sessionId);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Test checkout — PDF backlog sizing — $149</title>
<style>
:root{color-scheme:light}*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;background:#f3f2ed;color:#1d2927}
.testbar{background:#fff3cd;border-bottom:1px solid #d8b95b;padding:10px 18px;text-align:center;font-weight:700;font-size:14px;letter-spacing:.04em}
main{max-width:680px;margin:0 auto;padding:36px 20px 60px}.card{background:#fff;border:1px solid #d7dedb;border-radius:14px;padding:30px;box-shadow:0 12px 30px rgba(20,40,35,.06)}
.eyebrow{margin:0 0 10px;color:#526a66;text-transform:uppercase;letter-spacing:.12em;font-size:12px;font-weight:700}h1{margin:0 0 10px;font-size:30px;line-height:1.15}
.amount{font-size:42px;font-weight:800;margin:18px 0 2px}.muted{color:#5d6d69}.desc{line-height:1.55;margin:18px 0}
table{width:100%;border-collapse:collapse;margin:20px 0;font-size:14px}th,td{text-align:left;padding:9px 0;border-bottom:1px solid #e5eae8;vertical-align:top}th{width:38%;color:#5d6d69;font-weight:600}
button{width:100%;margin-top:10px;border:0;border-radius:8px;background:#185a83;color:#fff;padding:14px 18px;font-size:17px;font-weight:700;cursor:pointer}button:hover{background:#124766}
.note{font-size:13px;color:#5d6d69;margin-top:16px;line-height:1.45}a{color:#185a83}
</style>
</head>
<body>
<div class="testbar">TEST MODE — no card will be charged</div>
<main><section class="card">
<p class="eyebrow">SignalFeed.dev · Stripe test-mode substitute</p>
<h1>PDF backlog sizing</h1>
<p class="muted">One US entity website · 3 business days · one-time payment</p>
<p class="amount">$149.00 <span style="font-size:16px;font-weight:600">USD</span></p>
<p class="desc"><strong>Scope:</strong> one US city, county, school district or public agency website. The crawl must be successful, find 20 or more PDFs, and the entity must have a role address on its own domain. You receive an Excel workbook with Summary, Page-count mix, Folders, Documents and README, delivered by email within 3 business days.</p>
<p class="desc"><strong>Credit:</strong> the $149 is credited toward the $1,495 PDF backlog inventory and priority plan. One-time USD. No subscription.</p>
<table>
<tr><th>City</th><td>${escapeHtml(city.city)}</td></tr>
<tr><th>Session</th><td><code>${escapeHtml(sessionId)}</code></td></tr>
<tr><th>Order reference</th><td><code>${escapeHtml(orderReference)}</code></td></tr>
<tr><th>Payment</th><td>$149.00 USD, one-time</td></tr>
<tr><th>Mode</th><td>Test mode; no real card is charged</td></tr>
</table>
<form method="post" action="/sizing-test-checkout/pay">
<input type="hidden" name="city" value="${escapeHtml(city.slug)}">
<input type="hidden" name="session_id" value="${escapeHtml(sessionId)}">
<button type="submit">Pay $149.00 (test)</button>
</form>
<p class="note">This is a local test page, not Stripe. It verifies the gated order path and the intake record. The production page uses the same path with a real Stripe $149 payment link in <code>data/sizing-checkout.json</code>.</p>
</section></main>
</body>
</html>`;
}

function testSessionId() {
  return `cs_test_${crypto.randomBytes(18).toString('hex')}`;
}

async function readForm(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 16_384) throw new Error('Form too large');
  }
  return new URLSearchParams(body);
}

function serveStatic(req, res, pathname) {
  let file = safeFile(pathname === '/' ? '/index.html' : pathname);
  if (!file) return send(res, 400, 'Bad path');
  if (file.endsWith(path.sep)) file = path.join(file, 'index.html');
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile()) return send(res, 404, 'Not found');
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const data = fs.readFileSync(file);
    res.writeHead(200, {
      'content-type': type,
      'content-length': data.byteLength,
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, nofollow'
    });
    if (req.method === 'HEAD') res.end(); else res.end(data);
  } catch {
    send(res, 404, 'Not found');
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || `${HOST}:${PORT}`}`);
  const pathname = url.pathname;

  if (req.method === 'GET' && pathname === '/data/sizing-checkout.json') {
    return json(res, 200, CONFIG);
  }

  if (req.method === 'GET' && pathname === '/sizing-test-checkout.html') {
    const slug = (url.searchParams.get('client_reference_id') || url.searchParams.get('city') || '').trim().toLowerCase();
    const city = CITY_BY_SLUG.get(slug);
    if (!city) return send(res, 403, 'This test checkout is only for a qualified city.');
    const sessionId = testSessionId();
    PENDING.set(sessionId, { city: city.slug, created: Date.now() });
    return send(res, 200, testCheckoutPage(city, sessionId), 'text/html; charset=utf-8');
  }

  if (req.method === 'POST' && pathname === '/sizing-test-checkout/pay') {
    let form;
    try { form = await readForm(req); } catch { return send(res, 400, 'Bad form'); }
    const sessionId = (form.get('session_id') || '').trim();
    const slug = (form.get('city') || '').trim().toLowerCase();
    const city = CITY_BY_SLUG.get(slug);
    const pending = PENDING.get(sessionId);
    if (!city || !pending || pending.city !== slug) return send(res, 403, 'Invalid test order.');
    if (Date.now() - pending.created > 30 * 60 * 1000) {
      PENDING.delete(sessionId);
      return send(res, 410, 'Test order expired.');
    }
    PENDING.delete(sessionId);
    const query = new URLSearchParams({
      session_id: sessionId,
      payment_status: 'paid',
      amount_total: '14900',
      client_reference_id: city.slug
    });
    return redirect(res, '/sizing-intake.html?' + query.toString());
  }

  if (req.method === 'GET' && pathname === '/api/sizing-intake') {
    const validated = recordFromParams(url.searchParams);
    if (!validated.record) return json(res, 403, { error: validated.error });
    let record = intakeRecords().find(item => item.stripe_session_id === validated.record.stripe_session_id);
    if (!record) {
      record = validated.record;
      fs.mkdirSync(path.dirname(INTAKE_FILE), { recursive: true });
      fs.appendFileSync(INTAKE_FILE, JSON.stringify(record) + '\n');
    }
    return json(res, 200, { record });
  }

  if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(req, res, pathname);
  send(res, 405, 'Method not allowed');
});

server.listen(PORT, HOST, () => {
  console.log(`Sizing checkout test server: http://${HOST}:${PORT}`);
  console.log(`Test order start: http://${HOST}:${PORT}/pdf-backlog-sizing.html?utm_source=outreach&utm_medium=email&utm_campaign=bigcity-jan&utm_content=tucson-q18575`);
  console.log(`Intake record file: ${INTAKE_FILE}`);
});
