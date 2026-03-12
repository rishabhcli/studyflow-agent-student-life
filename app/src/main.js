import {copyText, downloadBrief} from "./exporter.js";
import {createSeedWorkspace} from "./demo.js";
import {STAGES, groupTasksByDay, groupTasksByStage} from "./planner.js";
import {
  createWorkspace,
  getMetrics,
  hydrateWorkspace,
  moveTaskToStage,
  updateWorkspaceField,
} from "./state.js";
import {
  clearWorkspaceSnapshot,
  loadWorkspaceSnapshot,
  saveWorkspaceSnapshot,
} from "./storage.js";

const elements = {
  workspaceName: document.querySelector("#workspaceName"),
  objectiveInput: document.querySelector("#objectiveInput"),
  sourceInput: document.querySelector("#sourceInput"),
  generateButton: document.querySelector("#generateButton"),
  demoButton: document.querySelector("#demoButton"),
  resetButton: document.querySelector("#resetButton"),
  statusLine: document.querySelector("#statusLine"),
  heroHeadline: document.querySelector("#heroHeadline"),
  heroSubline: document.querySelector("#heroSubline"),
  heroPreviewStrip: document.querySelector("#heroPreviewStrip"),
  statsGrid: document.querySelector("#statsGrid"),
  deadlineRail: document.querySelector("#deadlineRail"),
  priorityBands: document.querySelector("#priorityBands"),
  spotlightList: document.querySelector("#spotlightList"),
  categoryBars: document.querySelector("#categoryBars"),
  insightCards: document.querySelector("#insightCards"),
  checkInList: document.querySelector("#checkInList"),
  boardColumns: document.querySelector("#boardColumns"),
  roadmapGrid: document.querySelector("#roadmapGrid"),
  agentBriefList: document.querySelector("#agentBriefList"),
  briefPreview: document.querySelector("#briefPreview"),
  copyBriefButton: document.querySelector("#copyBriefButton"),
  downloadBriefButton: document.querySelector("#downloadBriefButton"),
  toast: document.querySelector("#toast"),
};

let state = hydrateWorkspace(loadWorkspaceSnapshot()) ?? createSeedWorkspace(new Date());
let draggedTaskId = null;
let toastTimer = null;

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add("visible");
  toastTimer = window.setTimeout(() => {
    elements.toast.classList.remove("visible");
  }, 2200);
}

function persist() {
  saveWorkspaceSnapshot(state);
}

function getSortedTasks(tasks = state.tasks) {
  return [...tasks].sort((left, right) => {
    if (right.priority !== left.priority) {
      return right.priority - left.priority;
    }

    return right.urgency - left.urgency;
  });
}

function renderStats() {
  const metrics = getMetrics(state.tasks);
  const cards = [
    {
      label: "Tasks",
      value: metrics.totalTasks,
      detail: `${metrics.criticalCount} critical this week`,
      meter: metrics.totalTasks / 8,
    },
    {
      label: "Signal",
      value: metrics.averagePriority,
      detail: "Average pressure score",
      meter: metrics.averagePriority / 100,
    },
    {
      label: "Focus",
      value: metrics.focusTasks,
      detail: "Protected deep-work blocks",
      meter: metrics.focusTasks / 3,
    },
    {
      label: "Done",
      value: metrics.doneTasks,
      detail: "Already closed",
      meter: metrics.doneTasks / 4,
    },
  ];

  elements.statsGrid.innerHTML = cards
    .map(
      (card) => `
        <article class="stat-card">
          <p>${escapeHtml(card.label)}</p>
          <strong>${escapeHtml(card.value)}</strong>
          <span>${escapeHtml(card.detail)}</span>
          <div class="stat-meter" aria-hidden="true">
            <span style="width:${Math.max(16, Math.min(100, Math.round(card.meter * 100)))}%"></span>
          </div>
        </article>
      `,
    )
    .join("");
}

function renderHeroPreview() {
  const sorted = getSortedTasks();
  const topTask = sorted[0];
  const nextCheckIn = state.summary.checkIns[0];
  const quickWins = state.summary.quickWins.slice(0, 3);

  elements.heroHeadline.textContent = topTask
    ? `${topTask.title} anchors the week.`
    : "A calmer study week appears as soon as planning starts.";

  elements.heroSubline.textContent = topTask
    ? `${topTask.dueLabel} · ${topTask.timebox} · ${topTask.priorityBand} signal`
    : "Load the demo workspace or paste raw school notes to generate a plan.";

  elements.heroPreviewStrip.innerHTML = quickWins
    .map(
      (item, index) => `
        <article class="preview-chip">
          <span>0${index + 1}</span>
          <strong>${escapeHtml(item)}</strong>
        </article>
      `,
    )
    .join("");

  if (!topTask && nextCheckIn) {
    elements.heroSubline.textContent = `${nextCheckIn.label} · ${nextCheckIn.when}`;
  }
}

