import type { Env } from './index';

const sessions = new Map<string, { expiry: number }>();
const csrfTokens = new Map<string, number>();
const loginAttempts = new Map<string, { count: number; lockoutUntil: number }>();

export async function verifyPassword(password: string, env: Env): Promise<boolean> {
  const expected = env.ADMIN_PASSWORD;
  if (!expected) return false;
  if (password.length !== expected.length) return false;
  let result = 0;
  for (let i = 0; i < password.length; i++) {
    result |= password.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return result === 0;
}

export async function createSession(env: Env): Promise<string> {
  const token = crypto.randomUUID();
  sessions.set(token, { expiry: Date.now() + 86400 * 1000 });
  return token;
}

export async function getSession(request: Request, env: Env): Promise<boolean> {
  const cookie = request.headers.get('cookie') || '';
  const match = cookie.match(/(?:^|;\s*)session=([^;]+)/);
  if (!match) return false;
  const token = match[1];
  const session = sessions.get(token);
  if (!session || session.expiry < Date.now()) {
    sessions.delete(token);
    return false;
  }
  return true;
}

export function generateCsrf(): string {
  const token = crypto.randomUUID();
  csrfTokens.set(token, Date.now() + 600 * 1000); // 10 minutes
  return token;
}

export function validateCsrf(token: string): boolean {
  if (!token) return false;
  const expiry = csrfTokens.get(token);
  if (!expiry || expiry < Date.now()) {
    csrfTokens.delete(token);
    return false;
  }
  return true;
}

export async function rateLimitLogin(ip: string): Promise<boolean> {
  const now = Date.now();
  const record = loginAttempts.get(ip);
  if (record && record.lockoutUntil > now) return false;

  if (!record) {
    loginAttempts.set(ip, { count: 1, lockoutUntil: 0 });
    return true;
  }

  record.count += 1;
  if (record.count >= 5) {
    record.lockoutUntil = now + 15 * 60 * 1000; // 15-minute lockout
  }
  loginAttempts.set(ip, record);
  return true;
}

export function clearLoginAttempts(ip: string): void {
  loginAttempts.delete(ip);
}