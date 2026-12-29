# LendLoop

Borrow what you need. Lend what you don’t.

A neighbourhood tool-lending board. Neighbours list tools, ask to borrow them, and get notifications and overdue reminders sent by n8n.

**Stack:** Next.js (App Router), Clerk, Convex, n8n, TypeScript.

## How it fits together

```mermaid
flowchart LR
  B[Browser] -->|sign in| C[Clerk]
  B -->|queries and mutations with a Clerk token| X[Convex]
  X -->|signed loan event| N[n8n]
  N -->|signed: claim, sent or failed| X
  N -->|daily, signed: overdue loans| X
  N -.->|mock message| M[Neighbour]
```

- **Convex** holds the data and makes every decision: who may do what, which dates are free, whether a message still needs sending.
- **n8n** only delivers messages. It holds no business rules.
- **Next.js** shows the pages. Hiding a button there is a convenience, never the protection.

| Folder | What is in it |
|---|---|
| `convex/lib/access.ts` | Every permission check |
| `convex/lib/loanRules.ts` | Loan statuses, date rules and overlaps |
| `convex/automation.ts`, `dispatch.ts`, `http.ts` | Message delivery, and the signed calls to and from n8n |
| `n8n/workflows` | Exported workflows, with no secrets |
| `components`, `app` | Pages |
| `tests` | Permissions, loan rules and automation |

## Run it locally

You need Node 22 or later, Docker, and a free [Clerk](https://clerk.com) account.

**1. Install**

```bash
npm install
cp .env.example .env.local
cp n8n/.env.example n8n/.env
```

**2. Set up Clerk**

1. Create an application with email and Google sign-in, and copy its two API keys into `.env.local`.
2. Open the [Convex integration](https://dashboard.clerk.com/apps/setup/convex), choose the application and select **Activate Convex integration**. Copy the Frontend API URL it shows for step 4.
3. Under **Sessions**, add one claim to the session token: `"given_name": "{{user.first_name}}"`. Leave the managed `aud` claim as it is. No email claim is added, so Convex never receives an email address.
4. Under **User & authentication > User model**, check that first and last name is on. Someone who skips it appears as “Neighbour”.

**3. Start Convex**

Leave this running. Choose a **local** deployment, so that Convex can reach n8n on your machine. It fills in the Convex URL in `.env.local`. It stops at a missing variable until you do step 4.

```bash
npm run dev:backend
```

**4. Set the Convex variables**

Create two different secrets with `openssl rand -hex 32`, and put the same two values in `n8n/.env`.

```bash
npx convex env set CLERK_JWT_ISSUER_DOMAIN https://your-app.clerk.accounts.dev
npx convex env set CONVEX_TO_N8N_SECRET first-secret
npx convex env set N8N_TO_CONVEX_SECRET second-secret
npx convex env set N8N_WEBHOOK_URL http://127.0.0.1:5678/webhook/loan-events
```

**5. Start n8n**

This loads the secrets into n8n credentials, imports the four workflows and publishes them. The editor is at http://localhost:5678.

```bash
docker compose --env-file n8n/.env up
```

**6. Start the app**

```bash
npm run dev
```

Open http://localhost:3000 and sign in.

**7. Make yourself an admin**

Sign in once first. Your user ID is in the Clerk dashboard.

```bash
npx convex run users:setRole '{"clerkUserId":"user_...","role":"admin"}'
```

### Checks

```bash
npm test
npm run typecheck
npm run lint
```

## Environment variables

| Name | Where | Secret |
|---|---|---|
| `NEXT_PUBLIC_CONVEX_URL` | `.env.local` | No |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `.env.local` | No |
| `CLERK_SECRET_KEY` | `.env.local` | Yes |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex | No |
| `N8N_WEBHOOK_URL` | Convex | No |
| `CONVEX_TO_N8N_SECRET` | Convex and `n8n/.env` | Yes |
| `N8N_TO_CONVEX_SECRET` | Convex and `n8n/.env` | Yes |
| `CONVEX_SITE_URL` | `n8n/.env` | No |

## The n8n workflows

| Workflow | What it does |
|---|---|
| Request notification | Receives a loan event, checks the signature, claims it, sends a mock message, records the result |
| Overdue reminders | Runs daily at 09:00 UTC, fetches overdue loans, and does the same for each one |
| Signed request to Convex | The one place that signs and retries calls to Convex. The others use it |
| Report failed runs | The error workflow. It records any failed run in Convex for the admin page |

Messages are mocks, as the brief allows: the text appears in the n8n execution and nothing leaves the machine. To send real ones, replace the two nodes marked “(mock)”.

### No duplicates

1. Each message has one row in Convex with a unique key: one per loan and status change, or one per loan and day for reminders.
2. Before sending, a run must **claim** the row. Only one run can hold it at a time.
3. After sending, the run marks it **sent**, which is final. Repeating any call changes nothing.
4. A message that is no longer true is **skipped**: a request notice held up by an outage is not sent once the loan is approved.

One gap remains: if n8n sends a message and then cannot tell Convex, a later run may send it again. A real email provider closes this gap if you pass it the delivery ID as an idempotency key.

### When something fails

- n8n retries each call to Convex three times.
- If n8n is down, Convex tries again after 3, 10, 30 and 60 minutes. The event was saved together with the loan change, so it is not lost.
- After the last try, the loan shows “could not be sent” and the admin page lists the problem.
- A failed reminder does not stop the others. The run still ends as failed, so the error workflow reports it.
- If Convex itself is down, the failed run is still visible in n8n’s execution list.

## Security decisions

- **Access is checked in Convex, in every public function.** Identity comes from the verified Clerk token, never from an argument. A loan you are not part of answers “not found”, so IDs reveal nothing.
- **Nobody can make themselves an admin.** The role is set by an internal function that browsers cannot call.
- **Requests are signed both ways** with HMAC-SHA256 over the time, the endpoint and the exact body. Each direction has its own secret. Signatures older than five minutes are refused, and one made for one endpoint fails on another.
- **Secrets stay out of the code and the workflow files.** n8n keeps them as encrypted credentials. The container that loads them exits, and the one that keeps running has no secrets in its environment.
- **Important actions are recorded** in `auditLog`: who did what, to which listing or loan, and when.
- **Limits:** text lengths, 30-day loans and ten waiting requests per person.

## Data minimization

- Convex stores a first name and a Clerk ID. Email addresses stay in Clerk.
- Visitors see a tool’s name and category. The server never sends them an ID, an owner or a description.
- n8n gets a first name, a tool name and dates. Reminders leave out the start date, because the message doesn’t use it.
- Failure reports contain the workflow, step and run ID, not the error text, which could include personal data.

## What I would change for production

- **Real messages:** look up the address in Clerk at the moment of sending, and pass a delivery ID to the email provider.
- **n8n:** Postgres instead of SQLite, HTTPS, single sign-on for editors, and automatic deletion of old executions, since they contain first names.
- **Alerts:** send failed runs to an on-call channel, not only to the admin page.
- **Secrets:** a secret manager, and support for two valid secrets at once so they can be rotated without downtime.
- **Abuse:** rate limits per user, not only a cap on waiting requests.
- **Scale:** the board loads up to 200 tools; I would add paging and move search to the server.
- **Time zones:** days are counted in UTC. Each neighbourhood should have its own.
- **Deleting an account:** remove the person’s name and listings, and decide how long to keep loans and the audit log.
