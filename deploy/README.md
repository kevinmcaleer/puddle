# Deploying Puddle

Puddle is a static site: everything runs in the browser, so the server only hands out files. The image is nginx serving the built app, for `linux/amd64` and `linux/arm64`, so it runs on a cluster or a Raspberry Pi. A Cloudflare Tunnel puts it on `puddle.kevspowertools.com` without opening a port.

## The image

CI publishes `ghcr.io/kevinmcaleer/puddle` on every push to `main`, tagged `latest` and with the commit SHA.

To build it yourself:

```sh
docker build -t puddle .
docker run --rm -p 8088:8080 --read-only --tmpfs /tmp puddle
```

Then open <http://localhost:8088>. The build downloads DuckDB's `json` and `parquet` extensions from extensions.duckdb.org (see below). Where that site can't be reached, add `--build-arg FETCH_EXTENSIONS=0`. JSON and Parquet then load from extensions.duckdb.org at run time instead.

What the server does (`deploy/nginx.conf`):

- Every response carries `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`, so the page is cross-origin isolated.
- `.wasm` is served as `application/wasm`, and responses are gzipped.
- Hashed files (`/assets/`, `/duckdb-extensions/<version>/`) are cached for a year. `index.html`, `sw.js`, `precache.json` and the manifest are always revalidated, so a deploy shows on the next visit.
- `/docs/` is the user guide, built from `docs/` with Sphinx in its own build stage (the screenshots are committed, so the build needs no browser).
- `/tutorial-data/` passes the taxi tutorial's two files (`trip-data/yellow_tripdata_2024-01.parquet`, `misc/taxi_zone_lookup.csv`) through from the TLC at `d37ci6vzurychx.cloudfront.net`, Range headers and all, without keeping them. The TLC's host sends no CORS headers, so browsers can't read them from there. nginx looks the host up when a request comes, using the DNS servers in the container's `/etc/resolv.conf` (written to `/tmp/puddle-resolver.conf` at start-up by `deploy/30-puddle-resolver.sh`), so Puddle still starts with no internet connection; only **Start the taxi tutorial** needs one. Any other path there answers 404.
- `/healthz` answers `ok` for health checks. The container runs as a non-root user and works with a read-only root file system when `/tmp` is writable.

## Docker Compose

`compose.yaml` in the repository root runs Puddle with a restart policy, a read-only root file system and a health check on `/healthz`. From the repository root:

```sh
docker compose up -d
```

Then open <http://localhost:8088>. Compose uses the `puddle:latest` image you built with `docker build -t puddle .`, and builds it from the Dockerfile if it isn't there. After pulling new code, `docker compose up -d --build` rebuilds it.

These settings can go in the environment or in a `.env` file next to `compose.yaml`; `.env.example` lists them all (`cp .env.example .env` to start one):

