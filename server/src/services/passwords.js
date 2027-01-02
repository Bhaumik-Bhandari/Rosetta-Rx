/**
 * @file server/src/services/passwords.js - Password hashing helper backed by bcryptjs.
 * @owner A
 * @author A (written with AI assistance)
 * @explain Centralizes bcrypt password hashing so server code and integration tests reuse the server workspace dependency without duplicating bcryptjs in the client workspace.
 * @dependsOn bcryptjs
 * @usedBy offlineFlow.integration.test.js
 * @contract none
 * @status real
 */
import bcrypt from 'bcryptjs';

export function hashPassword(password, rounds = 10) {
  return bcrypt.hash(password, rounds);
}

export function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}