function renderDeadlineRail() {
  const firstCheckIn = state.summary.checkIns[0];
  const secondCheckIn = state.summary.checkIns[1];
  const cards = [
    {
      label: "Deadline watch",
      value: state.summary.deadlineWatch,
      accent: "deadline",
    },
    {
      label: firstCheckIn ? firstCheckIn.label : "Kickoff lock-in",
      value: firstCheckIn ? `${firstCheckIn.when} · ${firstCheckIn.note}` : "Set the first real move.",
      accent: "checkin",
    },
    {
      label: "Midweek rule",
      value: secondCheckIn ? secondCheckIn.note : state.summary.recovery,
      accent: "recovery",
    },
  ];

  elements.deadlineRail.innerHTML = cards
    .map(
      (card) => `
        <article class="deadline-card deadline-card-${escapeHtml(card.accent)}">
          <p>${escapeHtml(card.label)}</p>
          <strong>${escapeHtml(card.value)}</strong>
        </article>
      `,
    )
    .join("");
}

function renderPriorityBands() {
  const counts = new Map([
    ["Critical", 0],
    ["Soon", 0],
    ["Buffer", 0],
  ]);

  for (const task of state.tasks) {
    counts.set(task.priorityBand, (counts.get(task.priorityBand) ?? 0) + 1);
  }

  const total = Math.max(state.tasks.length, 1);
  elements.priorityBands.innerHTML = [...counts.entries()]
    .map(([label, count]) => {
      const share = Math.max(12, Math.round((count / total) * 100));
      return `
        <article class="band-card band-${label.toLowerCase()}">
          <header>
            <p>${escapeHtml(label)}</p>
            <strong>${count}</strong>
          </header>
          <div class="band-bar">
            <span style="width:${share}%"></span>
          </div>
          <small>${Math.round((count / total) * 100)}% of the current week</small>
        </article>
      `;
    })
    .join("");
}

function renderSpotlight() {
  const spotlight = getSortedTasks().slice(0, 3);

  elements.spotlightList.innerHTML = spotlight
    .map(
      (task, index) => `
        <article class="spotlight-card">
          <div class="spotlight-rank">0${index + 1}</div>
          <div>
            <div class="spotlight-topline">
              <strong>${escapeHtml(task.title)}</strong>
              <span>${escapeHtml(task.priorityBand)}</span>
            </div>
            <div class="spotlight-meta">
              <span>${escapeHtml(task.category)}</span>
              <span>${escapeHtml(task.dueLabel)}</span>
              <span>${escapeHtml(task.timebox)}</span>
            </div>
          </div>
        </article>
      `,
    )
    .join("");
}

function renderCategoryBars() {
  const totals = new Map();
  for (const task of state.tasks) {
    totals.set(task.category, (totals.get(task.category) ?? 0) + 1);
  }

  const sorted = [...totals.entries()].sort((left, right) => right[1] - left[1]);
  const maxCount = sorted[0]?.[1] ?? 1;

  elements.categoryBars.innerHTML = sorted
    .map(
      ([label, count]) => `
        <article class="category-row">
          <div class="category-row-label">
            <strong>${escapeHtml(label)}</strong>
            <span>${count} task${count === 1 ? "" : "s"}</span>
          </div>
          <div class="category-track">
            <span style="width:${Math.max(16, Math.round((count / maxCount) * 100))}%"></span>
          </div>
        </article>
      `,
    )
    .join("");
}

function renderInsights() {
  const cards = [
    {
      label: "Focus lane",
      value: state.summary.focus,
      accent: "focus",
    },
    {
      label: "Blocker watch",
      value: state.summary.blocker,
      accent: "risk",
    },
    {
      label: "Operating rhythm",
      value: state.summary.rhythm,
      accent: "tempo",
    },
    {
      label: "Recovery rule",
      value: state.summary.recovery,
      accent: "recovery",
    },
  ];

  elements.insightCards.innerHTML = cards
    .map(
      (card) => `
        <article class="insight-card insight-${card.accent}">
          <p>${escapeHtml(card.label)}</p>
          <strong>${escapeHtml(card.value)}</strong>
        </article>
      `,
    )
    .join("");
}

