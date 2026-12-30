import "dotenv/config";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { loadConfig } from "./lib/env.js";
import { createSupabaseAdmin, createSupabaseAuth } from "./lib/supabase.js";

const config = loadConfig();
const supabase = createSupabaseAdmin(config);
const supabaseAuth = createSupabaseAuth(config);
// Serve the supplied static frontend from the API host during local use. This
// avoids opening pages as file:// URLs, which browsers correctly block from
// calling an HTTP API.
const frontendDir = fileURLToPath(new URL("../../", import.meta.url));
const app = createApp({ config, supabase, supabaseAuth, frontendDir });

app.listen(config.port, () => {
  console.log(`FarmXT API listening on http://localhost:${config.port}`);
  console.log(`FarmXT website available at http://localhost:${config.port}/final.html`);
});
