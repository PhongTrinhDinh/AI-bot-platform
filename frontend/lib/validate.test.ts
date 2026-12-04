import assert from "node:assert/strict";
import { test } from "node:test";
import { checkSignup, passwordStrength } from "./validate.ts";

const ok = { username: "viet_anh", password: "Secret123", confirm: "Secret123", terms: true };

test("valid signup has no errors", () => assert.deepEqual(checkSignup(ok), {}));

test("username rules", () => {
  assert.match(checkSignup({ ...ok, username: "viet anh" }).username!, /Try viet_anh/);
  assert.ok(checkSignup({ ...ok, username: "va" }).username);
  assert.ok(checkSignup({ ...ok, username: "a".repeat(31) }).username);
  assert.ok(checkSignup({ ...ok, username: "việt" }).username);
});

test("password, confirm and terms", () => {
  const e = checkSignup({ ...ok, password: "short", confirm: "other", terms: false });
  assert.deepEqual(Object.keys(e).sort(), ["confirm", "password", "terms"]);
});

test("password strength", () => {
  assert.equal(passwordStrength("abc").level, 1);
  assert.equal(passwordStrength("abcdefg1").level, 2);
  assert.equal(passwordStrength("Abcdefghij1!").level, 3);
});