function renderCheckIns() {
  elements.checkInList.innerHTML = state.summary.checkIns
    .map(
      (checkIn, index) => `
        <article class="checkin-card">
          <div class="checkin-topline">
            <span class="checkin-badge">0${index + 1}</span>
            <div>
              <strong>${escapeHtml(checkIn.label)}</strong>
              <p>${escapeHtml(checkIn.when)}</p>
            </div>
          </div>
          <p>${escapeHtml(checkIn.note)}</p>
        </article>
      `,
    )
    .join("");
}

function renderAgentBriefs() {
  elements.agentBriefList.innerHTML = state.summary.agentBriefs
    .map(
      (brief, index) => `
        <article class="agent-brief-card">
          <div class="agent-brief-top">
            <span class="agent-brief-index">A${index + 1}</span>
            <div>
              <strong>${escapeHtml(brief.title)}</strong>
              <p>${escapeHtml(brief.handoff)}</p>
            </div>
          </div>
          <div class="prompt-box">${escapeHtml(brief.prompt)}</div>
          <p class="done-definition">${escapeHtml(brief.doneDefinition)}</p>
        </article>
      `,
    )
    .join("");
}

function renderBoard() {
  const stageGroups = groupTasksByStage(state.tasks);

  elements.boardColumns.innerHTML = stageGroups
    .map(
      ({stage, tasks}) => `
        <section class="board-column board-column-${escapeHtml(stage.toLowerCase().replace(/\s+/g, "-"))}" data-stage="${escapeHtml(stage)}">
          <header class="board-column-header">
            <div>
              <h3>${escapeHtml(stage)}</h3>
              <p>${escapeHtml(stageCopy(stage))}</p>
            </div>
            <span class="column-count">${tasks.length}</span>
          </header>

          <div class="column-dropzone" data-stage="${escapeHtml(stage)}">
            ${
              tasks.length > 0
                ? tasks
                    .map(
                      (task) => `
                        <article class="task-card task-card-${escapeHtml(task.priorityBand.toLowerCase())}" draggable="true" data-task-id="${escapeHtml(task.id)}">
                          <div class="task-card-top">
                            <div class="task-chip-row">
                              <span class="task-chip task-chip-category">${escapeHtml(task.category)}</span>
                              <span class="task-chip task-chip-band">${escapeHtml(task.priorityBand)}</span>
                            </div>
                            <label class="stage-picker">
                              <span class="sr-only">Move task</span>
                              <select data-task-stage="${escapeHtml(task.id)}" aria-label="Move ${escapeHtml(task.title)}">
                                ${STAGES.map(
                                  (stageOption) => `
                                    <option value="${escapeHtml(stageOption)}" ${
                                      stageOption === task.stage ? "selected" : ""
                                    }>${escapeHtml(stageOption)}</option>
                                  `,
                                ).join("")}
                              </select>
                            </label>
                          </div>

                          <h4>${escapeHtml(task.title)}</h4>
                          <p>${escapeHtml(task.description)}</p>

                          <div class="score-grid">
                            ${scorePill("Urgency", task.urgency)}
                            ${scorePill("Impact", task.impact)}
                            ${scorePill("Effort", task.effort)}
                          </div>

                          <div class="task-meta">
                            <span>${escapeHtml(task.timebox)}</span>
                            <span>${escapeHtml(task.dueLabel)}</span>
                          </div>
                        </article>
                      `,
                    )
                    .join("")
                : '<p class="column-empty">Keep this lane clear or drop work here when the week changes.</p>'
            }
          </div>
        </section>
      `,
    )
    .join("");
}

function renderRoadmap() {
  const days = groupTasksByDay(state.tasks, state.week);

  elements.roadmapGrid.innerHTML = days
    .map(
      (day) => `
        <article class="roadmap-day">
          <header>
            <p>${escapeHtml(day.label)}</p>
            <strong>${escapeHtml(day.dateLabel)}</strong>
          </header>
          <ul>
            ${
              day.tasks.length > 0
                ? day.tasks
                    .map(
                      (task) => `
                        <li>
                          <span>${escapeHtml(task.title)}</span>
                          <small>${escapeHtml(task.timebox)}</small>
                        </li>
                      `,
                    )
                    .join("")
                : '<li class="roadmap-empty">Hold this block for spillover, review, or real rest.</li>'
            }
          </ul>
        </article>
      `,
    )
    .join("");
}

