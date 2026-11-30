import { SignJWT, jwtVerify } from 'jose';
import type { Role } from '../types';

export const SESSION_COOKIE = 'mh_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 8;

/** Invitation links live for 7 days; verification links for 24 hours. */
export const INVITATION_TTL_SECONDS = 60 * 60 * 24 * 7;
export const VERIFICATION_TTL_SECONDS = 60 * 60 * 24;

export interface SessionClaims {
  sub: string;
  role: Role;
}

function secretKey(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(claims: SessionClaims, secret: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ role: claims.role })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(claims.sub)
    .setIssuedAt(now)
    .setExpirationTime(now + SESSION_TTL_SECONDS)
    .setJti(crypto.randomUUID())
    .sign(secretKey(secret));
}

/** 256-bit URL-safe token for invitation / verification links. */
export function createOpaqueToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Only the digest is persisted, so a database leak cannot be replayed. */
export async function hashOpaqueToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifySessionToken(
  token: string,
  secret: string,
): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(secret), { algorithms: ['HS256'] });
    if (!payload.sub || typeof payload.role !== 'string') return null;
    if (!['ADMIN', 'TEACHER', 'STUDENT'].includes(payload.role)) return null;
    return { sub: payload.sub, role: payload.role as Role };
  } catch {
    return null;
  }
}
