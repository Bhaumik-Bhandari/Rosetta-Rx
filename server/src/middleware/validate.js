/** @file server/src/middleware/validate.js - Validates request bodies against shared schemas. @owner A @author A (written with ChatGPT during the foundation task) @explain This middleware runs Ajv before route logic and returns the project error shape on invalid input. A route supplies the schema it expects. @dependsOn shared/validate.js @usedBy server route modules @contract docs/CONTRACTS.md @status real @nextOwner B */
import { validateAgainstSchema } from '../../../shared/validate.js';

export function validateBody(schema) {
  return (request, response, next) => {
    const result = validateAgainstSchema(schema, request.body);
    if (!result.valid) {
      return response.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Request body does not match the required shape.', details: result.errors } });
    }
    return next();
  };
}
