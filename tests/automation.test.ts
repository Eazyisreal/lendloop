import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import { sign, SIGNATURE_HEADER, TIMESTAMP_HEADER } from "../convex/lib/signing";
import { lendDrill, neighbourhood, TODAY, type Neighbourhood } from "./setup";

const SECRET = "test-n8n-to-convex";

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(`${TODAY}T09:00:00Z`) });
  vi.stubEnv("N8N_TO_CONVEX_SECRET", SECRET);
  vi.stubEnv("CONVEX_TO_N8N_SECRET", "test-convex-to-n8n");
  vi.stubEnv("N8N_WEBHOOK_URL", "http://n8n.test/webhook/loan-events");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function call(
  t: Neighbourhood["t"],
  path: string,
  body: unknown,
  { secret = SECRET, signedPath = path, ageSeconds = 0 } = {},
) {
  const raw = JSON.stringify(body);
  const timestamp = String(Math.floor(Date.now() / 1000) - ageSeconds);
  return await t.fetch(path, {
    method: "POST",
    body: raw,
    headers: {
      [TIMESTAMP_HEADER]: timestamp,
      [SIGNATURE_HEADER]: await sign(secret, { timestamp, target: signedPath, body: raw }),
    },
  });
}

async function overdueLoan() {
  const world = await neighbourhood();
  const loanId = await lendDrill(world, TODAY, "2027-03-11");
  vi.setSystemTime(new Date("2027-03-13T09:00:00Z"));
  return { ...world, loanId };
}

async function fetchReminders(t: Neighbourhood["t"]) {
  const response = await call(t, "/automation/overdue-loans", {});
  return ((await response.json()) as { reminders: { deliveryId: string }[] }).reminders;
}

test("unsigned, wrongly signed, old and redirected requests are refused", async () => {
  const { t } = await neighbourhood();
  const path = "/automation/overdue-loans";
  expect((await t.fetch(path, { method: "POST", body: "{}" })).status).toBe(401);
  expect((await call(t, path, {}, { secret: "wrong" })).status).toBe(401);
  expect((await call(t, path, {}, { ageSeconds: 600 })).status).toBe(401);
  expect((await call(t, path, {}, { signedPath: "/automation/failures" })).status).toBe(401);
  expect((await call(t, path, {})).status).toBe(200);
});

test("a reminder carries only the fields the message needs", async () => {
  const { t } = await overdueLoan();
  expect(await fetchReminders(t)).toEqual([
    {
      deliveryId: expect.any(String),
      event: "overdue",
      recipientFirstName: "Tunde",
      toolName: "Cordless drill",
      endDate: "2027-03-11",
      daysOverdue: 2,
    },
  ]);
});

test("running the reminder workflow twice sends one reminder a day", async () => {
  const { t } = await overdueLoan();
  const [first] = await fetchReminders(t);
  const [again] = await fetchReminders(t);
  expect(again?.deliveryId).toBe(first?.deliveryId);

  const claim = async (runId: string) =>
    (await call(t, "/automation/deliveries/claim", { deliveryId: first!.deliveryId, runId })).json();
  expect(await claim("run-1")).toMatchObject({ proceed: true });
  expect(await claim("run-1")).toMatchObject({ proceed: true });
  expect(await claim("run-2")).toMatchObject({ proceed: false, status: "sending" });

  const sent = { deliveryId: first!.deliveryId, runId: "run-1", outcome: "sent" };
  await call(t, "/automation/deliveries/complete", sent);
  await call(t, "/automation/deliveries/complete", { ...sent, outcome: "failed" });
  expect(await claim("run-2")).toMatchObject({ proceed: false, status: "sent" });
  expect(await fetchReminders(t)).toEqual([]);

  vi.setSystemTime(new Date("2027-03-14T09:00:00Z"));
  expect(await fetchReminders(t)).toHaveLength(1);
});

test("no reminder goes out if the tool came back after the list was fetched", async () => {
  const { t, ada, loanId } = await overdueLoan();
  const [reminder] = await fetchReminders(t);
  await ada.mutation(api.loans.act, { loanId, action: "return" });
  const claim = await call(t, "/automation/deliveries/claim", {
    deliveryId: reminder!.deliveryId,
    runId: "run-1",
  });
  expect(await claim.json()).toEqual({ proceed: false, status: "skipped" });
});

test("a request notice held up by an outage is dropped once the loan is approved", async () => {
  const world = await neighbourhood();
  const loanId = await lendDrill(world, TODAY, TODAY);
  const requestNotice = await world.t.run(async (ctx) =>
    ctx.db
      .query("deliveries")
      .withIndex("by_key", (q) => q.eq("key", `loan:${loanId}:requested`))
      .unique(),
  );
  const claim = await call(world.t, "/automation/deliveries/claim", {
    deliveryId: requestNotice!._id,
    runId: "late-run",
  });
  expect(await claim.json()).toEqual({ proceed: false, status: "skipped" });
});

test("when n8n stays down, Convex retries, then shows the failure to the admin", async () => {
  const n8n = vi.fn(async () => new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", n8n);
  const { t, tunde, admin, toolId } = await neighbourhood();
  await tunde.mutation(api.loans.request, { toolId, startDate: TODAY, endDate: TODAY });
  await t.finishAllScheduledFunctions(vi.runAllTimers);

  expect(n8n).toHaveBeenCalledTimes(5);
  expect((await tunde.query(api.loans.myRequests, {}))[0]?.activity[0]?.status).toBe("failed");
  expect(await admin.query(api.automation.recentFailures, {})).toHaveLength(1);
});

test("a failed n8n run is recorded once, even if it is reported twice", async () => {
  const { t, admin } = await neighbourhood();
  const failure = { workflow: "Overdue reminders", step: "Send reminder", executionId: "42" };
  await call(t, "/automation/failures", failure);
  await call(t, "/automation/failures", failure);
  expect(await admin.query(api.automation.recentFailures, {})).toHaveLength(1);
  await expect(t.mutation(internal.automation.recordFailure, { ...failure })).resolves.toBeNull();
});