| Variable | Default | What it does |
| --- | --- | --- |
| `PUDDLE_IMAGE` | `puddle:latest` | The image to run. Set `ghcr.io/kevinmcaleer/puddle:latest` to run the one CI publishes; the `autoupdate` profile keeps it current (see [Updating on its own](#updating-on-its-own)) |
| `PUDDLE_PORT` | `8088` | The port Puddle answers on, on the host |
| `FETCH_EXTENSIONS` | `1` | Set `0` to build where extensions.duckdb.org can't be reached (see below) |
| `COMPOSE_PROFILES` | none (`tunnel,autoupdate` in `.env.example`) | The optional services plain `docker compose up` starts too: `tunnel`, `autoupdate`, `runner`, `connect`, comma separated |
| `CLOUDFLARE_TUNNEL_TOKEN` | none | The tunnel's token, for the `tunnel` profile (see [The tunnel](#the-tunnel)) |
| `CLOUDFLARED_IMAGE` | `cloudflare/cloudflared:latest` | The cloudflared image; set a release tag to pin it |
| `PUDDLE_UPDATE_INTERVAL` | `300` | Seconds between Watchtower's checks for a new image, for the `autoupdate` profile |
| `WATCHTOWER_IMAGE` | `nickfedor/watchtower:1.25.1` | The Watchtower image |

### Updating on its own

With `autoupdate` in `COMPOSE_PROFILES` (the template has it), the stack follows `main`: a merged pull request is live a few minutes later, with no one touching the node.

```
merge to main -> CI (.github/workflows/ci.yml, job "Publish the image") -> ghcr.io/kevinmcaleer/puddle:latest
              -> Watchtower on each node (checks every 5 minutes) -> pulls the image, recreates the puddle container
```

The `watchtower` service ([the maintained fork](https://github.com/nicholas-fedor/watchtower) of containrrr/watchtower, which is archived) checks the registry for a newer image of each container labelled `com.centurylinklabs.watchtower.enable=true`: Puddle, and puddle-connect when the `connect` profile runs. When there is one, it pulls it, recreates that container on it and removes the old image. It never touches cloudflared, the runner or anything else on the host. The images are public, so no `docker login` is needed.

To turn it on for a node that already runs the stack:

1. In `.env`, set `PUDDLE_IMAGE=ghcr.io/kevinmcaleer/puddle:latest` (a locally built `puddle:latest` has nothing to pull) and add `autoupdate` to `COMPOSE_PROFILES`, for example `COMPOSE_PROFILES=tunnel,autoupdate`. For puddle-connect, set `PUDDLE_CONNECT_IMAGE=ghcr.io/kevinmcaleer/puddle-connect:latest` too.
2. `docker compose pull && docker compose up -d`
3. Check it: `docker compose logs -f watchtower` shows each check. After the next merge has published, the log says `Found new ghcr.io/kevinmcaleer/puddle:latest image` and `docker compose ps` shows the puddle container's age reset.

Watchtower needs the Docker socket, which gives it control of Docker on that node; that is how it recreates containers. Only run images you trust in this stack.

To hold one build, set `PUDDLE_IMAGE=ghcr.io/kevinmcaleer/puddle:<commit SHA>` (CI tags every image with the commit it was built from) and take `autoupdate` out of `COMPOSE_PROFILES`, then `docker compose up -d --remove-orphans`. Put both back to follow `main` again.

With several nodes, each one's Watchtower updates its own Puddle within one check of the others. Recreating the container takes a few seconds, and Cloudflare sends requests to the other replicas meanwhile. Open browsers keep the version they loaded until the next visit (the service worker revalidates on each load).

## Scheduled runs (puddle-run)

The editor is browser-only, so nothing runs while the browser is closed. `puddle-run` is a second, small container that runs the same project files on the Pi, with the same compiler, on DuckDB's native build (fast on arm64, and it can load DuckDB's database and S3 extensions later).

1. Put each project file where the runner can see it: export it from the editor's project menu (`.puddle.json`) into a folder, say `/srv/puddle/projects`, and put its source files beside it or in a `sources/` folder there. A source read from somewhere else gets its path in the editor: select the source node and fill in **Path to this file** under *On the runner* (absolute, or relative to the project file). A file set (a folder read as one table) is found by its folder's name the same way, or by **Path to the folder**; each run reads the files in it that the set's pattern matches.
2. Set when it runs in the editor's **Project** tab, **Run on a schedule**, in cron syntax: `0 3 * * *` is 03:00 every day, `*/15 * * * 1-5` every quarter hour on weekdays. A project with no schedule is never run from the folder.
3. Start the runner next to Puddle:

   ```sh
   PUDDLE_PROJECTS=/srv/puddle/projects docker compose --profile runner up -d
   ```

   It reads the folder every 30 seconds (`PUDDLE_RUNNER_POLL`), so a project saved or changed there is picked up without a restart. Times follow `TZ` (default `Europe/London`).

Each run writes every Output node's file (CSV, TSV, JSON, NDJSON or Parquet; Excel and clipboard outputs are skipped for now) into `out/` next to the project files, with `<project>.run.json` (what ran, rows per output, every rule's result) and the quality report as `<project>.quality.md`, `.quality.json` and `.quality.html`: the same report the editor's **Write quality report** writes, with every rule's result and, for each node Fix all ran on, the issues analysis found and which were fixed or ignored. A failing `fail` rule holds that export back, as it does in the browser; the run log says which rule.

One-off runs and checks:

```sh
docker run --rm -v /srv/puddle/projects:/projects puddle-run:latest check /projects/orders.puddle.json
docker run --rm -v /srv/puddle/projects:/projects puddle-run:latest run /projects/orders.puddle.json
docker run --rm -v /srv/puddle/projects:/projects puddle-run:latest analyse /projects/sources/orders.csv
```

`check` also looks at each source file it finds and says when one no longer looks like the format the project reads it as (a `.csv` that is now JSON, say), and exits 1. `analyse <file>` needs no project: it reads a file as the editor would and lists the issues the Issues panel would show, each with its severity, how many rows it touches and the fix Fix all would apply; it exits 1 when there is something to fix.

Without Docker, `npm run build:runner` builds `dist-runner/puddle-run.mjs`, and `node dist-runner/puddle-run.mjs watch /srv/puddle/projects` runs it on any machine with Node 22 or later (pdf.js, which reads PDF sources, needs it; the native DuckDB binding and the database clients are downloaded by `npm ci` for the machine's own platform).

### Databases on the runner

A project's connection sources (**Add › From database**) run on the runner too: the same drivers puddle-connect carries are built into the image and run in-process, so the runner needs no service and no network path to the browser. A table copied nightly is an Output node writing Parquet from a connection source; the run log (`<project>.run.json`) says how many rows each connection gave.

Secrets never travel in a project file (the editor never writes one there, and the runner refuses a file that holds one). Give them to the runner in one of two ways:

- A JSON file, `{ "<connection name>": "<secret>" }`, kept outside the repository with mode 600, named by `PUDDLE_SECRETS_FILE` in `.env`; compose mounts it read-only at the path `PUDDLE_SECRETS` names inside the container. Until one is given, the empty `/dev/null` is mounted.
- A variable per connection, `PUDDLE_SECRET_<NAME>`: the connection's name upper-cased, with every run of characters other than letters and digits as one `_` (`Shop DB` → `PUDDLE_SECRET_SHOP_DB`). A variable wins over the file.

A connection with no secret is reported by `puddle-run check`, and its sources are skipped at run time with the same message. A database file (SQLite, LibSQL) is found by the path on the connection, or by its name beside the project file or under `sources/`, inside the project's folder only. A connection that reaches the database from the browser (DuckDB files, OAuth sign-ins) can't be read by the runner yet.

```sh
cat > /srv/puddle/secrets.json <<'JSON'
{ "Shop DB": "the-password" }
JSON
chmod 600 /srv/puddle/secrets.json
PUDDLE_PROJECTS=/srv/puddle/projects PUDDLE_SECRETS_FILE=/srv/puddle/secrets.json docker compose --profile runner up -d
docker run --rm --network host -v /srv/puddle/projects:/projects -v /srv/puddle/secrets.json:/run/secrets.json:ro -e PUDDLE_SECRETS=/run/secrets.json puddle-run:latest check /projects/orders.puddle.json
```

### Schemas in a pipeline (puddle-run schema)

`puddle-run schema` does the Schema view's jobs from the command line, on a project file or a plain `.dbml` file, so a repository that keeps its database design as DBML can check it and generate from it in CI. It needs no DuckDB and reads no data.

```sh
node dist-runner/puddle-run.mjs schema shop.dbml --check
node dist-runner/puddle-run.mjs schema shop.puddle.json --ddl postgres schema.sql --records
node dist-runner/puddle-run.mjs schema shop.dbml --docs schema.html --docs-md schema.md --mermaid schema.mmd
node dist-runner/puddle-run.mjs schema shop.dbml --diff old/shop.dbml --migration postgres migration.sql
```

| Option | Writes |
| --- | --- |
| `--check` | nothing; prints each DBML error with its line and column, and exits 1 if there are any |
| `--dbml <out.dbml>` | the DBML as Puddle writes it (normalised) |
| `--ddl <dialect> <out.sql>` | the CREATE script for `duckdb`, `postgres`, `mysql`, `sqlite` or `sqlserver`; `--records` adds the INSERTs for the DBML's records |
| `--docs <out.html>`, `--docs-md <out.md>` | the docs page, as Export › Docs writes it, without the diagrams (drawing them needs a browser) |
| `--mermaid <out.mmd>` | the diagram as a Mermaid `erDiagram` |
| `--diff <older>` | prints what changed since an older project or `.dbml` file; with `--migration <dialect> <out.sql>`, the script that takes the older schema to this one, with lossy changes marked |

It exits 0 when everything worked, 1 on DBML errors or a file it can't read, and 2 on arguments it doesn't understand. A GitHub Actions job that fails a pull request on a DBML error and commits the regenerated SQL and docs:

```yaml
name: Schema
on:
  pull_request:
    paths: ['db/schema.dbml']
permissions:
  contents: write
jobs:
  schema:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          ref: ${{ github.head_ref }}
      - uses: actions/checkout@v4
        with:
          repository: kevinmcaleer/puddle
          path: .puddle
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci && npm run build:runner
        working-directory: .puddle
      - name: Check the DBML
        run: node .puddle/dist-runner/puddle-run.mjs schema db/schema.dbml --check
      - name: Write the SQL and docs
        run: node .puddle/dist-runner/puddle-run.mjs schema db/schema.dbml --ddl postgres db/schema.sql --docs-md db/schema.md
      - name: Commit them if they changed
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add db/schema.sql db/schema.md
          git diff --cached --quiet || (git commit -m "Regenerate schema SQL and docs" && git push)
```

## The tunnel

A Cloudflare Tunnel puts Puddle on `puddle.kevspowertools.com` without opening a port: cloudflared, in the stack's `cloudflared` service, connects out to Cloudflare and passes requests to the `puddle` service on the stack's own network.

1. In Cloudflare Zero Trust, go to Networks, then Tunnels, and create a tunnel (type Cloudflared). On the install step, copy the token: the long string after `--token` in any of the install commands. You don't need to run those commands; compose runs cloudflared.
2. On the tunnel's **Public hostname** tab (**Published application routes** in newer dashboards), add one: subdomain `puddle`, domain `kevspowertools.com`, service type `HTTP`, URL `puddle:8080`. `puddle` is the compose service name, which cloudflared resolves on the stack's network, and `8080` the port nginx listens on inside the container (not `PUDDLE_PORT`, which is the host's). Cloudflare creates the DNS record for the hostname.
3. Next to `compose.yaml`, make your `.env` from the template and put the token in it:

   ```sh
   cp .env.example .env
   chmod 600 .env
   # edit .env: CLOUDFLARE_TUNNEL_TOKEN=<token>
   ```

   `.env` is gitignored. Keep the token out of the repository, chat and screenshots: anyone with it can run a connector that serves your hostname. If it leaks, refresh it on the tunnel's page in the dashboard (which disconnects the connectors using the old one) and update `.env` on every node.
4. Start the stack:

   ```sh
   docker compose up -d
   ```

   The template sets `COMPOSE_PROFILES=tunnel`, so plain `up` starts cloudflared with Puddle; it connects once Puddle's health check passes. Without a `.env` (or with `tunnel` taken out of `COMPOSE_PROFILES`) only Puddle starts. `docker compose --profile tunnel up -d` still works when the token comes from the environment instead. With `tunnel` listed and no token, cloudflared exits and restarts until one is set, so fill in the token or take the profile out.
5. Check it: `docker compose logs cloudflared` should say `Registered tunnel connection` (four times, one per Cloudflare edge connection), and the tunnel shows **Healthy** in the dashboard.

### Several nodes

To serve Puddle from more than one Raspberry Pi, run the same stack with the same `.env`, and so the same token, on each. Every cloudflared started with one tunnel's token is a replica of that tunnel: the dashboard lists each node under the tunnel's connectors, Cloudflare sends each request to one of the connected replicas, and when a node goes down the others carry on serving `puddle.kevspowertools.com`. Nothing else changes: the public hostname stays `http://puddle:8080`, which each replica resolves to the Puddle on its own node.

This works because Puddle is a static site and keeps nothing on the server, so it doesn't matter which node answers. Two things to watch:

- Run the `runner` profile on one node only, or every schedule runs once per node and their outputs overwrite each other. Leave `runner` out of `COMPOSE_PROFILES` on the others.
- `connect` (puddle-connect) keeps no state either, so it can run on each node, but give every node the same `PUDDLE_CONNECT_TOKEN` and `PUDDLE_CONNECT_ALLOW`: a browser can reach any replica.

With the `autoupdate` profile the nodes update themselves (see [Updating on its own](#updating-on-its-own)). Without it, update them one at a time (`docker compose pull && docker compose up -d` on each), so one is always serving.

Check that the headers survive the tunnel:

```sh
curl -sI https://puddle.kevspowertools.com/ | grep -i cross-origin
```

Both isolation headers should appear. In the browser console, `crossOriginIsolated` should be `true`. Don't turn on Cloudflare features that rewrite responses, such as Rocket Loader or email obfuscation. The largest file is DuckDB's WASM engine (about 36 MB), well within what Cloudflare passes and caches.

## Databases (puddle-connect)

A browser cannot open a connection to PostgreSQL, MySQL and most other databases, so Puddle reads them through puddle-connect, a small service that speaks the database protocols and streams rows back as Arrow. It is not a proxy: it has no route that fetches a URL, only drivers that open databases, and on a server it reaches only the hosts you list. Two ways to run it:

- **On your own computer**, next to the database (or a database file): `npx puddle-connect --origin https://puddle.kevspowertools.com`. It binds to `127.0.0.1:8765`, needs no token there, answers only the origins given (and the local development ones), and may read database files under the folder it was started in (`--files` for others). Puddle finds it at `localhost:8765` and offers **On this computer** under **Where it runs**.
- **On the Pi**, with the `connect` profile:

  ```sh
  docker compose --profile connect up -d
  ```

  with, in `.env`:

  ```
  PUDDLE_CONNECT_TOKEN=<a long random string>
  PUDDLE_CONNECT_ALLOW=db.local,10.0.0.0/8
  ```

  The service refuses to start without `PUDDLE_CONNECT_TOKEN` (the other profiles, and plain `docker compose up`, run without it); every request must carry it as a bearer token, and Puddle asks for it once under **Where it runs** and keeps it in the tab only. `PUDDLE_CONNECT_ALLOW` lists the hosts, `*.suffixes`, addresses or CIDR ranges the drivers may reach; empty reaches nothing, and loopback or the Pi's own network are never implied. Database files go in `PUDDLE_CONNECT_DATA` (default `./data`), the only folder the file drivers read. `PUDDLE_CONNECT_TIMEOUT` (seconds, default 60) bounds each read, as does a row cap and at most four reads at once. The service keeps no state and logs only the route, driver and host, never a secret or a row.

  nginx proxies `/connect/` to it; the tunnel's public hostname needs nothing more. Put **Cloudflare Access** on `https://puddle.kevspowertools.com/connect/*` too (Zero Trust, then Access, then Applications: a self-hosted application for that path with a policy allowing your login), so the tunnel asks for your login before the token is even checked.

## DuckDB extensions

DuckDB-WASM reads JSON and Parquet through extensions that it normally downloads from extensions.duckdb.org. The image includes them instead: `scripts/fetch-duckdb-extensions.mjs` downloads them at build time for the bundled DuckDB version into `duckdb-extensions/<version>/<platform>/`, and writes a `manifest.json`. On start, the app checks that manifest and points DuckDB at the site's own copy, so loading these formats sends no request off the site. Run `npm run fetch-extensions` to get the same locally.

## Offline

After the first visit, a service worker keeps the app, the engine and the extensions, and Puddle opens and runs with no network. Each deploy has its own cache, and the old one is removed once the new one is ready. Data files are never cached: they're read from your disk each time.

## Browser support and memory

- Puddle runs in Chrome, Edge, Firefox and Safari. CI runs the whole Playwright suite in Chromium and Firefox on every pull request and in WebKit (Safari's engine) nightly, and the container tests, including offline use, in Chromium and Firefox. Locally `npm run e2e` uses Chromium; set `E2E_BROWSERS=firefox` (or `chromium,firefox,webkit`) after `npx playwright install firefox webkit` to run the others.
- Only Chrome and Edge keep access to files between visits (the File System Access API), so a reopened project reconnects with one click. Firefox and Safari can't: Puddle says so in a note on the canvas, and each file is chosen again from its node.
- Copying an export to the clipboard asks for the clipboard during the click and fills it once the export has run, which is what Safari and Firefox require. A browser that refuses gets a message to export a file instead.
- Where the origin private file system isn't available, DuckDB keeps everything in memory instead of spilling large intermediate results to it.
- DuckDB runs single-threaded (the `eh` bundle). The multi-threaded `coi` bundle is off because its worker threads can't read files chosen in the browser. The isolation headers stay so it can return later without a hosting change.
- Source files are read from disk in pieces, so a file can be larger than memory. Intermediate results live in the tab's WebAssembly memory, which tops out at 4 GB.
- Exports are written into DuckDB's memory and then handed to the browser as one file, so an export needs about twice its size in free memory. A 290 MB CSV exports comfortably.

### Memory ceiling by browser

The large-file check (`a file big enough to be scanned in parallel is read in full` in `e2e/engine.spec.ts`) loads and counts a 1.2 million row, 100 MB CSV. CI runs it in every browser on each pull request.

| Browser | Large-file check (100 MB CSV) | Ceiling |
| --- | --- | --- |
| Chromium | Passes | WebAssembly memory tops out at 4 GB |
| Firefox | Runs in CI | Not yet measured |
| WebKit (Safari) | Runs in CI nightly | Not yet measured. Safari is known to reclaim memory from busy tabs sooner, so expect a lower ceiling |

To measure a ceiling, raise `rows` in that test until it fails and record the largest size that passed here.

