const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../src/app');

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'yardd-test-'));
}

async function boot(dataDir) {
  const { app } = createApp({ dataDir, rateLimitPerMin: 500 });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  return { server, baseUrl: `http://127.0.0.1:${server.address().port}` };
}

test('healthz, security headers, and cadastral catalog work cleanly', async () => {
  const dataDir = makeTempDir();
  const { server, baseUrl } = await boot(dataDir);
  try {
    const health = await fetch(`${baseUrl}/api/healthz`);
    assert.equal(health.status, 200);
    assert.equal(health.headers.get('x-frame-options'), 'DENY');
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');

    const ready = await (await fetch(`${baseUrl}/api/readyz`)).json();
    assert.equal(ready.status, 'ready');
    assert.ok(ready.totalListings >= 4);

    const lands = await (await fetch(`${baseUrl}/api/lands`)).json();
    assert.equal(lands.success, true);
    assert.ok(lands.count >= 4);
  } finally {
    server.close();
  }
});

test('RBAC, Zod validation, escrow settlement, and SQLite persistence across restarts', async () => {
  const dataDir = makeTempDir();
  let { server, baseUrl } = await boot(dataDir);
  let sellerToken = '';
  let buyerToken = '';
  let verifierToken = '';
  let createdLandId = '';
  let createdTxId = '';

  try {
    // Reject unauthenticated audit access
    assert.equal((await fetch(`${baseUrl}/api/stats/audit`)).status, 401);

    sellerToken = (
      await (
        await fetch(`${baseUrl}/api/auth/demo`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: 'SELLER' }),
        })
      ).json()
    ).token;

    buyerToken = (
      await (
        await fetch(`${baseUrl}/api/auth/demo`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: 'BUYER' }),
        })
      ).json()
    ).token;

    verifierToken = (
      await (
        await fetch(`${baseUrl}/api/auth/demo`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: 'VERIFIER' }),
        })
      ).json()
    ).token;

    // Buyer cannot verify titles (403 Forbidden)
    const forbidVerify = await fetch(`${baseUrl}/api/lands/lnd-101/verify`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${buyerToken}` },
    });
    assert.equal(forbidVerify.status, 403);

    // Zod rejects invalid land valuation
    const badLand = await fetch(`${baseUrl}/api/lands`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sellerToken}` },
      body: JSON.stringify({ title: 'Invalid Plot', survey_number: 'X1', area_sqft: 50, price: -10 }),
    });
    assert.equal(badLand.status, 400);

    // Seller creates new freight parcel
    const landRes = await fetch(`${baseUrl}/api/lands`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sellerToken}` },
      body: JSON.stringify({
        title: 'Tacoma Rail Yard 7B',
        survey_number: 'SY-9940-T',
        area_sqft: 92000,
        price: 3150000,
        location: 'Port of Tacoma, WA',
        zoning_code: 'M-4 Rail Freight',
      }),
    });
    assert.equal(landRes.status, 201);
    createdLandId = (await landRes.json()).data.id;

    // Buyer places escrow deposit
    const txRes = await fetch(`${baseUrl}/api/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${buyerToken}` },
      body: JSON.stringify({ land_id: createdLandId, amount: 3150000 }),
    });
    assert.equal(txRes.status, 201);
    createdTxId = (await txRes.json()).data.id;

    // Verifier releases escrow -> parcel marks SOLD
    const relRes = await fetch(`${baseUrl}/api/transactions/${createdTxId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${verifierToken}` },
      body: JSON.stringify({ status: 'RELEASED' }),
    });
    assert.equal(relRes.status, 200);
  } finally {
    server.close();
  }

  // Reboot over same SQLite WAL directory and confirm SOLD status persisted
  const rebooted = await boot(dataDir);
  server = rebooted.server;
  baseUrl = rebooted.baseUrl;
  try {
    const landCheck = await (await fetch(`${baseUrl}/api/lands/${createdLandId}`)).json();
    assert.equal(landCheck.data.status, 'SOLD');
  } finally {
    server.close();
  }
});
