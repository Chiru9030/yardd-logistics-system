const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');
const { hashPassword } = require('../middlewares/authMiddleware');

function createYarddStore(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'yardd.db');
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS lands (
      id TEXT PRIMARY KEY,
      seller_id TEXT NOT NULL,
      title TEXT NOT NULL,
      survey_number TEXT UNIQUE NOT NULL,
      area_sqft INTEGER NOT NULL,
      price REAL NOT NULL,
      location TEXT NOT NULL,
      geo_lat REAL NOT NULL,
      geo_lng REAL NOT NULL,
      zoning_code TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'AVAILABLE',
      features_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      land_id TEXT NOT NULL,
      buyer_id TEXT NOT NULL,
      seller_id TEXT NOT NULL,
      amount REAL NOT NULL,
      status TEXT NOT NULL,
      escrow_ref TEXT UNIQUE NOT NULL,
      verified_by TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      action TEXT NOT NULL,
      resource_id TEXT NOT NULL,
      details TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const now = new Date().toISOString();
  const userCount = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
  if (userCount === 0) {
    const insUser = db.prepare(
      'INSERT INTO users (id, email, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const seedPass = hashPassword('YarddDemoUser!2026');
    insUser.run('usr-buyer-01', 'buyer@yardd.local', 'Alex Vance (Logistics Buyer)', seedPass, 'BUYER', now);
    insUser.run('usr-seller-01', 'seller@yardd.local', 'Jordan Bell (Terminal Seller)', seedPass, 'SELLER', now);
    insUser.run('usr-verifier-01', 'verifier@yardd.local', 'Elena Rostova (Cadastral Verifier)', seedPass, 'VERIFIER', now);
    insUser.run('usr-admin-01', 'admin@yardd.local', 'System Administrator', seedPass, 'ADMIN', now);
  }

  const landCount = db.prepare('SELECT COUNT(*) AS cnt FROM lands').get().cnt;
  if (landCount === 0) {
    const insLand = db.prepare(`
      INSERT INTO lands (id, seller_id, title, survey_number, area_sqft, price, location, geo_lat, geo_lng, zoning_code, status, features_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insLand.run(
      'lnd-101',
      'usr-seller-01',
      'Deep-Water Pier Logistics Yard 4A',
      'SY-4029-A',
      85000,
      2450000,
      'Bay Area Intermodal Hub, Oakland, CA',
      37.7955,
      -122.2801,
      'M-4 Heavy Industrial / Intermodal',
      'AVAILABLE',
      JSON.stringify(['Container Staging', 'Direct Rail Spur', '3-Phase High Voltage', 'Security Fencing']),
      '2026-01-15T08:00:00Z'
    );
    insLand.run(
      'lnd-102',
      'usr-seller-01',
      'Midwest Freight Distribution Acreage',
      'SY-8812-B',
      140000,
      3800000,
      'Inland Port Corridor, Joliet, IL',
      41.525,
      -88.0817,
      'I-2 Logistics & Staging',
      'UNDER_ESCROW',
      JSON.stringify(['40 Dock Levelers', 'Trailer Parking 120 Units', 'Truck Scale On-Site']),
      '2026-02-01T10:30:00Z'
    );
    insLand.run(
      'lnd-103',
      'usr-seller-01',
      'Gulf Coast Cold-Chain Staging Plot',
      'SY-2031-C',
      62000,
      1950000,
      'Port of Houston Gateway, TX',
      29.7499,
      -95.3584,
      'LI-1 Light Industrial & Cold Chain',
      'VERIFIED',
      JSON.stringify(['Reefer Plugs (48 Points)', 'Insulated Staging Pads', 'FEMA Zone X Dry']),
      '2026-02-10T14:15:00Z'
    );
    insLand.run(
      'lnd-104',
      'usr-seller-01',
      'Pacific Gateway Aerotropolis Parcel 9',
      'SY-7741-D',
      110000,
      4900000,
      'SeaTac Logistics Boulevard, Seattle, WA',
      47.4502,
      -122.3088,
      'A-1 Airport Industrial / Air Cargo',
      'AVAILABLE',
      JSON.stringify(['Airside Access Corridor', 'Automated Security Gate', 'Fiber Ring Connectivity']),
      '2026-02-20T09:00:00Z'
    );
  }

  const txCount = db.prepare('SELECT COUNT(*) AS cnt FROM transactions').get().cnt;
  if (txCount === 0) {
    const insTx = db.prepare(`
      INSERT INTO transactions (id, land_id, buyer_id, seller_id, amount, status, escrow_ref, verified_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insTx.run('tx-501', 'lnd-102', 'usr-buyer-01', 'usr-seller-01', 3800000, 'ESCROW_DEPOSITED', 'ESCROW-JOL-2026-8812', null, '2026-02-18T11:00:00Z');
    insTx.run('tx-500', 'lnd-103', 'usr-buyer-01', 'usr-seller-01', 1950000, 'APPROVED', 'ESCROW-HOU-2026-2031', 'usr-verifier-01', '2026-02-12T16:30:00Z');
  }

  const auditCount = db.prepare('SELECT COUNT(*) AS cnt FROM audit_logs').get().cnt;
  if (auditCount === 0) {
    const insAudit = db.prepare(
      'INSERT INTO audit_logs (id, user_id, action, resource_id, details, ip_address, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    insAudit.run('aud-01', 'usr-buyer-01', 'ESCROW_INITIATED', 'tx-501', 'Deposited $3,800,000 into multi-signature escrow vault for SY-8812-B.', '127.0.0.1', '2026-02-18T11:00:00Z');
    insAudit.run('aud-02', 'usr-verifier-01', 'TITLE_DEED_VERIFIED', 'lnd-103', 'Cadastral registry confirmed clean lien-free status for SY-2031-C.', '127.0.0.1', '2026-02-15T09:30:00Z');
    insAudit.run('aud-03', 'usr-seller-01', 'LAND_LISTING_PUBLISHED', 'lnd-104', 'Published Pacific Gateway parcel SY-7741-D to freight exchange.', '127.0.0.1', '2026-02-20T09:00:00Z');
  }

  function formatLand(row) {
    if (!row) return null;
    return {
      id: row.id,
      seller_id: row.seller_id,
      title: row.title,
      survey_number: row.survey_number,
      area_sqft: row.area_sqft,
      price: Number(row.price),
      location: row.location,
      geo_coordinates: { lat: row.geo_lat, lng: row.geo_lng },
      zoning_code: row.zoning_code,
      status: row.status,
      features: JSON.parse(row.features_json || '[]'),
      created_at: row.created_at,
    };
  }

  function addAuditLog(userId, action, resourceId, details, ip = '127.0.0.1') {
    const id = `aud-${crypto.randomUUID().slice(0, 8)}`;
    const ts = new Date().toISOString();
    db.prepare(
      'INSERT INTO audit_logs (id, user_id, action, resource_id, details, ip_address, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(id, userId, action, resourceId, details, ip, ts);
  }

  return {
    dbPath,
    findUserByEmail(email) {
      return db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(email) || null;
    },
    findUserById(id) {
      return db.prepare('SELECT * FROM users WHERE id = ?').get(id) || null;
    },
    findDemoUserByRole(role) {
      return db.prepare('SELECT * FROM users WHERE role = ? ORDER BY created_at ASC LIMIT 1').get(role) || null;
    },
    createUser({ email, password_hash, role = 'BUYER', name }) {
      const id = `usr-${crypto.randomUUID().slice(0, 10)}`;
      const ts = new Date().toISOString();
      db.prepare('INSERT INTO users (id, email, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
        id,
        email,
        name,
        password_hash,
        role,
        ts
      );
      return this.findUserById(id);
    },
    getLands({ status = '', search = '' } = {}) {
      const rows = db.prepare('SELECT * FROM lands ORDER BY created_at DESC').all().map(formatLand);
      return rows.filter((l) => {
        const okStatus = !status || status === 'ALL' || l.status === status;
        const q = (search || '').toLowerCase();
        const okSearch =
          !q ||
          l.title.toLowerCase().includes(q) ||
          l.survey_number.toLowerCase().includes(q) ||
          l.location.toLowerCase().includes(q);
        return okStatus && okSearch;
      });
    },
    getLandById(id) {
      return formatLand(db.prepare('SELECT * FROM lands WHERE id = ?').get(id));
    },
    createLand({ seller_id, title, survey_number, area_sqft, price, location, zoning_code, features }) {
      const id = `lnd-${crypto.randomUUID().slice(0, 8)}`;
      const ts = new Date().toISOString();
      db.prepare(`
        INSERT INTO lands (id, seller_id, title, survey_number, area_sqft, price, location, geo_lat, geo_lng, zoning_code, status, features_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'AVAILABLE', ?, ?)
      `).run(
        id,
        seller_id,
        title,
        survey_number,
        Number(area_sqft),
        Number(price),
        location,
        38.0,
        -97.0,
        zoning_code,
        JSON.stringify(features || ['All-Weather Pavement', 'Security Gating']),
        ts
      );
      addAuditLog(seller_id, 'PARCEL_LISTED', id, `Listed freight parcel ${title} (${survey_number}) at $${Number(price).toLocaleString()}.`);
      return this.getLandById(id);
    },
    updateLandStatus(id, status, actorId) {
      const existing = this.getLandById(id);
      if (!existing) return null;
      db.prepare('UPDATE lands SET status = ? WHERE id = ?').run(status, id);
      addAuditLog(actorId, 'TITLE_STATUS_CHANGED', id, `Survey ${existing.survey_number} transitioned ${existing.status} -> ${status}`);
      return this.getLandById(id);
    },
    getTransactions() {
      const rows = db
        .prepare(`
          SELECT t.*, l.title AS land_title, l.survey_number, u.name AS buyer_name
          FROM transactions t
          LEFT JOIN lands l ON l.id = t.land_id
          LEFT JOIN users u ON u.id = t.buyer_id
          ORDER BY t.created_at DESC
        `)
        .all();
      return rows.map((r) => ({
        ...r,
        amount: Number(r.amount),
        date: String(r.created_at).slice(0, 10),
      }));
    },
    createTransaction({ land_id, buyer_id, seller_id, amount }) {
      const id = `tx-${crypto.randomUUID().slice(0, 8)}`;
      const escrow_ref = `ESC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const ts = new Date().toISOString();
      db.prepare(`
        INSERT INTO transactions (id, land_id, buyer_id, seller_id, amount, status, escrow_ref, verified_by, created_at)
        VALUES (?, ?, ?, ?, ?, 'ESCROW_DEPOSITED', ?, NULL, ?)
      `).run(id, land_id, buyer_id, seller_id, Number(amount), escrow_ref, ts);
      this.updateLandStatus(land_id, 'UNDER_ESCROW', buyer_id);
      addAuditLog(buyer_id, 'ESCROW_DEPOSITED', id, `Deposited $${Number(amount).toLocaleString()} into vault ${escrow_ref}.`);
      return this.getTransactions().find((t) => t.id === id);
    },
    updateTransactionStatus(id, newStatus, actorId) {
      const tx = db.prepare('SELECT * FROM transactions WHERE id = ?').get(id);
      if (!tx) return null;
      db.prepare('UPDATE transactions SET status = ?, verified_by = ? WHERE id = ?').run(newStatus, actorId, id);
      if (newStatus === 'RELEASED') {
        this.updateLandStatus(tx.land_id, 'SOLD', actorId);
      } else if (newStatus === 'CANCELLED') {
        this.updateLandStatus(tx.land_id, 'AVAILABLE', actorId);
      }
      addAuditLog(actorId, `TX_${newStatus}`, id, `Escrow ${tx.escrow_ref} moved ${tx.status} -> ${newStatus}`);
      return this.getTransactions().find((t) => t.id === id);
    },
    getStats() {
      const lands = this.getLands();
      const txs = this.getTransactions();
      return {
        totalListings: lands.length,
        availableListings: lands.filter((l) => l.status === 'AVAILABLE').length,
        escrowParcels: lands.filter((l) => l.status === 'UNDER_ESCROW').length,
        verifiedParcels: lands.filter((l) => l.status === 'VERIFIED').length,
        totalEscrowVolume: txs.reduce((acc, t) => acc + (t.status !== 'CANCELLED' ? t.amount : 0), 0),
        totalSqft: lands.reduce((acc, l) => acc + Number(l.area_sqft), 0),
        activeTransactions: txs.length,
      };
    },
    getAuditLogs(limit = 40) {
      return db
        .prepare('SELECT id, user_id AS actor, action, resource_id, details, created_at AS time FROM audit_logs ORDER BY created_at DESC LIMIT ?')
        .all(Math.max(1, Math.min(Number(limit) || 40, 200)));
    },
  };
}

module.exports = { createYarddStore };
