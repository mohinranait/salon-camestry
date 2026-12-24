import { jwtVerify, SignJWT } from 'jose';

// Kept free of Node-only imports so `proxy.ts` can verify sessions too.

export const SESSION_COOKIE = 'sc_admin_session';

export type SessionPayload = {
  sub: string;
  email: string;
  name: string;
  role: string;
  /** Fingerprint of the password the session was opened with, so changing the password ends it. */
  pwd: string;
};

function secretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('AUTH_SECRET must be set to a random string of at least 32 characters');
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload) {
  return new SignJWT({ email: payload.email, name: payload.name, role: payload.role, pwd: payload.pwd })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(secretKey());
}

export async function verifySession(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ['HS256'] });
    if (!payload.sub) return null;
    return {
      sub: payload.sub,
      email: String(payload.email ?? ''),
      name: String(payload.name ?? ''),
      role: String(payload.role ?? 'admin'),
      pwd: String(payload.pwd ?? ''),
    };
  } catch {
    return null;
  }
}
