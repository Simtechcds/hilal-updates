import assert from "node:assert/strict";
import test from "node:test";
import { pickEpisodeToReplace } from "./replace-episode.js";

const episode = (id, title, date = "") => ({ id, title, date });

test("one matching title is the episode to replace", () => {
  const picked = pickEpisodeToReplace(
    [
      episode("old", "02 October 2026 - After Asr - Moulana Yusuf", "2026-10-02 06:00:00"),
      episode("other", "03 October 2026 - After Asr - Moulana Yusuf", "2026-10-03 06:00:00"),
    ],
    { title: "Shubguzari • 02 October 2026 - After Asr - Moulana Yusuf", recordedAt: "2026-10-02" },
  );
  assert.equal(picked.episode.id, "old");
  assert.equal(picked.ambiguous, undefined);
});

test("the only episode on that day is used when the title differs", () => {
  const picked = pickEpisodeToReplace(
    [episode("old", "After Asr", "2026-10-02 06:00:00")],
    { title: "02 October 2026 - After Asr - Moulana Yusuf", recordedAt: "2026-10-02" },
  );
  assert.equal(picked.episode.id, "old");
});

test("more than one episode on that day is not removed", () => {
  const picked = pickEpisodeToReplace(
    [
      episode("a", "Part 1", "2026-10-02 06:00:00"),
      episode("b", "Part 2", "2026-10-02 18:00:00"),
    ],
    { title: "02 October 2026 - After Asr", recordedAt: "2026-10-02" },
  );
  assert.equal(picked.episode, null);
  assert.equal(picked.ambiguous, true);
});

test("nothing is chosen when the category has no matching episode", () => {
  const picked = pickEpisodeToReplace(
    [episode("other", "09 October 2026 - Morning Discourses", "2026-10-09")],
    { title: "02 October 2026 - After Asr - Moulana Yusuf", recordedAt: "2026-10-02" },
  );
  assert.equal(picked.episode, null);
  assert.equal(picked.ambiguous, false);
});
