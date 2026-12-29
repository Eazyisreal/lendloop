"use client";

import { useEffect, useRef } from "react";

export type NoticeMessage = { text: string };

/** Says what just happened, and takes focus because the button that did it is gone. */
export function Notice({ message }: { message: NoticeMessage | null }) {
  const notice = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (message) notice.current?.focus();
  }, [message]);
  if (!message) return null;
  return (
    <p className="notice" role="status" tabIndex={-1} ref={notice}>
      {message.text}
    </p>
  );
}
