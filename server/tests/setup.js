/** @file server/tests/setup.js - Enables demo-only routes in the integration test process. @explain Tests need the guarded tamper endpoint so they can prove the audit chain detects a change. The setting applies only to the Jest process and is never written to an environment file. @dependsOn Jest @usedBy server/jest.config.js @contract none @status real */
process.env.DEMO_MODE = 'true';
