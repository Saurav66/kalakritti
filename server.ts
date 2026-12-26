import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getPayuConfig() {
  const key = (process.env.PAYU_MERCHANT_KEY || '').trim();
  const salt = (process.env.PAYU_MERCHANT_SALT || '').trim();
  const env = (process.env.PAYU_ENV || 'test').trim().toLowerCase() === 'production'
    ? 'production'
    : 'test';
  const actionUrl = env === 'production'
    ? 'https://secure.payu.in/_payment'
    : 'https://test.payu.in/_payment';
  return {
    key,
    salt,
    env,
    actionUrl,
    configured: Boolean(key && salt),
  };
}

function sha512Hex(value: string): string {
  return crypto.createHash('sha512').update(value, 'utf8').digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const normA = a.trim().toLowerCase();
  const normB = b.trim().toLowerCase();
  if (normA.length !== normB.length || normA.length === 0) return false;
  return crypto.timingSafeEqual(Buffer.from(normA, 'utf8'), Buffer.from(normB, 'utf8'));
}

function getSafeOrigin(req: Request): string {
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envUrl && /^https?:\/\//i.test(envUrl) && !envUrl.includes('MY_APP_URL')) {
    return envUrl;
  }
  const forwardedProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
    .split(',')[0]
    .trim();
  const safeProto = forwardedProto === 'https' ? 'https' : 'http';
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`)
    .split(',')[0]
    .trim();
  return `${safeProto}://${host}`;
}

function sanitizeText(val: unknown, maxLen: number): string {
  return String(val ?? '')
    .replace(/[\r\n|<>]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

// Store short-lived payment verification statuses in memory so client can confirm callback integrity
const verifiedTransactions = new Map<
  string,
  { status: 'success' | 'failure'; mihpayid: string; amount: string; checkedAt: number }
>();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// Public PayU readiness check (never leaks keys or salt)
app.get('/api/payu/status', (_req: Request, res: Response) => {
  const cfg = getPayuConfig();
  res.json({
    configured: cfg.configured,
    mode: cfg.env,
  });
});

// Create signed PayU Hosted Checkout request payload
app.post('/api/payu/create-session', (req: Request, res: Response) => {
  const cfg = getPayuConfig();
  if (!cfg.configured) {
    res.status(503).json({
      error: 'PayU credentials are not configured yet. Add PAYU_MERCHANT_KEY and PAYU_MERCHANT_SALT in Secrets.',
    });
    return;
  }

  const rawBody = req.body as Record<string, unknown>;
  const txnid = String(rawBody.txnid || '').trim();
  const orderId = String(rawBody.orderId || '').trim();
  const amountNum = Number(rawBody.amount);
  const productinfo = sanitizeText(rawBody.productinfo || 'KalaKritti Crafts Order', 90);
  const firstname = sanitizeText(rawBody.firstname || 'Customer', 60);
  const email = String(rawBody.email || '').trim().slice(0, 120);
  const phone = String(rawBody.phone || '').replace(/\D/g, '').slice(0, 15);

  if (!/^[a-zA-Z0-9_-]{4,40}$/.test(txnid)) {
    res.status(400).json({ error: 'Invalid transaction ID.' });
    return;
  }
  if (!/^[a-zA-Z0-9_-]{4,120}$/.test(orderId)) {
    res.status(400).json({ error: 'Invalid order ID.' });
    return;
  }
  if (!Number.isFinite(amountNum) || amountNum <= 0 || amountNum > 500000) {
    res.status(400).json({ error: 'Invalid order amount.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'A valid customer email is required for PayU.' });
    return;
  }

  const amount = amountNum.toFixed(2);
  const origin = getSafeOrigin(req);
  const callbackUrl = `${origin}/api/payu/callback`;
  const udf1 = orderId;

  // Official PayU SHA-512 forward hash:
  // sha512(key|txnid|amount|productinfo|firstname|email|udf1|udf2|udf3|udf4|udf5||||||SALT)
  const hashString = `${cfg.key}|${txnid}|${amount}|${productinfo}|${firstname}|${email}|${udf1}||||||||||${cfg.salt}`;
  const hash = sha512Hex(hashString);

  res.json({
    actionUrl: cfg.actionUrl,
    mode: cfg.env,
    params: {
      key: cfg.key,
      txnid,
      amount,
      productinfo,
      firstname,
      email,
      phone: phone || '9999999999',
      udf1,
      surl: callbackUrl,
      furl: callbackUrl,
      hash,
    },
  });
});

// PayU POST callback handler with strict SHA-512 reverse hash verification
app.post('/api/payu/callback', (req: Request, res: Response) => {
  const cfg = getPayuConfig();
  const body = (req.body || {}) as Record<string, unknown>;

  const status = String(body.status || 'failure').trim().toLowerCase();
  const txnid = String(body.txnid || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  const amount = String(body.amount || '').trim();
  const productinfo = String(body.productinfo || '');
  const firstname = String(body.firstname || '');
  const email = String(body.email || '');
  const udf1 = String(body.udf1 || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  const udf2 = String(body.udf2 || '');
  const udf3 = String(body.udf3 || '');
  const udf4 = String(body.udf4 || '');
  const udf5 = String(body.udf5 || '');
  const mihpayid = String(body.mihpayid || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
  const receivedHash = String(body.hash || '').trim();
  const additionalCharges = String(body.additionalCharges || '').trim();

  let hashVerified = false;
  if (cfg.configured && receivedHash) {
    // Official PayU reverse hash (prepends additionalCharges if present)
    const baseReverse = `${cfg.salt}|${status}||||||${udf5}|${udf4}|${udf3}|${udf2}|${udf1}|${email}|${firstname}|${productinfo}|${amount}|${txnid}|${cfg.key}`;
    const expectedHash = sha512Hex(additionalCharges ? `${additionalCharges}|${baseReverse}` : baseReverse);
    hashVerified = timingSafeHexEqual(expectedHash, receivedHash);
  }

  const finalStatus = hashVerified && status === 'success' ? 'success' : 'failure';
  if (txnid) {
    verifiedTransactions.set(txnid, {
      status: finalStatus,
      mihpayid,
      amount,
      checkedAt: Date.now(),
    });
    // Prune stale entries older than 2 hours
    const cutoff = Date.now() - 2 * 60 * 60 * 1000;
    for (const [k, v] of verifiedTransactions.entries()) {
      if (v.checkedAt < cutoff) verifiedTransactions.delete(k);
    }
  }

  const params = new URLSearchParams({
    payment: finalStatus,
    txnid,
    orderId: udf1,
    verified: hashVerified ? '1' : '0',
  });
  if (mihpayid) params.set('ref', mihpayid);
  res.redirect(303, `/?${params.toString()}`);
});

// Client verification lookup after PayU redirect
app.get('/api/payu/verify/:txnid', (req: Request, res: Response) => {
  const txnid = String(req.params.txnid || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  const entry = verifiedTransactions.get(txnid);
  if (!entry) {
    res.json({ found: false });
    return;
  }
  res.json({
    found: true,
    status: entry.status,
    mihpayid: entry.mihpayid,
    amount: entry.amount,
  });
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KalaKritti Crafts server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
