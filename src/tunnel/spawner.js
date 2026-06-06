// src/tunnel/spawner.js

import { spawn } from "child_process";
import { config } from "../config/index.js";
import { logger } from "../utils/logger.js";

// Matches URLs like: https://abc-5000.inc1.devtunnels.ms
// OR without port suffix: https://abc.inc1.devtunnels.ms
const DEVTUNNEL_URL_REGEX =
  /https:\/\/[a-z0-9-]+-(\d+)\.(?:inc\d+|use\d+|euw\d+|asse\d+|aue\d+)\.devtunnels\.ms/gi;

// Also match base URL without port suffix (single-port tunnels)
const DEVTUNNEL_BASE_REGEX =
  /https:\/\/([a-z0-9-]+)\.(?:inc\d+|use\d+|euw\d+|asse\d+|aue\d+)\.devtunnels\.ms/i;

/**
 * Spawns a SINGLE devtunnel host process for ALL configured ports.
 * devtunnel exposes all registered ports in one command — running
 * separate processes per port causes "Batch update not supported" error.
 *
 * Resolves with a map of port → public URL once all port URLs are detected,
 * or after a timeout with whatever was found.
 *
 * @returns {Promise<{ urlMap: Map<number, string>; process: import('child_process').ChildProcess }>}
 */
export function spawnAllTunnels() {
  return new Promise((resolve, reject) => {
    const ports = config.ports;

    // Named tunnel: just `devtunnel host <name>` — it exposes all registered ports
    // Unnamed: one process per port using --url (fallback)
    const args = config.tunnelName
      ? ["host", config.tunnelName]
      : ["host", ...ports.flatMap((p) => ["--port-number", String(p)])];

    logger.tunnel("Spawner", `Spawning single process: devtunnel ${args.join(" ")}`);
    logger.debug("Spawner", `Expecting URLs for ports: ${ports.join(", ")}`);
    logger.debug("Spawner", `Timeout: ${config.tunnelStartTimeoutMs}ms`);

    const proc = spawn("devtunnel", args, { stdio: ["ignore", "pipe", "pipe"] });

    /** @type {Map<number, string>} port → full public URL */
    const urlMap = new Map();
    let baseUrl = null;
    let resolved = false;

    const tryResolve = (chunk) => {
      const text = chunk.toString();

      // Log raw devtunnel output line by line
      text.split("\n").forEach((line) => {
        const trimmed = line.trim();
        if (trimmed) logger.debug("devtunnel", trimmed);
      });

      // Extract all port-specific URLs from this chunk (e.g. abc-5000.inc1.devtunnels.ms)
      const portMatches = [...text.matchAll(DEVTUNNEL_URL_REGEX)];
      for (const m of portMatches) {
        const url  = m[0].trim();
        const port = parseInt(m[1], 10);
        if (ports.includes(port) && !urlMap.has(port)) {
          urlMap.set(port, url);
          logger.tunnel("Spawner", `🔗 Port ${port} → ${url}`);
        }
      }

      // Also capture base URL (no port suffix) for single-port or base tunnel URL
      if (!baseUrl) {
        const baseMatch = text.match(DEVTUNNEL_BASE_REGEX);
        if (baseMatch) baseUrl = baseMatch[0].trim();
      }

      // Resolve once we have URLs for all ports
      if (!resolved && urlMap.size === ports.length) {
        resolved = true;
        logger.success("Spawner", `All ${ports.length} port URL(s) detected ✓`);
        resolve({ urlMap, baseUrl, process: proc });
      }
    };

    proc.stdout.on("data", tryResolve);
    proc.stderr.on("data", tryResolve);

    proc.on("error", (err) => {
      if (!resolved) {
        logger.error("Spawner", `devtunnel process error: ${err.message}`);
        reject(new Error(`devtunnel spawn error: ${err.message}`));
      }
    });

    proc.on("exit", (code) => {
      if (!resolved) {
        logger.error("Spawner", `devtunnel exited early (code ${code ?? "?"})`);
        reject(new Error(`devtunnel exited early with code ${code}`));
      }
    });

    // Timeout — resolve with whatever we have (partial URLs)
    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        if (urlMap.size > 0) {
          logger.warn(
            "Spawner",
            `Timeout — only got ${urlMap.size}/${ports.length} URL(s). Continuing with partial results.`
          );
          resolve({ urlMap, baseUrl, process: proc });
        } else {
          proc.kill();
          logger.error("Spawner", `Timeout after ${config.tunnelStartTimeoutMs}ms — no URLs detected`);
          reject(new Error(`Timeout: devtunnel did not emit any URLs within ${config.tunnelStartTimeoutMs}ms`));
        }
      }
    }, config.tunnelStartTimeoutMs);
  });
}
