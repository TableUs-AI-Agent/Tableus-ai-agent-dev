"use client";

import type { Me } from "@tableus/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { api, errorMessage } from "../lib/api";

/**
 * Asks once, before anyone's wishes or tastes reach the AI (App Review guideline 5.1.2(i)).
 * Either answer lets the person carry on; a "no" only keeps their words away from Gemini.
 */
export function AiConsent({ me, compact = false }: { me: Me; compact?: boolean }) {
  const queryClient = useQueryClient();
  const answer = useMutation({
    mutationFn: (allowed: boolean) => api.saveMe({ display_name: me.display_name, ai_consent: allowed }),
    onSuccess: (saved) => queryClient.setQueryData(["me", saved.id], saved),
  });
  return (
    <div className={compact ? "" : "rounded-[20px] border-2 border-bottle bg-white p-5"}>
      {compact ? null : <h3 className="text-xl font-bold">Let Pip read your wishes?</h3>}
      <p className="mt-1">
        To suggest restaurants, TableUs sends your wishes and saved tastes to Google Gemini. Your name and
        email aren&apos;t sent. If you say no, your group still sees your wishes, but Pip&apos;s picks won&apos;t use them.
      </p>
      {compact ? (
        <p className="mt-2 font-semibold">
          Right now: {me.ai_consent ? "allowed" : me.ai_consent === false ? "not allowed" : "not answered yet"}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className="btn btn-primary" disabled={answer.isPending} onClick={() => answer.mutate(true)}>
          Allow
        </button>
        <button type="button" className="btn btn-quiet" disabled={answer.isPending} onClick={() => answer.mutate(false)}>
          Don&apos;t allow
        </button>
      </div>
      {answer.isError ? <p role="alert" className="mt-3 text-radicchio">{errorMessage(answer.error)}</p> : null}
    </div>
  );
}
