// src/config/index.js

export const config = {
  /**
   * Ports to expose via devtunnel.
   * Add or remove ports as needed.
   */
  ports: [5000, 5001, 5002],

  /**
   * Named devtunnel ID.
   * Run once: `devtunnel create <name> --allow-anonymous`
   * Then set the name here.
   * If left null, a temporary (random URL) tunnel is used per port.
   */
  tunnelName: "my-tunnel",

  /**
   * PostgreSQL connection URI.
   */
  databaseUrl:
    "postgres://avnadmin:AVNS_hmyWgiOzQ8Ify1gBVbn@pg-30327ae6-binabose252-df8c.i.aivencloud.com:13597/defaultdb?sslmode=no-verify",

  /**
   * How long (ms) to wait for devtunnel to print its URL before timing out.
   */
  tunnelStartTimeoutMs: 20_000,
};
