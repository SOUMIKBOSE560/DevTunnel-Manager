# Tunnel Manager

Automatically starts `devtunnel` for configured ports, persists URLs to PostgreSQL, and upserts on re-runs.

## Project Structure

```
tunnel-manager/
├── src/
│   ├── config/
│   │   └── index.js          # ports[], tunnelName, databaseUrl
│   ├── db/
│   │   ├── client.js         # pg Pool singleton
│   │   ├── migrations.js     # CREATE TABLE IF NOT EXISTS
│   │   └── tunnel-repository.js  # upsert / get / list
│   ├── tunnel/
│   │   ├── spawner.js        # spawns devtunnel process, parses URL
│   │   └── manager.js        # orchestrates all ports
│   ├── utils/
│   │   └── logger.js
│   └── index.js              # entry point
└── package.json
```

## Setup

```bash
npm install
```

### One-time: create a named devtunnel (for stable URLs)
```bash
devtunnel user login
devtunnel create my-tunnel --allow-anonymous
devtunnel port create my-tunnel -p 5000 --protocol https
devtunnel port create my-tunnel -p 5001 --protocol https
devtunnel port create my-tunnel -p 5002 --protocol https
```

Set `tunnelName: "my-tunnel"` in `src/config/index.js`.

## Run

```bash
node src/index.js
```

## DB Schema: `tunnel_registry`

| Column           | Type        | Notes                        |
|------------------|-------------|------------------------------|
| id               | SERIAL PK   |                              |
| port             | INTEGER     | UNIQUE                       |
| tunnel_base_url  | TEXT        | Updated on each run          |
| tunnel_name      | TEXT        | devtunnel name or null       |
| is_active        | BOOLEAN     | FALSE on shutdown            |
| created_at       | TIMESTAMPTZ | Set on insert                |
| updated_at       | TIMESTAMPTZ | Auto-updated via trigger     |

## Config (`src/config/index.js`)

| Key                  | Description                                    |
|----------------------|------------------------------------------------|
| `ports`              | Array of local ports to expose                 |
| `tunnelName`         | Named devtunnel ID (null = temp/random URLs)   |
| `databaseUrl`        | PostgreSQL connection string                   |
| `tunnelStartTimeoutMs` | How long to wait for URL from devtunnel      |

## Other apps reading the URL

```js
// Any service can do:
SELECT tunnel_base_url FROM tunnel_registry WHERE port = 5000 AND is_active = TRUE;
```
