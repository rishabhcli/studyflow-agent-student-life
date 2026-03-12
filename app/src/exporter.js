import { groupTasksByDay, sortTasksForDisplay } from "./planner.js";

function boardSnapshot(tasks) {
  return tasks.reduce((counts, task) => {
    counts[task.stage] = (counts[task.stage] ?? 0) + 1;
    return counts;
  }, {});
}

export function buildStudyFlowBrief(state) {
  const sortedTasks = sortTasksForDisplay(state.tasks);
  const groupedDays = groupTasksByDay(state.tasks, state.week);
  const counts = boardSnapshot(state.tasks);

  const lines = [
    `# StudyFlow Agent Brief: ${state.workspaceName}`,
    "",
    `Outcome: ${state.objective}`,
    `Week: ${state.weekLabel}`,
    `Generated: ${new Date(state.generatedAt).toLocaleString("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    })}`,
    "",
    "## Weekly Focus",
    `- ${state.summary.focus}`,
    `- Blocker watch: ${state.summary.blocker}`,
    `- Deadline watch: ${state.summary.deadlineWatch}`,
    `- Operating rhythm: ${state.summary.rhythm}`,
    `- Recovery guardrail: ${state.summary.recovery}`,
    "",
    "## Accountability Check-ins",
    ...state.summary.checkIns.map((checkIn) => `- ${checkIn.when}: ${checkIn.label}. ${checkIn.note}`),
    "",
    "## Agent-ready Action Briefs",
    ...state.summary.agentBriefs.flatMap((brief) => [
      `- ${brief.title}`,
      `  Prompt: ${brief.prompt}`,
      `  Handoff: ${brief.handoff}`,
      `  Done definition: ${brief.doneDefinition}`,
    ]),
    "",
    "## Priority Queue",
    ...sortedTasks.map(
      (task) =>
        `- ${task.title} [Priority ${task.priority} | Urgency ${task.urgency} | Impact ${task.impact} | ${task.timebox}]`
    ),
    "",
    "## Weekly Plan",
    ...groupedDays.flatMap((day) => {
      const taskLines =
        day.tasks.length > 0
          ? day.tasks.map((task) => `  - ${task.title} (${task.stage}, ${task.timebox})`)
          : ["  - Keep this block open for overflow, review, or recovery."];

      return [`- ${day.label} ${day.dateLabel}`, ...taskLines];
    }),
    "",
    "## Board Snapshot",
    `- Inbox: ${counts.Inbox ?? 0}`,
    `- Ready: ${counts.Ready ?? 0}`,
    `- Focus: ${counts.Focus ?? 0}`,
    `- Done: ${counts.Done ?? 0}`,
  ];

  return lines.join("\n");
}

export async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }

  const helper = document.createElement("textarea");
  helper.value = text;
  helper.style.position = "fixed";
  helper.style.opacity = "0";
  document.body.append(helper);
  helper.select();
  document.execCommand("copy");
  helper.remove();
  return true;
}

export function downloadBrief(workspaceName, briefText) {
  const slug = workspaceName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  const blob = new Blob([briefText], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slug || "studyflow-agent"}-brief.txt`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
