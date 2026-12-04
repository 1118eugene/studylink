import crypto from 'crypto';
import bcrypt from 'bcryptjs';

const configuredSecret = String(process.env.AUTH_SECRET || '').trim();
if (!configuredSecret) {
  throw new Error('AUTH_SECRET must be configured before starting the API.');
}
if (Buffer.byteLength(configuredSecret, 'utf8') < 32) {
  throw new Error('AUTH_SECRET must contain at least 32 bytes.');
}

const AUTH_SECRET = configuredSecret;
const PASSWORD_ALGORITHM = 'scrypt';
const PASSWORD_KEY_LENGTH = 64;
const PASSWORD_COST = 12;
const TOKEN_LIFETIME_SECONDS = 12 * 60 * 60;

function base64urlEncode(value) {
  return Buffer.from(value).toString('base64url');
}

function base64urlDecode(value) {
  return Buffer.from(value, 'base64url').toString('utf8');
}

export function hashPassword(password) {
  return bcrypt.hashSync(password, PASSWORD_COST);
}

export function verifyPassword(password, storedValue) {
  if (!storedValue) {
    return false;
  }

  if (/^\$2[aby]\$/.test(String(storedValue))) {
    return bcrypt.compareSync(password, storedValue);
  }

  const [algorithm, salt, storedKey] = String(storedValue).split('$');
  if (algorithm !== PASSWORD_ALGORITHM || !salt || !storedKey) {
    return false;
  }

  const derivedKey = crypto.scryptSync(password, salt, PASSWORD_KEY_LENGTH).toString('hex');
  const storedBuffer = Buffer.from(storedKey, 'hex');
  const derivedBuffer = Buffer.from(derivedKey, 'hex');

  if (storedBuffer.length !== derivedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(storedBuffer, derivedBuffer);
}

export function isStrongPassword(password) {
  return typeof password === 'string'
    && password.length >= 12
    && password.length <= 128
    && /[a-z]/.test(password)
    && /[A-Z]/.test(password)
    && /[0-9]/.test(password)
    && /[^A-Za-z0-9]/.test(password);
}

export function createAuthToken(user, authVersion = 0) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const payload = {
    sub: String(user.id),
    email: user.email,
    name: user.name,
    role: user.role,
    authVersion: Number(authVersion) || 0,
    iat: issuedAt,
    exp: issuedAt + TOKEN_LIFETIME_SECONDS,
  };

  const encodedHeader = base64urlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const encodedPayload = base64urlEncode(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signature = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(signingInput)
    .digest('base64url');

  return `${signingInput}.${signature}`;
}

export function verifyAuthToken(token) {
  if (!token) {
    return null;
  }

  const [encodedHeader, encodedPayload, signature] = String(token).split('.');
  if (!encodedHeader || !encodedPayload || !signature) {
    return null;
  }

  let header;
  try {
    header = JSON.parse(base64urlDecode(encodedHeader));
  } catch {
    return null;
  }
  if (header.alg !== 'HS256' || header.typ !== 'JWT') return null;

  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const expectedSignature = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(signingInput)
    .digest('base64url');

  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);

  if (signatureBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(signatureBuffer, expectedBuffer)) {
    return null;
  }

  try {
    const payload = JSON.parse(base64urlDecode(encodedPayload));
    if (!Number.isFinite(payload.exp) || Math.floor(Date.now() / 1000) >= payload.exp) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export function getBearerToken(authorizationHeader) {
  if (!authorizationHeader) {
    return '';
  }

  const header = String(authorizationHeader).trim();
  if (!header) {
    return '';
  }

  const parts = header.split(/\s+/);
  const [scheme, ...tokenParts] = parts;
  if (scheme.toLowerCase() !== 'bearer' || tokenParts.length === 0) {
    return '';
  }

  return tokenParts.join(' ');
}
