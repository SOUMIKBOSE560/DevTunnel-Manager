// src/tunnel/manager.js

import { config } from "../config/index.js";
import { spawnAllTunnels } from "./spawner.js";
import { upsertTunnelRecord } from "../db/tunnel-repository.js";
import { logger } from "../utils/logger.js";

/**
 * @typedef {Object} TunnelSession
 * @property {number} port
 * @property {string} url
 * @property {string|null} baseUrl
 * @property {import('child_process').ChildProcess} process
 */

/** @type {TunnelSession[]} shared process ref stored once */
let tunnelProcess = null;

/**
 * Start ONE devtunnel process for ALL configured ports,
 * parse each port's URL from output, persist all to DB.
 */
export async function startAllTunnels() {
  const total = config.ports.length;
  logger.info("Manager", `Starting tunnel for ${total} port(s): ${config.ports.join(", ")}`);
  logger.tunnel("Manager", "Launching single devtunnel host process...");
  logger.divider();

  const { urlMap, baseUrl, process: proc } = await spawnAllTunnels();

  tunnelProcess = proc;

  proc.on("exit", (code) => {
    logger.warn("Manager", `devtunnel process exited (code ${code ?? "?"})`);
  });

  logger.divider("PERSISTING TO DATABASE");

  let successCount = 0;

  for (let i = 0; i < config.ports.length; i++) {
    const port = config.ports[i];
    logger.step("Manager", `Processing port ${port} (${i + 1} of ${total})`);

    const url = urlMap.get(port);

    if (!url) {
      logger.warn("Manager", `No URL captured for port ${port} — skipping DB persist`);
      logger.divider();
      continue;
    }

    try {
      logger.tunnel("Manager", `Port ${port} URL: ${url}`);
      logger.db("Manager", `Persisting record for port ${port}...`);

      const record = await upsertTunnelRecord(
        port,
        url,
        config.tunnelName ?? null
      );

      const createdMs = new Date(record.created_at).getTime();
      const updatedMs = new Date(record.updated_at).getTime();
      const action = Math.abs(updatedMs - createdMs) < 1000 ? "CREATED" : "UPDATED";

      logger.success("Manager", `[${action}] Port ${port} → ${url} (DB id: ${record.id})`);
      successCount++;
    } catch (err) {
      logger.error("Manager", `DB persist failed for port ${port}: ${err.message}`);
    }

    logger.divider();
  }

  const failed = total - successCount;
  logger.info(
    "Manager",
    `${successCount}/${total} tunnel(s) persisted${failed > 0 ? ` (${failed} failed)` : " ✓"}`
  );
}

/**
 * Kill the tunnel process.
 */
export function killAllTunnels() {
  if (tunnelProcess) {
    logger.warn("Manager", "Killing devtunnel process...");
    try { tunnelProcess.kill(); } catch (_) {}
    tunnelProcess = null;
  }
}
