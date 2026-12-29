import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction, type ActionCtx } from "./_generated/server";
import { SIGNATURE_HEADER, TIMESTAMP_HEADER, verify } from "./lib/signing";

const MAX_BODY_CHARS = 10_000;

type Handler = (ctx: ActionCtx, body: Record<string, unknown>) => Promise<Response>;

function json(status: number, body: unknown) {
  return Response.json(body, { status });
}

/** Reads a required text field, or null if it is missing or too long. */
function text(body: Record<string, unknown>, field: string, maxLength = 200): string | null {
  const value = body[field];
  return typeof value === "string" && value && value.length <= maxLength ? value : null;
}

function parseObject(raw: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** Runs the handler only if the request carries a valid, recent n8n signature. */
function signed(handler: Handler) {
  return httpAction(async (ctx, request) => {
    const secret = process.env.N8N_TO_CONVEX_SECRET;
    if (!secret) return json(503, { error: "Automation is not configured" });

    const raw = await request.text();
    if (raw.length > MAX_BODY_CHARS) return json(413, { error: "Body too large" });

    const parts = {
      timestamp: request.headers.get(TIMESTAMP_HEADER) ?? "",
      target: new URL(request.url).pathname,
      body: raw,
    };
    const signature = request.headers.get(SIGNATURE_HEADER) ?? "";
    if (!(await verify(secret, parts, signature))) return json(401, { error: "Bad signature" });

    const body = parseObject(raw);
    return body ? await handler(ctx, body) : json(400, { error: "Body must be a JSON object" });
  });
}

const http = httpRouter();

http.route({
  path: "/automation/overdue-loans",
  method: "POST",
  handler: signed(async (ctx) => {
    const reminders = await ctx.runMutation(internal.automation.prepareOverdueReminders, {});
    return json(200, { reminders });
  }),
});

http.route({
  path: "/automation/deliveries/claim",
  method: "POST",
  handler: signed(async (ctx, body) => {
    const deliveryId = text(body, "deliveryId");
    const runId = text(body, "runId");
    if (!deliveryId || !runId) return json(400, { error: "deliveryId and runId are required" });
    const claim = await ctx.runMutation(internal.automation.claimDelivery, { deliveryId, runId });
    return claim ? json(200, claim) : json(404, { error: "Unknown delivery" });
  }),
});

http.route({
  path: "/automation/deliveries/complete",
  method: "POST",
  handler: signed(async (ctx, body) => {
    const deliveryId = text(body, "deliveryId");
    const runId = text(body, "runId");
    const outcome = body.outcome;
    if (!deliveryId || !runId || (outcome !== "sent" && outcome !== "failed")) {
      return json(400, { error: "deliveryId, runId and outcome (sent or failed) are required" });
    }
    const result = await ctx.runMutation(internal.automation.completeDelivery, {
      deliveryId,
      runId,
      outcome,
    });
    return result ? json(200, result) : json(404, { error: "Unknown delivery" });
  }),
});

http.route({
  path: "/automation/failures",
  method: "POST",
  handler: signed(async (ctx, body) => {
    const workflow = text(body, "workflow");
    const step = text(body, "step");
    const executionId = text(body, "executionId");
    if (!workflow || !step || !executionId) {
      return json(400, { error: "workflow, step and executionId are required" });
    }
    await ctx.runMutation(internal.automation.recordFailure, { workflow, step, executionId });
    return json(200, { recorded: true });
  }),
});

export default http;
