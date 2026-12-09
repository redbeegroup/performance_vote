# Retreat Performance Voting

Mobile voting for the Management Retreat performances, with an admin portal and projector screens.
One Docker stack: the web app and its PostgreSQL database.

## 1. Install

```bash
cp .env.example .env
```

Edit `.env`:

| Setting | Meaning |
|---|---|
| `APP_URL` | Public address, used in invite links: `https://performance.corexlab.net` |
| `APP_PORT` | Port published on the Docker host (default `8080`) |
| `APP_SECRET` | Long random text (`openssl rand -hex 32`). Encrypts the saved SMTP password. Do not change it later |
| `POSTGRES_PASSWORD` | Database password. The database is not reachable from outside the stack |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First admin account, created on the first start only (8+ characters) |

```bash
docker compose up -d --build
```

```bash
docker compose logs -f app
```

The app applies database changes and loads the starting data (3 companies, 20 groups, 11 C-Suites, 5 rules, 4 prizes) on first start.

### Portainer (image from GitHub)

Every push to `main` runs `.github/workflows/docker-image.yml`, which tests the code and publishes `ghcr.io/redbeegroup/performance_vote:latest`.
In Portainer add a stack from this repository with compose path `docker-compose.portainer.yml` and set the variables listed at the top of that file. To update, push to `main`, wait for the workflow, then use *Pull and redeploy* on the stack.

## 2. NPMPlus

| Field | Value |
|---|---|
| Domain | `performance.corexlab.net` |
| Scheme | `http` |
| Forward host | IP address of the Docker host |
| Forward port | `8080` (the `APP_PORT` value) |
| SSL | Request a certificate, enable Force SSL |

Local address: `http://<docker-host-ip>:8080`. WebSocket support is not needed.

## 3. Before the event

1. Sign in at `https://performance.corexlab.net` with the admin account.
2. **SMTP & account**: enter the mail server, save, send a test email.
3. **Companies**: add or rename companies.
4. **Performers**: for each group set Group ID, Group Name, Performance Title, Company and the voter email.
5. **Voters & invites**: enter each C-Suite email, then *Send invite to all not yet active*.
6. Each voter opens the link on their phone and creates a password.
7. Rehearse, then press **Reset all votes** on *Voting control*.

## 4. Event day

| Step | Where |
|---|---|
| Show who is performing and how many have voted | Projector: *Live voting screen* (F11 for full screen) |
| Open voting when a performance ends, close it after the voting window | *Voting control* |
| See who has not voted yet | *Voting control*, "Show N not voted" |
| Check totals, ranking, voter-by-group table, download Excel | *Results* (admin only) |
| Announce winners | Projector: *Final result screen*. On *Voting control* choose a company or Grand Prize, then reveal one prize at a time. Marks are hidden on this screen unless you tick "Show marks on the final result screen" |

## Rules built in

- C-Suite voters mark every group. A performer group marks every group except its own.
- A group can be marked only while the admin has it open. Marks can be changed until it is closed.
- A voter account is active on one device: a new sign-in signs the earlier device out. The admin account may be signed in on several devices (control laptop and projector).
- Total = sum of all marks. Equal totals share a rank and prize, and the next rank is still awarded.
- First, Second and Third Prize are awarded in each company. The Grand Prize goes to the highest total of all groups, and that group keeps its company prize.
- Marking rules cannot be changed once any vote exists.

## Maintenance

Back up the database:

```bash
docker compose exec db pg_dump -U retreat retreat > backup.sql
```

Update after changing files:

```bash
docker compose up -d --build
```

Forgotten admin password: there is no email reset for the admin. Ask for help before deleting anything; the database volume `dbdata` holds all votes.

## Development and tests

```bash
npm install
```

```bash
npm test
```

End-to-end test against a running stack with the test mail catcher (`docker compose --profile test up -d`). It resets all votes, so run it only on a test installation:

```bash
node scripts/e2e.cjs
```
