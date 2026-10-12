import { useCallback, useEffect, useState } from "react";
import { apiFetch, readApiJson } from "@/lib/api-client";

export type AutoPublishDestination = {
  destination: string;
  status: string;
  targetLabel?: string;
  errorMessage?: string;
};

export type AutoPublishReviewCard = {
  id: string;
  status: "pending" | "approved";
  publishedAt: string;
  republishedAt?: string;
  title: string;
  speaker: string;
  category: string;
  album: string;
  year: string;
  audioUrl?: string;
  source?: string;
  destinations?: AutoPublishDestination[];
};

type ReviewResponse = {
  ok: boolean;
  items?: AutoPublishReviewCard[];
  error?: string;
};

export const useAutoPublishReview = () => {
  const [items, setItems] = useState<AutoPublishReviewCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const response = await apiFetch("/api/auto-publish-review");
    const payload = await readApiJson<ReviewResponse>(response);
    if (!response.ok || !payload.ok) {
      throw new Error(payload.error || "Could not load auto-published lectures.");
    }
    setItems(payload.items ?? []);
    setError(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    reload()
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load auto-published lectures.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const approve = useCallback(async (id: string) => {
    setActingId(id);
    try {
      const response = await apiFetch("/api/auto-publish-review/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const payload = await readApiJson<ReviewResponse>(response);
      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || "Could not approve this lecture.");
      }
      setItems((current) => current.filter((item) => item.id !== id));
    } finally {
      setActingId(null);
    }
  }, []);

  const republish = useCallback(async (id: string) => {
    setActingId(id);
    try {
      const response = await apiFetch("/api/auto-publish-review/republish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const payload = await readApiJson<ReviewResponse & { item?: AutoPublishReviewCard }>(response);
      if (!response.ok || !payload.item) {
        throw new Error(payload.error || "Could not send this lecture again.");
      }
      setItems((current) => current.map((item) => (item.id === id ? payload.item! : item)));
      if (!payload.ok) {
        throw new Error(payload.error || "Re-publish finished with an error. The card is still here.");
      }
    } finally {
      setActingId(null);
    }
  }, []);

  return { items, loading, error, actingId, approve, republish, reload };
};
