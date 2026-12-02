import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

export const AUTH_COOKIE_NAME = 'barber_token';
export const OWNER_COOKIE_NAME = 'owner_token';
const TOKEN_EXPIRES_IN_SECONDS = 7 * 24 * 60 * 60;

export interface AuthTokenPayload {
  barberId: string;
}

export interface OwnerTokenPayload {
  ownerId: string;
}

export interface AuthenticatedRequest extends Request {
  barberId: string;
}

export interface AuthenticatedOwnerRequest extends Request {
  ownerId: string;
}

export function signAuthToken(barberId: string): string {
  return jwt.sign({ barberId }, env.JWT_SECRET, { expiresIn: TOKEN_EXPIRES_IN_SECONDS });
}

export function signOwnerToken(ownerId: string): string {
  return jwt.sign({ ownerId }, env.JWT_SECRET, { expiresIn: TOKEN_EXPIRES_IN_SECONDS });
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET);
  if (typeof decoded !== 'object' || decoded === null || typeof decoded.barberId !== 'string') {
    throw new HttpError(401, 'Invalid authentication token', { code: 'UNAUTHORIZED' });
  }
  return { barberId: decoded.barberId };
}

export function verifyOwnerToken(token: string): OwnerTokenPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET);
  if (typeof decoded !== 'object' || decoded === null || typeof decoded.ownerId !== 'string') {
    throw new HttpError(401, 'Invalid owner authentication token', { code: 'UNAUTHORIZED' });
  }
  return { ownerId: decoded.ownerId };
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env.NODE_ENV === 'production',
    path: '/',
  };
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(AUTH_COOKIE_NAME, token, {
    ...cookieOptions(),
    maxAge: TOKEN_EXPIRES_IN_SECONDS * 1000,
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, cookieOptions());
}

export function setOwnerCookie(res: Response, token: string): void {
  res.cookie(OWNER_COOKIE_NAME, token, {
    ...cookieOptions(),
    maxAge: TOKEN_EXPIRES_IN_SECONDS * 1000,
  });
}

export function clearOwnerCookie(res: Response): void {
  res.clearCookie(OWNER_COOKIE_NAME, cookieOptions());
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const ownerToken = req.cookies?.[OWNER_COOKIE_NAME];
  if (typeof ownerToken === 'string' && ownerToken) {
    try {
      verifyOwnerToken(ownerToken);
      next(
        new HttpError(403, 'Shop owners cannot access barber routes while signed in as owner', {
          code: 'FORBIDDEN_ROLE',
        }),
      );
      return;
    } catch {
      // Ignore invalid/stale owner token
    }
  }

  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof token !== 'string' || !token) {
    next(new HttpError(401, 'Authentication required', { code: 'UNAUTHORIZED' }));
    return;
  }

  try {
    const payload = verifyAuthToken(token);
    (req as AuthenticatedRequest).barberId = payload.barberId;
    next();
  } catch {
    next(new HttpError(401, 'Invalid or expired authentication token', { code: 'UNAUTHORIZED' }));
  }
}

export function requireOwnerAuth(req: Request, _res: Response, next: NextFunction): void {
  const barberToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof barberToken === 'string' && barberToken) {
    try {
      verifyAuthToken(barberToken);
      next(
        new HttpError(403, 'Barbers cannot access the shop owner interface', {
          code: 'FORBIDDEN_ROLE',
        }),
      );
      return;
    } catch {
      // Ignore invalid/stale barber token
    }
  }

  const token = req.cookies?.[OWNER_COOKIE_NAME];
  if (typeof token !== 'string' || !token) {
    next(new HttpError(401, 'Shop owner authentication required', { code: 'UNAUTHORIZED' }));
    return;
  }

  try {
    const payload = verifyOwnerToken(token);
    (req as AuthenticatedOwnerRequest).ownerId = payload.ownerId;
    next();
  } catch {
    next(
      new HttpError(401, 'Invalid or expired owner authentication token', { code: 'UNAUTHORIZED' }),
    );
  }
}