function renderStatus() {
  const generated = new Date(state.generatedAt).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  elements.statusLine.textContent = `Last planned ${generated}. Edits save locally; rebuild when new deadlines, class notes, or blockers show up.`;
}

function render() {
  elements.workspaceName.value = state.workspaceName;
  elements.objectiveInput.value = state.objective;
  elements.sourceInput.value = state.sourceInput;
  elements.briefPreview.value = state.briefPreview;
  renderHeroPreview();
  renderStats();
  renderDeadlineRail();
  renderPriorityBands();
  renderSpotlight();
  renderCategoryBars();
  renderInsights();
  renderCheckIns();
  renderBoard();
  renderRoadmap();
  renderAgentBriefs();
  renderStatus();
}

function scorePill(label, value) {
  return `<span class="score-pill"><strong>${escapeHtml(label)}</strong> ${escapeHtml(value)}</span>`;
}

function stageCopy(stage) {
  if (stage === "Inbox") {
    return "Captured from notes or still fuzzy.";
  }

  if (stage === "Ready") {
    return "Clear enough to start next.";
  }

  if (stage === "Focus") {
    return "Protected deep-work blocks.";
  }

  return "Closed out for the week.";
}

function rebuildWorkspace() {
  state = createWorkspace({
    workspaceName: state.workspaceName,
    objective: state.objective,
    sourceInput: state.sourceInput,
    baseDate: new Date(),
  });
  persist();
  render();
  showToast("Study week rebuilt");
}

elements.generateButton.addEventListener("click", () => {
  rebuildWorkspace();
});

elements.demoButton.addEventListener("click", () => {
  state = createSeedWorkspace(new Date());
  persist();
  render();
  showToast("Demo workspace loaded");
});

elements.resetButton.addEventListener("click", () => {
  if (!window.confirm("Reset the workspace back to the demo student week?")) {
    return;
  }

  clearWorkspaceSnapshot();
  state = createSeedWorkspace(new Date());
  persist();
  render();
  showToast("Workspace reset");
});

elements.workspaceName.addEventListener("input", (event) => {
  state = updateWorkspaceField(state, "workspaceName", event.target.value);
  persist();
  elements.briefPreview.value = state.briefPreview;
});

elements.objectiveInput.addEventListener("input", (event) => {
  state = updateWorkspaceField(state, "objective", event.target.value);
  persist();
  elements.briefPreview.value = state.briefPreview;
});

elements.sourceInput.addEventListener("input", (event) => {
  state = updateWorkspaceField(state, "sourceInput", event.target.value);
  persist();
});

elements.copyBriefButton.addEventListener("click", async () => {
  await copyText(state.briefPreview);
  showToast("Agent brief copied");
});

elements.downloadBriefButton.addEventListener("click", () => {
  downloadBrief(state.workspaceName, state.briefPreview);
  showToast("Agent brief downloaded");
});

elements.boardColumns.addEventListener("change", (event) => {
  const select = event.target.closest("[data-task-stage]");
  if (!select) {
    return;
  }

  state = moveTaskToStage(state, select.dataset.taskStage, select.value);
  persist();
  render();
  showToast("Task updated");
});

elements.boardColumns.addEventListener("dragstart", (event) => {
  const card = event.target.closest("[data-task-id]");
  if (!card) {
    return;
  }

  draggedTaskId = card.dataset.taskId;
  card.classList.add("dragging");
});

elements.boardColumns.addEventListener("dragend", (event) => {
  const card = event.target.closest("[data-task-id]");
  if (card) {
    card.classList.remove("dragging");
  }

  draggedTaskId = null;
  document.querySelectorAll(".board-column.drag-over").forEach((column) => column.classList.remove("drag-over"));
});

elements.boardColumns.addEventListener("dragover", (event) => {
  const column = event.target.closest(".board-column");
  if (!column || !draggedTaskId) {
    return;
  }

  event.preventDefault();
  column.classList.add("drag-over");
});

elements.boardColumns.addEventListener("dragleave", (event) => {
  const column = event.target.closest(".board-column");
  if (column) {
    column.classList.remove("drag-over");
  }
});

elements.boardColumns.addEventListener("drop", (event) => {
  const column = event.target.closest(".board-column");
  if (!column || !draggedTaskId) {
    return;
  }

  event.preventDefault();
  column.classList.remove("drag-over");
  state = moveTaskToStage(state, draggedTaskId, column.dataset.stage);
  persist();
  render();
  showToast("Task updated");
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {
      console.warn("StudyFlow Agent service worker registration failed");
    });
  });
}

render();
