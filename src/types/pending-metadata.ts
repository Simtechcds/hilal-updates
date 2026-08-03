/**
 * Shared metadata draft type used in pending-item tagging, review cards,
 * metadata edit forms, and the queue workflow.
 *
 * Kept here (rather than in PendingMetadataDialog.tsx) so it can be imported
 * by lib/ utilities without creating circular dependencies.
 */
export type PendingMetadataDraft = {
  title: string;
  speaker: string;
  category: string;
  album: string;
  year: string;
  genre: string;
  bitrate: string;
  thumbnail?: string;
};

/** Fields that must be non-empty before an item can move to the review queue. */
export const REQUIRED_METADATA_FIELDS = ["title", "speaker", "category"] as const satisfies ReadonlyArray<
  keyof PendingMetadataDraft
>;

export type RequiredMetadataField = (typeof REQUIRED_METADATA_FIELDS)[number];

export const REQUIRED_METADATA_LABELS: Record<RequiredMetadataField, string> = {
  title: "Title",
  speaker: "Speaker",
  category: "Category",
};

export const getMissingRequiredMetadataFields = (metadata: PendingMetadataDraft): string[] =>
  REQUIRED_METADATA_FIELDS.flatMap((field) => {
    const value = metadata[field];
    return typeof value !== "string" || value.trim() === "" ? [REQUIRED_METADATA_LABELS[field]] : [];
  });
