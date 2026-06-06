// src/index.js

import { runMigrations } from "./db/migrations.js";
import { closePool } from "./db/client.js";
import { startAllTunnels, killAllTunnels } from "./tunnel/manager.js";
import { deactivateAllTunnels, getAllTunnels } from "./db/tunnel-repository.js";
import { config } from "./config/index.js";
import { logger, resetSteps } from "./utils/logger.js";

// ── ANSI helpers (inline, no import needed) ─────────────────────────────────
const C = {
  reset: "\x1b[0m", bold: "\x1b[1m", dim: "\x1b[2m",
  green: "\x1b[92m", red: "\x1b[91m", cyan: "\x1b[96m",
  gray: "\x1b[90m", white: "\x1b[97m", yellow: "\x1b[93m",
};

async function printSummary() {
  const records = await getAllTunnels();

  logger.divider("TUNNEL REGISTRY SUMMARY");
  console.log();

  for (const r of records) {
    const active  = r.is_active;
    const dot     = active ? `${C.green}●${C.reset}` : `${C.red}●${C.reset}`;
    const status  = active ? `${C.green}ACTIVE${C.reset}  ` : `${C.red}INACTIVE${C.reset}`;
    const portStr = `${C.bold}${C.white}:${r.port}${C.reset}`;
    const url     = `${C.cyan}${r.tunnel_base_url}${C.reset}`;

    console.log(`  ${dot} ${status}  Port ${portStr}  →  ${url}`);
    console.log(
      `${C.dim}${C.gray}      id: ${r.id}` +
      `  |  created: ${r.created_at.toISOString()}` +
      `  |  updated: ${r.updated_at.toISOString()}${C.reset}`
    );
    console.log();
  }

  logger.divider();
  console.log();
}

async function shutdown(signal) {
  console.log();
  logger.warn("Main", `Signal received: ${signal}`);
  logger.step("Main", "Killing all tunnel processes...");
  killAllTunnels();
  logger.step("Main", "Marking all tunnels inactive in DB...");
  await deactivateAllTunnels();
  logger.step("Main", "Closing DB pool...");
  await closePool();
  logger.success("Main", "Shutdown complete. Goodbye 👋");
  process.exit(0);
}

async function main() {
  resetSteps();

  // ── Banner ──────────────────────────────────────────────────────────────
  logger.banner(config.ports, config.tunnelName);

  // ── Step 1: DB connection check ─────────────────────────────────────────
  logger.step("Main", "Connecting to PostgreSQL...");
  const { getPool } = await import("./db/client.js");
  const pool = getPool();
  try {
    await pool.query("SELECT 1");
    logger.success("Main", "Database connection established ✓");
  } catch (err) {
    logger.error("Main", `Cannot connect to database: ${err.message}`);
    process.exit(1);
  }

  // ── Step 2: Run migrations ──────────────────────────────────────────────
  logger.step("Main", "Running database migrations...");
  await runMigrations();
  logger.success("Main", "Migrations complete ✓");

  // ── Step 3: Start tunnels ───────────────────────────────────────────────
  logger.step("Main", `Launching devtunnel for ${config.ports.length} port(s)...`);
  await startAllTunnels();
  logger.success("Main", "All tunnels initialized ✓");

  // ── Step 4: Summary ─────────────────────────────────────────────────────
  logger.step("Main", "Fetching registry summary from database...");
  await printSummary();

  // ── Step 5: Keep alive ──────────────────────────────────────────────────
  logger.success("Main", "Tunnel Manager is running. Press Ctrl+C to stop.");
  logger.info("Main", `Other services can read URLs via:\n\n  ${C.cyan}SELECT tunnel_base_url FROM tunnel_registry WHERE port = <port> AND is_active = TRUE;${C.reset}\n`);

  // ── Shutdown hooks ──────────────────────────────────────────────────────
  process.on("SIGINT",  () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((err) => {
  logger.error("Main", `Fatal error: ${err.message}`);
  console.error(err.stack);
  process.exit(1);
});
