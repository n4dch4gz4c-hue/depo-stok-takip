import assert from "node:assert/strict";
import test from "node:test";
import { actorName, labelFromIdentity } from "./viewer-label.ts";

test("a missing viewer is Misafir", () => {
  assert.equal(labelFromIdentity(null).label, "Misafir");
  assert.equal(labelFromIdentity({ verified: false }).label, "Misafir");
  assert.equal(actorName(null), "Misafir");
  assert.equal(actorName("  "), "Misafir");
});

test("a signed-in person keeps their name", () => {
  const viewer = labelFromIdentity({ verified: true, kind: "person", name: "Ayşe", stage: "production" });
  assert.equal(viewer.label, "Ayşe");
  assert.equal(viewer.stage, "production");
  assert.equal(actorName("Ayşe"), "Ayşe");
});

test("a preview viewer stays on the preview data", () => {
  const viewer = labelFromIdentity({ verified: true, kind: "person", name: "Ayşe", stage: "preview" });
  assert.equal(viewer.stage, "preview");
});
