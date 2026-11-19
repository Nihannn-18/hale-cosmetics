# Deployment

How to put Hale Cosmetics on one server with HTTPS, nightly backups and a tested way back. The setup lives in `deploy/`: a production Docker Compose file, the proxy's configuration, and the backup and restore scripts. It is the "one server with Docker Compose" option in `05-decisions-and-open-questions.md` (about 7 to 10 US dollars a month).

## What runs

```
internet --> Caddy (ports 80 and 443; HTTPS by itself)
               |-- /api and /media --> the API (Spring Boot)  --> PostgreSQL 17
               '-- everything else  --> the website (Next.js)
backup service: every night, a copy of the database and the product photos into ./backups
```

- **One domain** serves the website and the API (Caddy splits them by path), so the browser never makes a cross-site request and the login cookie stays on one site.
- **Only Caddy is reachable from outside.** The database, the API and the website are on a private Docker network with no published ports.
- **Secrets** (the database password, the login signing key, the owner's first password) are only in `deploy/.env` on the server. They are never in an image or in Git.
- The API's description (OpenAPI) is **off** on the server.

## What you need

- A Linux server with Docker Engine and the Docker Compose plugin (for example Ubuntu 24.04 with 2 vCPU and 4 GB, from any provider).
- A domain name whose **A record points at the server's address** before the first start (Caddy asks Let's Encrypt for the certificate when it starts, and Let's Encrypt must be able to reach the server on ports 80 and 443).
- The server's firewall open for ports **22** (SSH), **80** and **443**, and nothing else.

## First start

On the server:

```bash
git clone <the repository's address> hale-cosmetics
cd hale-cosmetics/deploy
cp .env.example .env
chmod 600 .env
nano .env        # fill in DOMAIN, DB_PASSWORD, JWT_SECRET, OWNER_EMAIL, OWNER_PASSWORD and the business details
docker compose up -d --build
```

Generate the secrets with `openssl rand -base64 24 | tr -d '/+='` (the database password) and `openssl rand -hex 32` (the signing key). **Choose the owner's password now**: it is used once, to create the owner's account the first time the API starts, and changing it in `.env` later changes nothing (the owner can be given a new password only by an administrator of the database).

The first start builds the images, which takes several minutes. Then:

```bash
docker compose ps          # every service should be "running" and the API and database "healthy"
docker compose logs -f backend      # Ctrl+C to leave
```

Open `https://<your domain>`: the landing page. The dashboard is at `https://<your domain>/admin/login`.

## Updating

```bash
cd hale-cosmetics/deploy
docker compose exec backup bash /backup/backup.sh    # a backup first, always
git pull
docker compose up -d --build
```

The database changes of a new version (Flyway migrations) are applied by the API when it starts. A migration that has been released is never edited; new changes are new migrations.

## Backups

- **Every night at 02:00 (Colombo time)** the `backup` service writes `hale-YYYYMMDD-HHMMSS.sql.gz` (the whole database) and `hale-uploads-YYYYMMDD-HHMMSS.tar.gz` (the product photos, which are files and not in the database) into `deploy/backups/` on the server. It then removes the backups that are 7 days old or more, so the last seven nights stay. Only after a good new backup are old ones removed, so a failing backup never costs the ones that still work.
- **A backup on the same machine does not survive the machine.** Copy `deploy/backups/` somewhere else now and then: from the owner's own computer, `rsync -av user@server:hale-cosmetics/deploy/backups/ ~/hale-backups/` (or `scp`) once a week is enough to start.
- To take one by hand: `docker compose exec backup bash /backup/backup.sh`. To see that they are being made: `ls -l backups/` and `docker compose logs backup` (a failure is written there as `BACKUP FAILED`).

## Restoring

**Everything entered since the backup is lost**, so use the newest good backup, and take a backup of the broken state first if there is anything worth keeping.

```bash
cd hale-cosmetics/deploy
ls backups/                                             # pick a backup
bash restore.sh backups/hale-20261120-020000.sql.gz     # the database only
bash restore.sh backups/hale-20261120-020000.sql.gz backups/hale-uploads-20261120-020000.tar.gz    # and the photos
```

It asks you to type `RESTORE`, stops the website and the API, replaces the database (in one transaction: a damaged file leaves it empty, not half-filled, so run it again with a good file), starts everything again, and tells you when it is done. Give the API a minute, then look at the site.

**On a new server:** install Docker, clone the repository, create `deploy/.env` (the same values), run `docker compose up -d --build`, copy the backup files into `deploy/backups/`, then run `restore.sh` as above. Point the domain at the new server's address first.

## How it is tested

- **Every time the browser journeys run** (`make e2e`, and the "Browser journeys" check in CI), a real backup of the database those journeys made, with real orders, appointments and invoices in it, is restored into a brand new PostgreSQL and compared with the original: every table row by row, and every sequence (so order and invoice numbers carry on from where they were). It also checks the seven-day rule: a backup a week old is removed, one a day younger stays, and a file that is not a backup is never touched. Any difference fails the check.
- **`make deploy-check`** tries this whole setup on your own computer (needs Docker; several minutes the first time) and removes it again: it builds both images, starts all five services, checks the site and the API through Caddy over HTTPS, checks that the API's health and description, the database and the API's own port are **not** reachable, signs the owner in through the proxy (the cookie must be `Secure`, `httpOnly` and `SameSite=Strict`), takes a backup, makes a change, restores the backup with `restore.sh` and checks that the change is gone and the owner can still sign in.
- **What cannot be tried on a computer:** the real certificate from Let's Encrypt (it needs a real domain and a real server), and a copy to another machine. Check the first deployment by opening the site in a browser and looking at the padlock.

## Looking after it

- **Logs:** `docker compose logs --tail 100 backend` (or `frontend`, `caddy`, `db`, `backup`).
- **Is it up:** `docker compose ps`. The API's health is checked every 15 seconds; Docker restarts a service that stops (`restart: unless-stopped`).
- **Disk:** the database, the photos, the certificates and the backups are Docker volumes and `deploy/backups/`. `docker system df` shows how much Docker uses. Backups are small (a compressed copy of a salon's data).
- **Updates of the machine:** keep the operating system patched (on Ubuntu, `unattended-upgrades`), and update the images now and then with `docker compose pull db caddy && docker compose up -d --build`.
- **Changing the business details, fees or bank account:** edit `deploy/.env`, then `docker compose up -d` (it recreates only what changed).
- **Rotating `JWT_SECRET`** signs everyone out (customers and the owner); the owner signs in again. The owner's password cannot be changed through `.env` after the first start.

## Known limits

- One server, no standby: if it is down, the site is down until it is back or restored elsewhere.
- No monitoring or alerts: nobody is told if the site or a backup fails; `docker compose ps` and the logs are how you find out.
- The backups are on the server until they are copied off it.
- No email: the system sends no messages (orders and bookings are followed by reference number, and the owner uses the WhatsApp button).
