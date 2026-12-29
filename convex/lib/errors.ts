import { ConvexError } from "convex/values";

export type ErrorCode = "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "INVALID" | "CONFLICT";

/** An error whose message is safe to show to the person using the app. */
export function appError(code: ErrorCode, message: string) {
  return new ConvexError({ code, message });
}
