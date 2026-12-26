/** @file server/src/middleware/error.js - Converts failures into the shared API error envelope. @owner A @author A (written with ChatGPT during the foundation task) @explain Routes can pass an error to this middleware and clients receive the same JSON shape every time. Unexpected errors are not returned with stack traces. @dependsOn Express @usedBy server/src/app.js and route handlers @contract docs/CONTRACTS.md @status real @nextOwner B */
export function errorHandler(error, _request, response, _next) {
  const status = Number(error.status) || 500;
  const code = error.code || (status === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR');
  const message = status === 500 ? 'The server could not complete the request.' : error.message;
  response.status(status).json({ error: { code, message } });
}
