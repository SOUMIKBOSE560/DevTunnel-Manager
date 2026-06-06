// src/db/migrations.js

import { getPool } from "./client.js";
import { logger } from "../utils/logger.js";

const CREATE_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS tunnel_registry (
    id              SERIAL        PRIMARY KEY,
    port            INTEGER       NOT NULL UNIQUE,
    tunnel_base_url TEXT          NOT NULL,
    tunnel_name     TEXT,
    is_active       BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
  );

  CREATE OR REPLACE FUNCTION update_updated_at_column()
  RETURNS TRIGGER AS $$
  BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
  END;
  $$ LANGUAGE plpgsql;

  DO $$
  BEGIN
    IF NOT EXISTS (
      SELECT 1 FROM pg_trigger
      WHERE tgname = 'set_updated_at_tunnel_registry'
    ) THEN
      CREATE TRIGGER set_updated_at_tunnel_registry
      BEFORE UPDATE ON tunnel_registry
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
  END;
  $$;
`;

/**
 * Runs all migrations.
 * Safe to call on every startup — uses IF NOT EXISTS guards.
 */
export async function runMigrations() {
  const pool = getPool();
  const client = await pool.connect();
  try {
    logger.db("Migrations", "Checking if table 'tunnel_registry' exists...");
    await client.query(CREATE_TABLE_SQL);
    logger.db("Migrations", "Table 'tunnel_registry' ready ✓");
    logger.db("Migrations", "Trigger 'set_updated_at_tunnel_registry' ready ✓");
  } finally {
    client.release();
  }
}
