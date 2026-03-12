import test from "node:test";
import assert from "node:assert/strict";

import { extractSegments, generateStudyPlan, groupTasksByDay, groupTasksByStage } from "../app/src/planner.js";

test("extractSegments keeps meaningful planning statements", () => {
  const segments = extractSegments(`
    - Need a tighter exam checklist before Thursday.
    - Fix the lab submission issue on campus Wi-Fi.
    - Fix the lab submission issue on campus Wi-Fi.
  `);

  assert.deepEqual(segments, [
    "Need a tighter exam checklist before Thursday",
    "Fix the lab submission issue on campus Wi-Fi"
  ]);
});

test("generateStudyPlan creates prioritized tasks, check-ins, and a full workweek", () => {
  const plan = generateStudyPlan(
    `
      Finish the lab report by Thursday night.
      Review midterm notes before Friday morning.
      Email the professor about the memo citation question.
      Turn the lecture into flashcards for study group.
    `,
    {
      objective: "Stabilize a chaotic study week",
      baseDate: new Date("2026-03-11T10:00:00-08:00"),
    },
  );

  assert.equal(plan.week.length, 5);
  assert.ok(plan.tasks.length >= 4);
  assert.ok(plan.tasks[0].priority >= plan.tasks[plan.tasks.length - 1].priority);
  assert.ok(plan.tasks.every((task) => task.dueDay));
  assert.equal(plan.summary.checkIns.length, 3);
  assert.ok(plan.summary.agentBriefs[0].prompt.includes("study planning agent"));
  assert.match(plan.summary.headline, /Stabilize a chaotic study week/);
});

test("grouping helpers preserve every task once", () => {
  const plan = generateStudyPlan(
    `
      Run study group review.
      Fix the lab checklist.
      Align on the group deck owner.
    `,
    {
      objective: "Tighten this week's study plan",
      baseDate: new Date("2026-03-11T10:00:00-08:00"),
    },
  );

  const stageTotal = groupTasksByStage(plan.tasks).reduce((total, group) => total + group.tasks.length, 0);
  const dayTotal = groupTasksByDay(plan.tasks, plan.week).reduce((total, group) => total + group.tasks.length, 0);

  assert.equal(stageTotal, plan.tasks.length);
  assert.equal(dayTotal, plan.tasks.length);
});
