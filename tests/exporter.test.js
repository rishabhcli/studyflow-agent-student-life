import test from "node:test";
import assert from "node:assert/strict";

import { buildStudyFlowBrief } from "../app/src/exporter.js";
import { createSeedWorkspace } from "../app/src/demo.js";

test("buildStudyFlowBrief includes check-ins, action briefs, roadmap, and board snapshot", () => {
  const workspace = createSeedWorkspace(new Date("2026-03-11T10:00:00-08:00"));
  const brief = buildStudyFlowBrief(workspace);

  assert.match(brief, /StudyFlow Agent Brief: Asha's Week Control/);
  assert.match(brief, /Outcome: Turn chaotic class work, notes, and blockers into a calm exam week/);
  assert.match(brief, /## Accountability Check-ins/);
  assert.match(brief, /## Agent-ready Action Briefs/);
  assert.match(brief, /## Weekly Plan/);
  assert.match(brief, /## Board Snapshot/);
  assert.match(brief, /Inbox:/);
});
