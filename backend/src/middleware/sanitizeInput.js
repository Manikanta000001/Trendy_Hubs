const BLOCKED_KEY = /[.$]/;

function clean(value) {
  if (Array.isArray(value)) return value.map(clean);
  if (!value || typeof value !== "object") return value;

  const result = {};
  for (const [key, child] of Object.entries(value)) {
    // MongoDB operator keys and dotted keys must never come from client input.
    if (BLOCKED_KEY.test(key) || key.startsWith("$")) continue;
    result[key] = clean(child);
  }
  return result;
}

export function sanitizeInput(req, _res, next) {
  if (req.body && typeof req.body === "object") req.body = clean(req.body);
  if (req.params && typeof req.params === "object") req.params = clean(req.params);
  next();
}
