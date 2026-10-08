import assert from "node:assert/strict";
import test from "node:test";
import { toStoredMegaSession } from "./mega-session.js";

test("a saved MEGA session keeps the token and drops the login", () => {
  const stored = toStoredMegaSession({
    key: "account-key",
    sid: "session-token",
    name: "Hilal",
    user: "u1",
    options: {
      email: "person@example.com",
      password: "secret-password",
      secondFactorCode: "123456",
      keepalive: true,
    },
  }, "2026-10-08T10:00:00.000Z");

  assert.equal(stored.sid, "session-token");
  assert.equal(stored.key, "account-key");
  assert.equal(stored.name, "Hilal");
  assert.equal(stored.savedAt, "2026-10-08T10:00:00.000Z");
  assert.equal(stored.options.keepalive, false);
  assert.equal("email" in stored.options, false);
  assert.equal("password" in stored.options, false);
  assert.equal("secondFactorCode" in stored.options, false);
  assert.equal(JSON.stringify(stored).includes("secret-password"), false);
  assert.equal(JSON.stringify(stored).includes("person@example.com"), false);
});

test("a session without a token is refused", () => {
  assert.equal(toStoredMegaSession({ options: { email: "a@b.c", password: "x" } }), null);
});
