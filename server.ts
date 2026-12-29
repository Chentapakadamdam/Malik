import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Session signing secret: prefer env var, otherwise generate a strong per-boot secret in memory.
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const DATA_DIR = path.resolve(__dirname, '.data');
const ADMIN_STORE_PATH = path.resolve(DATA_DIR, 'admin-auth.json');

interface StoredAdminCredential {
  email: string;
  salt: string;
  hash: string;
  createdAt: string;
}

interface AdminTokenPayload {
  sub: string;
  email: string;
  role: 'admin';
  jti: string;
  iat: number;
  exp: number;
}

// Track revoked token JTIs in memory so logout invalidates the token immediately.
const revokedJtis = new Set<string>();

// Simple per-IP failed login rate limiter (10 attempts per 15 minutes).
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 10;
const WINDOW_MS = 15 * 60 * 1000;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt < now) return true;
  return entry.count < MAX_ATTEMPTS;
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt < now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearAttempts(ip: string): void {
  loginAttempts.delete(ip);
}

function isSafeEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function safeEqualText(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function readStoredCredential(): StoredAdminCredential | null {
  try {
    if (!ADMIN_STORE_PATH.startsWith(DATA_DIR + path.sep)) return null;
    if (!fs.existsSync(ADMIN_STORE_PATH)) return null;
    const raw = fs.readFileSync(ADMIN_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAdminCredential>;
    if (
      typeof parsed.email === 'string' &&
      typeof parsed.salt === 'string' &&
      typeof parsed.hash === 'string'
    ) {
      return {
        email: parsed.email.toLowerCase(),
        salt: parsed.salt,
        hash: parsed.hash,
        createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function saveStoredCredential(cred: StoredAdminCredential): void {
  if (!ADMIN_STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid credential path');
  }
  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  fs.writeFileSync(ADMIN_STORE_PATH, JSON.stringify(cred, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
}

function getEnvAdminConfig(): { configured: boolean; email: string; password: string } {
  const envPass = (process.env.ADMIN_PASSWORD || '').trim();
  const envEmail = (process.env.ADMIN_EMAIL || 'admin@alderandmoss.studio').trim().toLowerCase();
  return {
    configured: envPass.length > 0,
    email: envEmail,
    password: envPass,
  };
}

function signAdminToken(email: string): string {
  const now = Date.now();
  const payload: AdminTokenPayload = {
    sub: 'studio-admin',
    email,
    role: 'admin',
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function verifyAdminToken(token: string | undefined): AdminTokenPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, receivedSig] = parts;
  if (!encodedPayload || !receivedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  if (receivedSig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(receivedSig), Buffer.from(expectedSig))) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as AdminTokenPayload;
    if (payload.role !== 'admin') return null;
    if (typeof payload.exp !== 'number' || payload.exp <= Date.now()) return null;
    if (typeof payload.jti !== 'string' || revokedJtis.has(payload.jti)) return null;
    return payload;
  } catch {
    return null;
  }
}

function extractBearer(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice(7).trim();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  const payload = verifyAdminToken(token);
  if (!payload) {
    res.status(401).json({ ok: false, message: 'Admin authentication required.' });
    return;
  }
  (req as Request & { admin?: AdminTokenPayload }).admin = payload;
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '100kb' }));

  // Baseline safe headers without restricting iframe preview embedding
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Never cache auth endpoints
  app.use('/api/auth', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/auth/admin/status', (_req, res) => {
    const envCfg = getEnvAdminConfig();
    const stored = readStoredCredential();
    res.json({
      configured: envCfg.configured || stored !== null,
      envConfigured: envCfg.configured,
    });
  });

  // One-time first-run admin bootstrap (locks permanently once claimed or if env secret is set)
  app.post('/api/auth/admin/setup', (req, res) => {
    const envCfg = getEnvAdminConfig();
    const stored = readStoredCredential();
    if (envCfg.configured || stored !== null) {
      res.status(409).json({
        ok: false,
        message: 'Admin account is already configured. Please sign in.',
      });
      return;
    }

    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isSafeEmail(email)) {
      res.status(400).json({ ok: false, message: 'Enter a valid admin email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ ok: false, message: 'Password must be at least 8 characters.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPassword(password, salt);
    saveStoredCredential({
      email,
      salt,
      hash,
      createdAt: new Date().toISOString(),
    });

    const token = signAdminToken(email);
    res.status(201).json({
      ok: true,
      token,
      user: { email, role: 'admin' as const, name: 'Studio Admin' },
    });
  });

  app.post('/api/auth/admin/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({
        ok: false,
        message: 'Too many failed attempts. Please wait a few minutes and try again.',
      });
      return;
    }

    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ ok: false, message: 'Email and password are required.' });
      return;
    }

    const envCfg = getEnvAdminConfig();
    let valid = false;
    let verifiedEmail = email;

    if (envCfg.configured) {
      // Environment secret always takes precedence over any fallback hash
      const emailOk = safeEqualText(email, envCfg.email);
      const passOk = safeEqualText(password, envCfg.password);
      valid = emailOk && passOk;
      verifiedEmail = envCfg.email;
    } else {
      const stored = readStoredCredential();
      if (!stored) {
        res.status(412).json({
          ok: false,
          message: 'Admin account has not been set up yet.',
        });
        return;
      }
      const emailOk = safeEqualText(email, stored.email);
      const computedHash = hashPassword(password, stored.salt);
      const hashOk = safeEqualHex(computedHash, stored.hash);
      valid = emailOk && hashOk;
      verifiedEmail = stored.email;
    }

    if (!valid) {
      recordFailedAttempt(ip);
      res.status(401).json({ ok: false, message: 'Invalid admin email or password.' });
      return;
    }

    clearAttempts(ip);
    const token = signAdminToken(verifiedEmail);
    res.json({
      ok: true,
      token,
      user: { email: verifiedEmail, role: 'admin' as const, name: 'Studio Admin' },
    });
  });

  app.get('/api/auth/admin/me', requireAdmin, (req, res) => {
    const admin = (req as Request & { admin: AdminTokenPayload }).admin;
    res.json({
      authenticated: true,
      user: { email: admin.email, role: 'admin' as const, name: 'Studio Admin' },
    });
  });

  app.post('/api/auth/admin/logout', (req, res) => {
    const token = extractBearer(req);
    const payload = verifyAdminToken(token);
    if (payload) {
      revokedJtis.add(payload.jti);
    }
    res.json({ ok: true });
  });

  // Protected probe endpoint used by client to verify admin role before privileged actions
  app.get('/api/admin/session-check', requireAdmin, (_req, res) => {
    res.json({ ok: true, role: 'admin' });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (indexFile.startsWith(distDir + path.sep) && fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Alder & Moss server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
