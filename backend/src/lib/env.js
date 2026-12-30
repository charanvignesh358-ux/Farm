import { AppError } from "./errors.js";

const required = ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"];

export function loadConfig(env = process.env) {
  const missing = required.filter((name) => !env[name]);
  if (missing.length) {
    throw new AppError(500, "CONFIGURATION_ERROR", `Missing required environment variables: ${missing.join(", ")}`);
  }

  let supabaseUrl;
  try {
    supabaseUrl = new URL(env.SUPABASE_URL).toString().replace(/\/$/, "");
  } catch {
    throw new AppError(500, "CONFIGURATION_ERROR", "SUPABASE_URL must be a valid URL");
  }

  const port = Number(env.PORT ?? 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new AppError(500, "CONFIGURATION_ERROR", "PORT must be an integer from 1 to 65535");
  }

  // Keep the bundled local website (served on the API port) working without
  // weakening production CORS. Additional deployed frontend origins still
  // come only from CORS_ORIGIN.
  const localOrigins = [
    `http://localhost:${port}`,
    `http://127.0.0.1:${port}`,
    "http://localhost:5500",
    "http://127.0.0.1:5500"
  ];
  const configuredOrigins = (env.CORS_ORIGIN ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    port,
    supabaseUrl,
    supabaseAnonKey: env.SUPABASE_ANON_KEY,
    supabaseServiceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
    corsOrigins: [...new Set([...localOrigins, ...configuredOrigins])]
  };
}
