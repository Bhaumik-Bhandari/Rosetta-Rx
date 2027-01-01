// Keep the guard set after success. A failed save can be retried.
export function beginSave(guard) {
  if (guard.current) return false;
  guard.current = true;
  return true;
}

export function allowSaveRetry(guard) {
  guard.current = false;
}
