"use client";

import { useState } from "react";
import { useSubmit } from "@/lib/useSubmit";

type Props = {
  label: string;
  question: string;
  confirmLabel: string;
  backLabel: string;
  action: () => Promise<unknown>;
  danger?: boolean;
  /** Buttons that step aside while the question is open. */
  children?: React.ReactNode;
};

/** Asks once more before doing something that cannot be undone. */
export function ConfirmButton(props: Props) {
  const [step, setStep] = useState<"start" | "asking" | "back">("start");
  const { pending, error, submit } = useSubmit();

  if (step !== "asking") {
    return (
      <div className="actions">
        {props.children}
        <button
          key="ask"
          autoFocus={step === "back"}
          className="button button-quiet"
          onClick={() => setStep("asking")}
        >
          {props.label}
        </button>
      </div>
    );
  }
  return (
    <div className="actions" role="group" aria-label={props.question}>
      <p className="question">{props.question}</p>
      <button
        className={props.danger ? "button button-danger" : "button"}
        disabled={pending}
        onClick={() => submit(props.action)}
      >
        {props.confirmLabel}
      </button>
      <button key="back" autoFocus className="button button-quiet" onClick={() => setStep("back")}>
        {props.backLabel}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
