import assert from "node:assert/strict";
import test from "node:test";
import { withDeadline } from "./run-deadline.js";

test("a finished step is returned before the deadline", async () => {
  const value = await withDeadline(() => Promise.resolve("sent"), 200);
  assert.equal(value, "sent");
});

test("a step that does not finish is stopped so the email can still be sent", async () => {
  await assert.rejects(
    () => withDeadline(() => new Promise(() => {}), 20, "Stopped so the run can send its email"),
    /send its email/,
  );
});
