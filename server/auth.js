import crypto from 'node:crypto';
import { verifyPassword } from './seed.js';

export const SESSION_IDLE_MS = 30 * 60 * 1000; // 30 minutes inactivity timeout

export function createAuthHelpers(db, sessionIdleMs = SESSION_IDLE_MS) {
  function cleanExpiredSessions() {
    db.prepare('DELETE FROM staff_sessions WHERE expires_at <= ?').run(Date.now());
  }

  function login(username, password) {
    cleanExpiredSessions();
    const normalized = String(username || '').trim().toLowerCase();
    if (!normalized || !password) return null;

    const user = db
      .prepare('SELECT id, username, name, role, password_hash FROM staff_users WHERE lower(username) = ?')
      .get(normalized);

    if (!user || !verifyPassword(String(password), user.password_hash)) {
      return null;
    }

    const token = crypto.randomBytes(32).toString('hex');
    const now = Date.now();
    const expiresAt = now + sessionIdleMs;

    db.prepare(
      'INSERT INTO staff_sessions (token, user_id, created_at, last_active_at, expires_at) VALUES (?, ?, ?, ?, ?)'
    ).run(token, user.id, now, now, expiresAt);

    return {
      token,
      expiresAt,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
      },
    };
  }

  function getSession(token) {
    if (!token) return null;
    const now = Date.now();
    const row = db
      .prepare(
        `SELECT s.token, s.expires_at, u.id, u.username, u.name, u.role
         FROM staff_sessions s
         JOIN staff_users u ON u.id = s.user_id
         WHERE s.token = ?`
      )
      .get(token);

    if (!row) return null;
    if (row.expires_at <= now) {
      db.prepare('DELETE FROM staff_sessions WHERE token = ?').run(token);
      return null;
    }

    const nextExpires = now + sessionIdleMs;
    db.prepare('UPDATE staff_sessions SET last_active_at = ?, expires_at = ? WHERE token = ?').run(
      now,
      nextExpires,
      token
    );

    return {
      token: row.token,
      expiresAt: nextExpires,
      user: {
        id: row.id,
        username: row.username,
        name: row.name,
        role: row.role,
      },
    };
  }

  function logout(token) {
    if (!token) return;
    db.prepare('DELETE FROM staff_sessions WHERE token = ?').run(token);
  }

  function extractToken(req) {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }
    return '';
  }

  function requireStaff(req, res, next) {
    const token = extractToken(req);
    const session = getSession(token);
    if (!session) {
      return res.status(401).json({ error: 'Authentication required. Please sign in again.' });
    }
    req.staffSession = session;
    req.staffUser = session.user;
    return next();
  }

  function requireManager(req, res, next) {
    if (!req.staffUser || req.staffUser.role !== 'manager') {
      return res.status(403).json({ error: 'Manager role required for this action.' });
    }
    return next();
  }

  return {
    login,
    getSession,
    logout,
    requireStaff,
    requireManager,
  };
}
