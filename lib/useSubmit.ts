"use client";

import { ConvexError } from "convex/values";
import { useCallback, useState } from "react";

function messageFrom(error: unknown): string {
  if (error instanceof ConvexError) {
    const { message } = error.data as { message?: string };
    if (message) return message;
  }
  return "That didn’t go through. Check your connection and try again.";
}

/** Runs one action at a time and keeps the message to show if it fails. */
export function useSubmit() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = useCallback(async (action: () => Promise<unknown>): Promise<boolean> => {
    setPending(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (caught) {
      setError(messageFrom(caught));
      return false;
    } finally {
      setPending(false);
    }
  }, []);

  return { pending, error, submit };
}
