// src/db/client.js

import pg from "pg";
import { config } from "../config/index.js";
import { logger } from "../utils/logger.js";

const { Pool } = pg;

let pool = null;

/**
 * Returns the shared PostgreSQL connection pool.
 * Creates it on first call (singleton).
 * @returns {pg.Pool}
 */
export function getPool() {
  if (!pool) {
    logger.db("Client", "Creating PostgreSQL connection pool...");
    pool = new Pool({
      connectionString: config.databaseUrl,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ssl: { rejectUnauthorized: false },
    });

    pool.on("connect", () => {
      logger.db("Client", "New DB connection established");
    });

    pool.on("error", (err) => {
      logger.error("Client", `Unexpected pool error: ${err.message}`);
    });
  }
  return pool;
}

/**
 * Gracefully close the pool.
 */
export async function closePool() {
  if (pool) {
    logger.db("Client", "Closing PostgreSQL connection pool...");
    await pool.end();
    pool = null;
    logger.db("Client", "Pool closed.");
  }
}
