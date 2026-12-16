const REQUIRED_ENV = ["MONGODB_URI", "JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"];

export function validateEnv() {
  const missing = REQUIRED_ENV.filter((key) => !process.env[key]?.trim());
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  if (
    process.env.NODE_ENV === "production" &&
    (process.env.JWT_ACCESS_SECRET.length < 32 ||
      process.env.JWT_REFRESH_SECRET.length < 32)
  ) {
    throw new Error("JWT secrets must be at least 32 characters in production.");
  }
}
