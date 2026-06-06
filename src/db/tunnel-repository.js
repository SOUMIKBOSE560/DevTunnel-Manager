// src/db/tunnel-repository.js

import { getPool } from "./client.js";
import { logger } from "../utils/logger.js";

/**
 * @typedef {Object} TunnelRecord
 * @property {number} id
 * @property {number} port
 * @property {string} tunnel_base_url
 * @property {string|null} tunnel_name
 * @property {boolean} is_active
 * @property {Date} created_at
 * @property {Date} updated_at
 */

/**
 * Upsert a tunnel record by port.
 * - If port exists → UPDATE tunnel_base_url, tunnel_name, is_active, updated_at.
 * - If port does not exist → INSERT new row.
 *
 * @param {number} port
 * @param {string} tunnelBaseUrl
 * @param {string|null} tunnelName
 * @returns {Promise<TunnelRecord>}
 */
export async function upsertTunnelRecord(port, tunnelBaseUrl, tunnelName) {
  const pool = getPool();

  logger.db("Repository", `Checking existing record for port ${port}...`);

  const existing = await pool.query(
    "SELECT id FROM tunnel_registry WHERE port = $1",
    [port]
  );

  const isUpdate = existing.rowCount > 0;

  if (isUpdate) {
    logger.db("Repository", `Port ${port} found in DB → will UPDATE record`);
  } else {
    logger.db("Repository", `Port ${port} not found in DB → will INSERT new record`);
  }

  const sql = `
    INSERT INTO tunnel_registry (port, tunnel_base_url, tunnel_name, is_active)
    VALUES ($1, $2, $3, TRUE)
    ON CONFLICT (port)
    DO UPDATE SET
      tunnel_base_url = EXCLUDED.tunnel_base_url,
      tunnel_name     = EXCLUDED.tunnel_name,
      is_active       = TRUE,
      updated_at      = NOW()
    RETURNING *;
  `;

  const result = await pool.query(sql, [port, tunnelBaseUrl, tunnelName ?? null]);
  const record = result.rows[0];

  if (isUpdate) {
    logger.success("Repository", `Updated record for port ${port} (id=${record.id})`);
  } else {
    logger.success("Repository", `Inserted new record for port ${port} (id=${record.id})`);
  }

  return record;
}

/**
 * Fetch a single tunnel record by port.
 * @param {number} port
 * @returns {Promise<TunnelRecord|null>}
 */
export async function getTunnelByPort(port) {
  const pool = getPool();
  const result = await pool.query(
    "SELECT * FROM tunnel_registry WHERE port = $1",
    [port]
  );
  return result.rows[0] ?? null;
}

/**
 * Fetch all tunnel records.
 * @returns {Promise<TunnelRecord[]>}
 */
export async function getAllTunnels() {
  const pool = getPool();
  const result = await pool.query(
    "SELECT * FROM tunnel_registry ORDER BY port ASC"
  );
  return result.rows;
}

/**
 * Mark all ports as inactive (used on clean shutdown).
 * @returns {Promise<void>}
 */
export async function deactivateAllTunnels() {
  const pool = getPool();
  logger.db("Repository", "Marking all tunnels as inactive...");
  const res = await pool.query(
    "UPDATE tunnel_registry SET is_active = FALSE, updated_at = NOW()"
  );
  logger.db("Repository", `${res.rowCount} tunnel(s) marked inactive.`);
}
