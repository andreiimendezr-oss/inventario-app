import 'dotenv/config';
import crypto from 'crypto';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Content, FunctionDeclaration, GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

const DATA_DIR = path.resolve(__dirname, '.data');
const USERS_FILE = path.resolve(DATA_DIR, 'users.json');

interface AuthUser {
  id: string;
  email: string;
  name: string;
  provider: 'password' | 'google';
}

interface StoredPasswordUser {
  id: string;
  email: string;
  name: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

interface AuthenticatedRequest extends Request {
  authUser?: AuthUser;
  authToken?: string;
}

interface PendingOAuthState {
  redirectUri: string;
  targetOrigin: string;
  expiresAt: number;
}

interface PendingOAuthTicket {
  user: AuthUser;
  expiresAt: number;
}

const pendingOAuthStates = new Map<string, PendingOAuthState>();
const pendingOAuthTickets = new Map<string, PendingOAuthTicket>();
const revokedTokens = new Map<string, number>();

function cleanupAuthMaps() {
  const now = Date.now();
  for (const [k, v] of pendingOAuthStates.entries()) {
    if (v.expiresAt <= now) pendingOAuthStates.delete(k);
  }
  for (const [k, v] of pendingOAuthTickets.entries()) {
    if (v.expiresAt <= now) pendingOAuthTickets.delete(k);
  }
  for (const [k, exp] of revokedTokens.entries()) {
    if (exp <= now) revokedTokens.delete(k);
  }
}

function hashTokenId(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function signSessionToken(user: AuthUser): string {
  const payload = {
    uid: user.id,
    email: user.email,
    name: user.name,
    provider: user.provider,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function verifySessionToken(token: string): { user: AuthUser; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const bufA = Buffer.from(providedSig, 'utf8');
  const bufB = Buffer.from(expectedSig, 'utf8');
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return null;
  }

  if (revokedTokens.has(hashTokenId(token))) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as {
      uid?: string;
      email?: string;
      name?: string;
      provider?: 'password' | 'google';
      exp?: number;
    };
    if (
      !parsed.uid ||
      !parsed.email ||
      !parsed.name ||
      (parsed.provider !== 'password' && parsed.provider !== 'google') ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    return {
      user: {
        id: parsed.uid,
        email: parsed.email,
        name: parsed.name,
        provider: parsed.provider,
      },
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Debes iniciar sesión para continuar.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const verified = verifySessionToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Tu sesión expiró o no es válida. Inicia sesión nuevamente.' });
    return;
  }
  req.authUser = verified.user;
  req.authToken = token;
  next();
}

function readStoredUsers(): StoredPasswordUser[] {
  if (!USERS_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid users store path');
  }
  if (!fs.existsSync(USERS_FILE)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(USERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredPasswordUser[]) : [];
  } catch {
    return [];
  }
}

function writeStoredUsers(users: StoredPasswordUser[]) {
  if (!USERS_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid users store path');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = path.resolve(DATA_DIR, `users.${process.pid}.tmp.json`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp store path');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(users, null, 2), 'utf8');
  fs.renameSync(tmpFile, USERS_FILE);
}

function hashPassword(password: string, saltHex: string): Buffer {
  return crypto.scryptSync(password, saltHex, 64);
}

function isValidEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function resolveAllowedOrigin(candidateOrigin?: unknown): string {
  const envAppUrl = process.env.APP_URL;
  const normalizedEnvUrl =
    envAppUrl && envAppUrl !== 'MY_APP_URL' && /^https?:\/\//i.test(envAppUrl)
      ? envAppUrl.replace(/\/+$/, '')
      : null;

  if (typeof candidateOrigin === 'string') {
    const clean = candidateOrigin.trim().replace(/\/+$/, '');
    if (
      /^https:\/\/[a-z0-9-]+\.run\.app$/i.test(clean) ||
      /^http:\/\/(localhost|127\.0\.0\.1):3000$/i.test(clean) ||
      (normalizedEnvUrl && clean === normalizedEnvUrl)
    ) {
      return clean;
    }
  }

  return normalizedEnvUrl ?? `http://localhost:${PORT}`;
}

function renderOAuthCallbackHtml(payload: Record<string, unknown>, targetOrigin: string): string {
  const safePayload = JSON.stringify(payload).replace(/</g, '\\u003c');
  const safeOrigin = JSON.stringify(targetOrigin).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <title>Autenticación con Google</title>
  </head>
  <body style="font-family: system-ui, sans-serif; padding: 24px; color: #0f172a;">
    <p>Completando inicio de sesión con Google...</p>
    <script>
      (function () {
        var payload = ${safePayload};
        var targetOrigin = ${safeOrigin};
        if (window.opener) {
          window.opener.postMessage(payload, targetOrigin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
  </body>
</html>`;
}

// Prioritized cascade of valid free-tier Gemini models
const MODEL_CASCADE = [
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash',
] as const;

const CASCADE_FALLBACK_STATUSES = new Set([404, 429, 503]);

const registerInventoryMovementDeclaration: FunctionDeclaration = {
  name: 'registerInventoryMovement',
  description:
    'Registra una entrada o salida de mercancía en el inventario del comercio en pesos colombianos (COP). Para salidas, solo debe invocarse si hay stock disponible suficiente.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      type: {
        type: Type.STRING,
        enum: ['entrada', 'salida'],
        description:
          "Tipo de movimiento: 'entrada' para compras o ingresos a bodega, 'salida' para ventas o despachos.",
      },
      productName: {
        type: Type.STRING,
        description: 'Nombre del producto o código SKU.',
      },
      quantity: {
        type: Type.NUMBER,
        description: 'Cantidad de unidades enteras mayor a 0.',
      },
      unitPrice: {
        type: Type.NUMBER,
        description: 'Precio o costo unitario en pesos colombianos (COP), mayor a 0.',
      },
      date: {
        type: Type.STRING,
        description: 'Fecha del movimiento en formato YYYY-MM-DD.',
      },
      category: {
        type: Type.STRING,
        description:
          "Categoría comercial del producto ('Electrónica y accesorios', 'Ropa y calzado', 'Hogar y ferretería', 'Cuidado personal', 'Insumos y empaques').",
      },
    },
    required: ['type', 'productName', 'quantity', 'unitPrice', 'date', 'category'],
  },
};

const editInventoryMovementDeclaration: FunctionDeclaration = {
  name: 'editInventoryMovement',
  description:
    'Edita un movimiento existente de entrada o salida en el inventario (producto, cantidad, valor unitario en COP, fecha o nota), recalculando stock y totales sin dejar stock negativo.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      movementId: {
        type: Type.STRING,
        description: "ID exacto del movimiento a editar (ej. 'MOV-1001').",
      },
      productName: {
        type: Type.STRING,
        description: 'Opcional. Nuevo nombre del producto o código SKU si el usuario pidió cambiarlo.',
      },
      quantity: {
        type: Type.NUMBER,
        description: 'Opcional. Nueva cantidad de unidades enteras mayor a 0.',
      },
      unitPrice: {
        type: Type.NUMBER,
        description: 'Opcional. Nuevo valor unitario en pesos colombianos (COP) mayor a 0.',
      },
      date: {
        type: Type.STRING,
        description: 'Opcional. Nueva fecha del movimiento en formato YYYY-MM-DD.',
      },
      referenceNote: {
        type: Type.STRING,
        description: 'Opcional. Nueva observación o referencia del movimiento.',
      },
    },
    required: ['movementId'],
  },
};

const deleteInventoryMovementDeclaration: FunctionDeclaration = {
  name: 'deleteInventoryMovement',
  description:
    'Elimina un movimiento existente del historial de inventario y recalcula el stock y totales del Dashboard. Para entradas, solo debe invocarse si al eliminar no queda stock negativo.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      movementId: {
        type: Type.STRING,
        description: "ID exacto del movimiento a eliminar (ej. 'MOV-1001').",
      },
    },
    required: ['movementId'],
  },
};

interface InventoryContextItem {
  sku: string;
  name: string;
  category: string;
  availableStock: number;
  unitPriceCOP: number;
  minStock: number;
}

interface MovementContextItem {
  id: string;
  type: 'entrada' | 'salida';
  sku: string;
  productName: string;
  quantity: number;
  unitPriceCOP: number;
  totalCOP: number;
  date: string;
  dateLabel: string;
}

interface ChatMessageInput {
  role: 'user' | 'assistant';
  text: string;
}

interface AttachmentInput {
  kind: 'image' | 'audio';
  mimeType: string;
  data: string;
  fileName?: string;
}

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp3',
  'audio/mpeg',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/mp4',
  'audio/aac',
  'audio/x-m4a',
  'audio/m4a',
  'audio/flac',
]);

type ExtractedFunctionCall =
  | {
      id?: string;
      name: 'registerInventoryMovement';
      args: {
        type: 'entrada' | 'salida';
        productName: string;
        quantity: number;
        unitPrice: number;
        date: string;
        category: string;
      };
    }
  | {
      id?: string;
      name: 'editInventoryMovement';
      args: {
        movementId: string;
        productName?: string;
        quantity?: number;
        unitPrice?: number;
        date?: string;
        referenceNote?: string;
      };
    }
  | {
      id?: string;
      name: 'deleteInventoryMovement';
      args: {
        movementId: string;
      };
    };

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractHttpStatus(err: unknown): number {
  if (!err || typeof err !== 'object') return 500;
  const e = err as Record<string, unknown>;

  const direct = [e.status, e.statusCode, e.httpStatusCode, e.code];
  for (const candidate of direct) {
    if (typeof candidate === 'number' && candidate >= 400 && candidate < 600) {
      return candidate;
    }
  }

  const msg = typeof e.message === 'string' ? e.message.toUpperCase() : '';
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('QUOTA')) {
    return 429;
  }
  if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('OVERLOADED')) {
    return 503;
  }
  if (msg.includes('404') || msg.includes('NOT_FOUND')) {
    return 404;
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) {
    return 403;
  }
  if (msg.includes('400') || msg.includes('INVALID_ARGUMENT') || msg.includes('API_KEY_INVALID')) {
    return 400;
  }

  return 500;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function findMatchingInventoryItem(
  productName: string,
  inventory: InventoryContextItem[]
): InventoryContextItem | undefined {
  const query = normalizeText(productName);
  if (!query) return undefined;

  const exact = inventory.find(
    (item) => normalizeText(item.sku) === query || normalizeText(item.name) === query
  );
  if (exact) return exact;

  return inventory.find((item) => {
    const itemName = normalizeText(item.name);
    const words = query.split(/\s+/).filter((w) => w.length >= 4);
    if (itemName.includes(query) || query.includes(itemName)) return true;
    return words.some((w) => itemName.includes(w));
  });
}

function formatTodayDateCO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Auth: Register with email & password
  app.post('/api/auth/register', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const rawPassword = typeof body.password === 'string' ? body.password : '';
      const rawName = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';

      if (!isValidEmail(rawEmail)) {
        res.status(400).json({ error: 'Ingresa un correo electrónico válido.' });
        return;
      }
      if (rawPassword.length < 8 || rawPassword.length > 128) {
        res.status(400).json({ error: 'La contraseña debe tener entre 8 y 128 caracteres.' });
        return;
      }

      const users = readStoredUsers();
      if (users.some((u) => u.email === rawEmail)) {
        res.status(409).json({
          error: 'Ya existe una cuenta con este correo. Inicia sesión con tu contraseña.',
        });
        return;
      }

      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = hashPassword(rawPassword, salt).toString('hex');
      const displayName = rawName || rawEmail.split('@')[0] || 'Usuario';
      const userId = `email_${crypto.createHash('sha256').update(rawEmail).digest('hex').slice(0, 16)}`;

      const storedUser: StoredPasswordUser = {
        id: userId,
        email: rawEmail,
        name: displayName,
        salt,
        passwordHash,
        createdAt: new Date().toISOString(),
      };

      users.push(storedUser);
      writeStoredUsers(users);

      const authUser: AuthUser = {
        id: storedUser.id,
        email: storedUser.email,
        name: storedUser.name,
        provider: 'password',
      };
      const token = signSessionToken(authUser);

      res.status(201).json({ token, user: authUser });
    } catch (error) {
      console.error('[Auth] Register error:', error);
      res.status(500).json({ error: 'No se pudo crear la cuenta en este momento.' });
    }
  });

  // Auth: Login with email & password
  app.post('/api/auth/login', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const rawPassword = typeof body.password === 'string' ? body.password : '';

      if (!isValidEmail(rawEmail) || rawPassword.length === 0 || rawPassword.length > 128) {
        res.status(400).json({ error: 'Ingresa tu correo y contraseña.' });
        return;
      }

      const users = readStoredUsers();
      const found = users.find((u) => u.email === rawEmail);

      // Perform scrypt even if user not found to keep timing uniform
      const saltToUse = found ? found.salt : '00000000000000000000000000000000';
      const derivedHash = hashPassword(rawPassword, saltToUse);
      const expectedBuf = found
        ? Buffer.from(found.passwordHash, 'hex')
        : Buffer.alloc(64);

      const isMatch =
        Boolean(found) &&
        derivedHash.length === expectedBuf.length &&
        crypto.timingSafeEqual(derivedHash, expectedBuf);

      if (!isMatch || !found) {
        res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
        return;
      }

      const authUser: AuthUser = {
        id: found.id,
        email: found.email,
        name: found.name,
        provider: 'password',
      };
      const token = signSessionToken(authUser);
      res.json({ token, user: authUser });
    } catch (error) {
      console.error('[Auth] Login error:', error);
      res.status(500).json({ error: 'No se pudo iniciar sesión en este momento.' });
    }
  });

  // Auth: Get active session user
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.authUser });
  });

  // Auth: Logout (revoke active Bearer token)
  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    cleanupAuthMaps();
    if (req.authToken) {
      revokedTokens.set(hashTokenId(req.authToken), Date.now() + SESSION_TTL_MS);
    }
    res.json({ ok: true });
  });

  // Google OAuth 2.0: Generate authorization URL for popup
  app.get('/api/auth/google/url', (req: Request, res: Response) => {
    cleanupAuthMaps();
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    const origin = resolveAllowedOrigin(req.query.origin);
    const redirectUri = `${origin}/auth/callback`;

    if (!clientId || !clientSecret) {
      res.status(503).json({
        error:
          'El inicio de sesión con Google aún no está configurado en el servidor (faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET).',
        missingConfig: true,
        callbackUrl: redirectUri,
      });
      return;
    }

    const state = crypto.randomBytes(24).toString('hex');
    pendingOAuthStates.set(state, {
      redirectUri,
      targetOrigin: origin,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    });

    res.json({
      url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    });
  });

  // Google OAuth 2.0: Popup callback route
  app.get(['/auth/callback', '/auth/callback/'], async (req: Request, res: Response) => {
    cleanupAuthMaps();
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const oauthError = typeof req.query.error === 'string' ? req.query.error : '';

    const pending = state ? pendingOAuthStates.get(state) : undefined;
    if (state) pendingOAuthStates.delete(state);

    const targetOrigin = pending?.targetOrigin ?? resolveAllowedOrigin();

    if (!pending || pending.expiresAt <= Date.now()) {
      res
        .status(400)
        .send(
          renderOAuthCallbackHtml(
            { type: 'GOOGLE_AUTH_ERROR', error: 'La solicitud de Google expiró o no es válida.' },
            targetOrigin
          )
        );
      return;
    }

    if (oauthError || !code) {
      res.send(
        renderOAuthCallbackHtml(
          {
            type: 'GOOGLE_AUTH_ERROR',
            error:
              oauthError === 'access_denied'
                ? 'Se canceló el inicio de sesión con Google.'
                : 'No se recibió autorización válida de Google.',
          },
          targetOrigin
        )
      );
      return;
    }

    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) {
      res
        .status(503)
        .send(
          renderOAuthCallbackHtml(
            { type: 'GOOGLE_AUTH_ERROR', error: 'Credenciales de Google no configuradas.' },
            targetOrigin
          )
        );
      return;
    }

    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: pending.redirectUri,
          grant_type: 'authorization_code',
        }),
      });

      const tokenJson = (await tokenRes.json()) as { access_token?: string; error?: string };
      if (!tokenRes.ok || !tokenJson.access_token) {
        res.send(
          renderOAuthCallbackHtml(
            { type: 'GOOGLE_AUTH_ERROR', error: 'No se pudo validar el acceso con Google.' },
            targetOrigin
          )
        );
        return;
      }

      const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });

      const profile = (await profileRes.json()) as {
        sub?: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
      };

      if (!profileRes.ok || !profile.sub || !profile.email || profile.email_verified === false) {
        res.send(
          renderOAuthCallbackHtml(
            { type: 'GOOGLE_AUTH_ERROR', error: 'No se pudo obtener un correo verificado de Google.' },
            targetOrigin
          )
        );
        return;
      }

      const cleanSub = String(profile.sub).replace(/[^a-zA-Z0-9_-]/g, '');
      const cleanEmail = String(profile.email).trim().toLowerCase();
      const cleanName = String(profile.name || cleanEmail.split('@')[0] || 'Usuario').slice(0, 80);

      const authUser: AuthUser = {
        id: `google_${cleanSub}`,
        email: cleanEmail,
        name: cleanName,
        provider: 'google',
      };

      const ticket = crypto.randomBytes(24).toString('hex');
      pendingOAuthTickets.set(ticket, {
        user: authUser,
        expiresAt: Date.now() + 2 * 60 * 1000,
      });

      res.send(renderOAuthCallbackHtml({ type: 'GOOGLE_AUTH_SUCCESS', ticket }, targetOrigin));
    } catch (error) {
      console.error('[Auth] Google callback error:', error);
      res.send(
        renderOAuthCallbackHtml(
          { type: 'GOOGLE_AUTH_ERROR', error: 'Error de conexión al verificar la cuenta de Google.' },
          targetOrigin
        )
      );
    }
  });

  // Google OAuth 2.0: Exchange one-time ticket for Bearer session token
  app.post('/api/auth/google/exchange', (req: Request, res: Response) => {
    cleanupAuthMaps();
    const ticket = typeof req.body?.ticket === 'string' ? req.body.ticket.trim() : '';
    const record = ticket ? pendingOAuthTickets.get(ticket) : undefined;
    if (ticket) pendingOAuthTickets.delete(ticket);

    if (!record || record.expiresAt <= Date.now()) {
      res.status(401).json({ error: 'El acceso con Google expiró. Intenta nuevamente.' });
      return;
    }

    const token = signSessionToken(record.user);
    res.json({ token, user: record.user });
  });

  app.post('/api/assistant', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = req.body as {
        messages?: unknown;
        inventory?: unknown;
        movements?: unknown;
        attachment?: unknown;
      };

      if (!Array.isArray(body?.messages) || body.messages.length === 0) {
        res.status(400).json({ error: 'Se requiere al menos un mensaje para el asistente.' });
        return;
      }

      const messages: ChatMessageInput[] = body.messages
        .slice(-16)
        .filter(
          (m): m is ChatMessageInput =>
            Boolean(m) &&
            typeof m === 'object' &&
            ((m as ChatMessageInput).role === 'user' ||
              (m as ChatMessageInput).role === 'assistant') &&
            typeof (m as ChatMessageInput).text === 'string' &&
            (m as ChatMessageInput).text.trim().length > 0
        )
        .map((m) => ({
          role: m.role,
          text: m.text.trim().slice(0, 1500),
        }));

      if (messages.length === 0) {
        res.status(400).json({ error: 'El mensaje enviado no es válido.' });
        return;
      }

      let validatedAttachment: AttachmentInput | null = null;
      if (body.attachment !== undefined && body.attachment !== null) {
        if (typeof body.attachment !== 'object') {
          res.status(400).json({ error: 'El archivo adjunto no tiene un formato válido.' });
          return;
        }
        const rawAtt = body.attachment as Record<string, unknown>;
        const kind = rawAtt.kind === 'image' ? 'image' : rawAtt.kind === 'audio' ? 'audio' : null;
        const rawMime = typeof rawAtt.mimeType === 'string' ? rawAtt.mimeType.split(';')[0].trim().toLowerCase() : '';
        const rawData = typeof rawAtt.data === 'string' ? rawAtt.data.trim() : '';

        if (!kind || !rawMime || !rawData) {
          res.status(400).json({ error: 'Archivo adjunto incompleto o no soportado.' });
          return;
        }

        const isMimeAllowed =
          kind === 'image'
            ? ALLOWED_IMAGE_MIMES.has(rawMime)
            : ALLOWED_AUDIO_MIMES.has(rawMime);

        if (!isMimeAllowed) {
          res.status(400).json({
            error: `Tipo de archivo no soportado (${rawMime}). Sube una imagen (JPG, PNG, WEBP) o audio (MP3, WAV, WEBM, OGG, M4A).`,
          });
          return;
        }

        // Max ~10MB binary (~13.5MB base64)
        if (rawData.length > 14_000_000) {
          res.status(400).json({ error: 'El archivo supera el límite máximo permitido (10 MB).' });
          return;
        }

        validatedAttachment = {
          kind,
          mimeType: rawMime === 'image/jpg' ? 'image/jpeg' : rawMime,
          data: rawData,
          fileName: typeof rawAtt.fileName === 'string' ? rawAtt.fileName.slice(0, 120) : undefined,
        };
      }

      const inventory: InventoryContextItem[] = Array.isArray(body.inventory)
        ? body.inventory
            .slice(0, 100)
            .filter(
              (item): item is InventoryContextItem =>
                Boolean(item) &&
                typeof item === 'object' &&
                typeof (item as InventoryContextItem).name === 'string'
            )
        : [];

      const movements: MovementContextItem[] = Array.isArray(body.movements)
        ? body.movements
            .slice(0, 60)
            .filter(
              (m): m is MovementContextItem =>
                Boolean(m) &&
                typeof m === 'object' &&
                typeof (m as MovementContextItem).id === 'string' &&
                typeof (m as MovementContextItem).productName === 'string'
            )
            .map((m) => ({
              id: m.id.trim().slice(0, 32),
              type: m.type === 'entrada' ? 'entrada' : 'salida',
              sku: String(m.sku ?? '').trim().slice(0, 32),
              productName: m.productName.trim().slice(0, 120),
              quantity: Math.max(1, Math.round(Number(m.quantity) || 0)),
              unitPriceCOP: Math.max(0, Math.round(Number(m.unitPriceCOP) || 0)),
              totalCOP: Math.max(0, Math.round(Number(m.totalCOP) || 0)),
              date: typeof m.date === 'string' ? m.date.slice(0, 16) : '',
              dateLabel: typeof m.dateLabel === 'string' ? m.dateLabel.slice(0, 64) : '',
            }))
        : [];

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'El servicio del asistente no está configurado en el servidor.',
          code: 503,
        });
        return;
      }

      const todayDate = formatTodayDateCO();

      const inventoryLines =
        inventory.length > 0
          ? inventory
              .map(
                (i) =>
                  `- ${i.sku} | ${i.name} | Categoría: ${i.category} | Stock disponible: ${i.availableStock} uds | Precio ref: $${i.unitPriceCOP} COP | Mínimo: ${i.minStock} uds`
              )
              .join('\n')
          : 'Sin productos con movimientos todavía.';

      const movementLines =
        movements.length > 0
          ? movements
              .map(
                (m) =>
                  `- ${m.id} | ${m.type.toUpperCase()} | ${m.sku} (${m.productName}) | ${m.quantity} uds x $${m.unitPriceCOP} COP = $${m.totalCOP} COP | Fecha: ${m.date} (${m.dateLabel})`
              )
              .join('\n')
          : 'Aún no hay movimientos registrados.';

      const systemInstruction = `Eres el asistente inteligente de "Mi Inventario al Día", un experto breve, amable y preciso en control de inventarios para pequeños comercios en Colombia (moneda: pesos colombianos COP).

Fecha actual de referencia: ${todayDate} (formato YYYY-MM-DD).

Inventario actual en bodega:
${inventoryLines}

Movimientos registrados recientemente (del más reciente al más antiguo):
${movementLines}

Reglas operativas obligatorias:
1. Sé breve, claro y amable (máximo 2 o 3 oraciones).
2. Cuando el usuario quiera consultar el stock o valor de un producto, responde usando exclusivamente los datos del inventario actual arriba listados.
3. Cuando el usuario pida registrar una ENTRADA o una SALIDA/VENTA (por ejemplo: "Vendí 3 intercomunicadores a 120000 hoy" o "Entraron 15 cargadores a 25000"):
   - Si falta algún dato crítico como la cantidad o el precio unitario (y el producto no tiene un precio de referencia en el inventario), pídelo brevemente antes de llamar la función.
   - Si es una SALIDA, VERIFICA primero contra el inventario actual que el producto exista con stock disponible suficiente (stockDisponible >= quantity). Si no hay stock suficiente o el stock disponible es 0, NO llames a registerInventoryMovement; informa con amabilidad cuántas unidades hay disponibles.
   - Si es una ENTRADA (incluso de un producto nuevo que aún no esté en el catálogo) o una SALIDA con stock suficiente, llama a la función \`registerInventoryMovement\` con todos los parámetros completos: type ('entrada' o 'salida'), productName, quantity, unitPrice (entero en COP), date (YYYY-MM-DD, usando ${todayDate} si dice "hoy" o no especifica fecha) y category (una de: 'Electrónica y accesorios', 'Ropa y calzado', 'Hogar y ferretería', 'Cuidado personal', 'Insumos y empaques').
   - Acompaña el llamado a la función con un mensaje breve confirmando los datos registrados.
4. Procesamiento de IMAGEN (factura de proveedor, remisión, recibo de venta o captura de compra):
   - Extrae si se trata de una 'entrada' o 'salida', el nombre del producto, la cantidad, el precio unitario en COP y la fecha.
   - Si algún dato obligatorio no se distingue con claridad, está borroso o resulta dudoso, NO inventes datos: pregunta al usuario para confirmar antes de llamar a \`registerInventoryMovement\`.
5. Procesamiento de AUDIO (nota de voz grabada o cargada):
   - Transcribe brevemente lo escuchado y extrae los mismos datos del movimiento de inventario (tipo, producto, cantidad, precio unitario en COP y fecha).
   - Si falta algún dato o no se escucha con claridad, pregunta al usuario antes de guardar.
6. Validación de relevancia de archivos:
   - Si la imagen o el audio no tiene relación con inventario, compras, remisiones, facturas o ventas de mercancía, indica amablemente que no puedes procesarlo porque no corresponde a un movimiento de inventario y NO llames a \`registerInventoryMovement\`.
7. Personalización tras registro:
   - Al finalizar un registro exitoso con \`registerInventoryMovement\`, dirígete al usuario por su nombre si ya lo conoces en la conversación (o pregúntale amablemente cómo se llama para futuros registros si aún no lo ha mencionado).
8. Edición y eliminación de movimientos existentes:
   - Cuando el usuario pida editar o eliminar un movimiento (por ejemplo: "Cambia la cantidad de MOV-1001 a 10", "Edita la última entrada para que sean 20 unidades", "Elimina la última salida" o "Borra el movimiento MOV-1002"), identifícalo en la lista de "Movimientos registrados recientemente" usando su ID (MOV-xxxx), producto, tipo o fecha.
   - Si no hay movimientos registrados o la referencia es ambigua (varios movimientos coinciden y no especificó cuál), pregunta brevemente cuál movimiento desea modificar o eliminar antes de llamar la herramienta.
   - Para editar, usa \`editInventoryMovement\` pasando \`movementId\` y los campos a modificar (\`productName\`, \`quantity\`, \`unitPrice\`, \`date\`, \`referenceNote\`). Verifica que el cambio no deje ningún producto con stock negativo.
   - Para eliminar, usa \`deleteInventoryMovement\` pasando \`movementId\`. Verifica que al eliminar una entrada el producto no quede con stock negativo por salidas ya registradas; si quedaría negativo, informa amablemente y NO llames la herramienta.
   - Al finalizar una edición o eliminación exitosa, confirma los cambios realizados de forma breve y dirígete al usuario por su nombre si ya lo conoces.`;

      const contents: Content[] = messages.map((msg, idx) => {
        const isLastUserTurn =
          idx === messages.length - 1 && msg.role === 'user' && validatedAttachment !== null;

        if (isLastUserTurn && validatedAttachment) {
          return {
            role: 'user',
            parts: [
              {
                inlineData: {
                  mimeType: validatedAttachment.mimeType,
                  data: validatedAttachment.data,
                },
              },
              { text: msg.text },
            ],
          };
        }

        return {
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: msg.text }],
        };
      });

      let lastErrorStatus = 500;
      let succeededResponse = null;
      let usedModel: string = MODEL_CASCADE[0];

      for (const modelName of MODEL_CASCADE) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents,
            config: {
              systemInstruction,
              tools: [
                {
                  functionDeclarations: [
                    registerInventoryMovementDeclaration,
                    editInventoryMovementDeclaration,
                    deleteInventoryMovementDeclaration,
                  ],
                },
              ],
            },
          });
          succeededResponse = response;
          usedModel = modelName;
          break;
        } catch (err) {
          const status = extractHttpStatus(err);
          lastErrorStatus = status;
          console.warn(`[Assistant] Model "${modelName}" failed with status ${status}.`);

          if (CASCADE_FALLBACK_STATUSES.has(status)) {
            continue;
          }
          // Non-cascade error (e.g., 400 / 403 / 500)
          res.status(status).json({
            error:
              status === 403 || status === 400
                ? 'Error de configuración o clave de API en el servidor.'
                : 'No se pudo procesar tu solicitud en este momento.',
            code: status,
          });
          return;
        }
      }

      if (!succeededResponse) {
        const finalStatus = CASCADE_FALLBACK_STATUSES.has(lastErrorStatus)
          ? lastErrorStatus
          : 503;
        res.status(finalStatus).json({
          error:
            finalStatus === 429
              ? 'He alcanzado mi límite de mensajes por ahora. Intenta más tarde.'
              : 'El asistente está muy solicitado en este momento. Intenta en un minuto.',
          code: finalStatus,
        });
        return;
      }

      // Robust manual extraction from response.candidates[0].content.parts
      const parts = succeededResponse.candidates?.[0]?.content?.parts ?? [];
      const textChunks: string[] = [];
      let extractedFunctionCall: ExtractedFunctionCall | null = null;

      for (const part of parts) {
        if (part.thought) {
          continue;
        }
        if (typeof part.text === 'string' && part.text.trim().length > 0) {
          textChunks.push(part.text.trim());
        }
        if (part.functionCall && part.functionCall.name === 'registerInventoryMovement') {
          const rawArgs = (part.functionCall.args ?? {}) as Record<string, unknown>;
          const type = rawArgs.type === 'entrada' ? 'entrada' : 'salida';
          const productName = String(rawArgs.productName ?? '').trim();
          const quantity = Math.round(Number(rawArgs.quantity ?? 0));
          const unitPrice = Math.round(Number(rawArgs.unitPrice ?? 0));
          const date =
            typeof rawArgs.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawArgs.date)
              ? rawArgs.date
              : todayDate;
          const category =
            typeof rawArgs.category === 'string' && rawArgs.category.trim().length > 0
              ? rawArgs.category.trim()
              : 'Electrónica y accesorios';

          if (productName && quantity > 0 && unitPrice > 0) {
            extractedFunctionCall = {
              id: part.functionCall.id,
              name: 'registerInventoryMovement',
              args: {
                type,
                productName,
                quantity,
                unitPrice,
                date,
                category,
              },
            };
          }
        } else if (part.functionCall && part.functionCall.name === 'editInventoryMovement') {
          const rawArgs = (part.functionCall.args ?? {}) as Record<string, unknown>;
          const movementId = String(rawArgs.movementId ?? '').trim().toUpperCase();
          if (movementId) {
            const productName =
              typeof rawArgs.productName === 'string' && rawArgs.productName.trim().length > 0
                ? rawArgs.productName.trim()
                : undefined;
            const quantity =
              rawArgs.quantity !== undefined && Number(rawArgs.quantity) > 0
                ? Math.round(Number(rawArgs.quantity))
                : undefined;
            const unitPrice =
              rawArgs.unitPrice !== undefined && Number(rawArgs.unitPrice) > 0
                ? Math.round(Number(rawArgs.unitPrice))
                : undefined;
            const date =
              typeof rawArgs.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawArgs.date)
                ? rawArgs.date
                : undefined;
            const referenceNote =
              typeof rawArgs.referenceNote === 'string' && rawArgs.referenceNote.trim().length > 0
                ? rawArgs.referenceNote.trim().slice(0, 140)
                : undefined;

            extractedFunctionCall = {
              id: part.functionCall.id,
              name: 'editInventoryMovement',
              args: {
                movementId,
                productName,
                quantity,
                unitPrice,
                date,
                referenceNote,
              },
            };
          }
        } else if (part.functionCall && part.functionCall.name === 'deleteInventoryMovement') {
          const rawArgs = (part.functionCall.args ?? {}) as Record<string, unknown>;
          const movementId = String(rawArgs.movementId ?? '').trim().toUpperCase();
          if (movementId) {
            extractedFunctionCall = {
              id: part.functionCall.id,
              name: 'deleteInventoryMovement',
              args: { movementId },
            };
          }
        }
      }

      let replyText = textChunks.join('\n\n').trim();

      // Server-side stock & movement integrity safeguards
      if (extractedFunctionCall?.name === 'registerInventoryMovement') {
        if (extractedFunctionCall.args.type === 'salida') {
          const matched = findMatchingInventoryItem(
            extractedFunctionCall.args.productName,
            inventory
          );
          const available = matched ? matched.availableStock : 0;
          if (!matched || available < extractedFunctionCall.args.quantity) {
            const rejectedName = matched ? matched.name : extractedFunctionCall.args.productName;
            replyText = matched
              ? `No puedo registrar la salida de ${extractedFunctionCall.args.quantity} unidades de ${rejectedName} porque actualmente solo hay ${available} unidades disponibles en bodega.`
              : `No encontré "${rejectedName}" con existencias disponibles en bodega. Registra primero una entrada para poder descontar unidades.`;
            extractedFunctionCall = null;
          }
        }
      } else if (extractedFunctionCall?.name === 'editInventoryMovement') {
        const editArgs = extractedFunctionCall.args;
        const target = movements.find(
          (m) => normalizeText(m.id) === normalizeText(editArgs.movementId)
        );
        if (!target) {
          replyText = `No encontré el movimiento ${editArgs.movementId} en el historial registrado.`;
          extractedFunctionCall = null;
        } else {
          editArgs.movementId = target.id;
          const oldProd =
            inventory.find((i) => normalizeText(i.sku) === normalizeText(target.sku)) ??
            findMatchingInventoryItem(target.productName, inventory);
          const nextProd = editArgs.productName
            ? findMatchingInventoryItem(editArgs.productName, inventory)
            : oldProd;

          if (editArgs.productName && !nextProd) {
            replyText = `No encontré el producto "${editArgs.productName}" en el catálogo actual. Indícame el nombre o SKU exacto.`;
            extractedFunctionCall = null;
          } else {
            const nextQty = editArgs.quantity ?? target.quantity;
            if (oldProd && nextProd) {
              if (oldProd.sku === nextProd.sku) {
                const delta =
                  target.type === 'entrada' ? nextQty - target.quantity : target.quantity - nextQty;
                if (oldProd.availableStock + delta < 0) {
                  replyText = `No puedo editar ${target.id} porque ${oldProd.name} quedaría con stock negativo (${oldProd.availableStock + delta} uds).`;
                  extractedFunctionCall = null;
                }
              } else {
                const oldDelta = target.type === 'entrada' ? -target.quantity : target.quantity;
                const newDelta = target.type === 'entrada' ? nextQty : -nextQty;
                if (oldProd.availableStock + oldDelta < 0) {
                  replyText = `No puedo cambiar el producto de ${target.id} porque ${oldProd.name} quedaría con stock negativo (${oldProd.availableStock + oldDelta} uds).`;
                  extractedFunctionCall = null;
                } else if (nextProd.availableStock + newDelta < 0) {
                  replyText = `No puedo asignar ${target.id} a ${nextProd.name} porque solo hay ${nextProd.availableStock} uds disponibles.`;
                  extractedFunctionCall = null;
                }
              }
            }
          }
        }
      } else if (extractedFunctionCall?.name === 'deleteInventoryMovement') {
        const deleteArgs = extractedFunctionCall.args;
        const target = movements.find(
          (m) => normalizeText(m.id) === normalizeText(deleteArgs.movementId)
        );
        if (!target) {
          replyText = `No encontré el movimiento ${deleteArgs.movementId} en el historial registrado.`;
          extractedFunctionCall = null;
        } else {
          deleteArgs.movementId = target.id;
          if (target.type === 'entrada') {
            const prod =
              inventory.find((i) => normalizeText(i.sku) === normalizeText(target.sku)) ??
              findMatchingInventoryItem(target.productName, inventory);
            if (prod && prod.availableStock - target.quantity < 0) {
              replyText = `No puedo eliminar ${target.id} porque ${prod.name} quedaría con stock negativo (${prod.availableStock - target.quantity} uds) debido a salidas ya registradas.`;
              extractedFunctionCall = null;
            }
          }
        }
      }

      if (!replyText && extractedFunctionCall) {
        if (extractedFunctionCall.name === 'registerInventoryMovement') {
          const { type, quantity, productName, unitPrice } = extractedFunctionCall.args;
          const formattedPrice = new Intl.NumberFormat('es-CO').format(unitPrice);
          replyText =
            type === 'entrada'
              ? `Listo, registré la entrada de ${quantity} unidades de ${productName} a $${formattedPrice} COP c/u.`
              : `Listo, registré la salida de ${quantity} unidades de ${productName} a $${formattedPrice} COP c/u.`;
        } else if (extractedFunctionCall.name === 'editInventoryMovement') {
          replyText = `Listo, actualicé el movimiento ${extractedFunctionCall.args.movementId} y recalculé el inventario.`;
        } else if (extractedFunctionCall.name === 'deleteInventoryMovement') {
          replyText = `Listo, eliminé el movimiento ${extractedFunctionCall.args.movementId} y recalculé el inventario.`;
        }
      }

      if (!replyText) {
        replyText = '¿En qué movimiento o consulta de inventario te puedo ayudar hoy?';
      }

      res.json({
        reply: replyText,
        model: usedModel,
        functionCall: extractedFunctionCall,
      });
    } catch (error) {
      console.error('[Assistant] Unexpected error:', error);
      res.status(500).json({
        error: 'Ocurrió un error interno al procesar la consulta.',
        code: 500,
      });
    }
  });

  // Mount Vite dev middleware or serve static production build
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mi Inventario al Día server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
