import type { Request, Response, NextFunction } from 'express';
import { env } from '../config';

/**
 * Bearer token auth for relay endpoints.
 * If RELAY_AUTH_TOKEN is not set, all requests pass through (local dev / Tailscale).
 */
export function relayAuth(req: Request, res: Response, next: NextFunction): void {
  const token = env.RELAY_AUTH_TOKEN;

  if (!token) {
    next();
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authorization header with Bearer token required' });
    return;
  }

  const provided = authHeader.slice(7);
  if (provided !== token) {
    res.status(403).json({ error: 'Invalid auth token' });
    return;
  }

  next();
}
