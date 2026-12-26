/** @file server/src/middleware/roles.js - Limits route access by user role. @owner A @author A (written with ChatGPT during the foundation task) @explain Role guards keep patient, worker, doctor, and supervisor routes explicit. They rely on claims added by authenticate. @dependsOn Express request and authenticate @usedBy protected server routes @contract docs/CONTRACTS.md @status real @nextOwner B */
export function requireRole(...roles) {
  return (request, response, next) => {
    if (!request.user || !roles.includes(request.user.role)) {
      return response.status(403).json({ error: { code: 'FORBIDDEN', message: 'This role cannot use this action.' } });
    }
    return next();
  };
}
