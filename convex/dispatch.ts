import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";
import { sign, SIGNATURE_HEADER, TIMESTAMP_HEADER } from "./lib/signing";

const MINUTE = 60 * 1000;
/** The first wait is longer than the claim lease, so a stuck run has let go by then. */
const RETRY_DELAYS_MS = [3 * MINUTE, 10 * MINUTE, 30 * MINUTE, 60 * MINUTE];
const TIMEOUT_MS = 20 * 1000;
const TARGET = "loan-events";

export const sendLoanEvent = internalAction({
  args: { deliveryId: v.id("deliveries"), attempt: v.number() },
  handler: async (ctx, { deliveryId, attempt }) => {
    const message = await ctx.runQuery(internal.automation.loanEventMessage, { deliveryId });
    if (!message) return;

    if (await postToN8n(JSON.stringify(message))) return;

    const delay = RETRY_DELAYS_MS[attempt];
    if (delay === undefined) {
      await ctx.runMutation(internal.automation.giveUpOnDelivery, { deliveryId });
      return;
    }
    await ctx.scheduler.runAfter(delay, internal.dispatch.sendLoanEvent, {
      deliveryId,
      attempt: attempt + 1,
    });
  },
});

async function postToN8n(body: string): Promise<boolean> {
  const url = process.env.N8N_WEBHOOK_URL;
  const secret = process.env.CONVEX_TO_N8N_SECRET;
  if (!url || !secret) {
    console.error("N8N_WEBHOOK_URL or CONVEX_TO_N8N_SECRET is not set");
    return false;
  }
  const timestamp = String(Math.floor(Date.now() / 1000));
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        [TIMESTAMP_HEADER]: timestamp,
        [SIGNATURE_HEADER]: await sign(secret, { timestamp, target: TARGET, body }),
      },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) console.error(`n8n answered ${response.status}`);
    return response.ok;
  } catch (error) {
    console.error("n8n could not be reached", error instanceof Error ? error.name : "unknown");
    return false;
  }
}
