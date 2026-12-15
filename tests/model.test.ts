import assert from "node:assert/strict";
import { test } from "node:test";
import { costUsd } from "../lib/model";

test("cached input is billed at the cached rate, the rest at the full rate", () => {
  assert.equal(costUsd({ input: 1_000_000, cachedInput: 0, output: 0, embedding: 0 }), 0.15);
  assert.equal(costUsd({ input: 1_000_000, cachedInput: 1_000_000, output: 0, embedding: 0 }), 0.03);
  // A control call against Z.AI through OpenRouter: 5,020 tokens in, 4,992 cached, 3 out, billed $0.00015546.
  assert.equal(costUsd({ input: 5_020, cachedInput: 4_992, output: 3, embedding: 0 }), 0.00015546);
});
