export const STAGES = ["Inbox", "Ready", "Focus", "Done"];

const URGENCY_TERMS = [
  "today",
  "tonight",
  "tomorrow",
  "deadline",
  "due",
  "submit",
  "exam",
  "quiz",
  "midterm",
  "final",
  "lab",
  "presentation",
  "friday",
  "monday",
  "blocker",
  "late",
  "office hours",
];

const IMPACT_TERMS = [
  "grade",
  "gpa",
  "credit",
  "exam",
  "project",
  "portfolio",
  "scholarship",
  "presentation",
  "group",
  "team",
  "professor",
  "internship",
  "feedback",
  "research",
];

const HIGH_EFFORT_TERMS = [
  "essay",
  "project",
  "research",
  "prototype",
  "lab report",
  "problem set",
  "revise",
  "outline",
  "slides",
  "presentation",
  "build",
];

const LOW_EFFORT_TERMS = [
  "email",
  "message",
  "upload",
  "check",
  "confirm",
  "flashcards",
  "review",
  "organize",
  "reminder",
];

const CATEGORY_RULES = [
  {
    label: "Assignments",
    keywords: ["assignment", "essay", "submit", "draft", "lab", "report", "problem set", "homework"],
  },
  {
    label: "Exam Prep",
    keywords: ["exam", "quiz", "midterm", "final", "study", "flashcards", "revise", "practice"],
  },
  {
    label: "Class Notes",
    keywords: ["notes", "lecture", "summary", "chapter", "reading", "review", "concept"],
  },
  {
    label: "Projects",
    keywords: ["project", "prototype", "deck", "demo", "slides", "build", "team"],
  },
  {
    label: "Admin",
    keywords: ["email", "professor", "office hours", "calendar", "upload", "confirm", "form"],
  },
  {
    label: "Wellbeing",
    keywords: ["rest", "sleep", "burnout", "break", "stress", "recovery", "focus space"],
  },
];

const WEEKDAY_FORMATTER = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const DATE_FORMATTER = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const WEEK_LABEL_FORMATTER = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric" });

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function countKeywordHits(text, keywords) {
  return keywords.reduce((total, keyword) => total + (text.includes(keyword) ? 1 : 0), 0);
}

function dedupe(items) {
  return [...new Map(items.map((item) => [item.toLowerCase(), item])).values()];
}

function cleanSegment(segment) {
  return segment
    .replace(/^[\s>*-]+/, "")
    .replace(/^\d+[\).\s-]+/, "")
    .replace(/^(goal|note|notes|problem|issue|idea|todo|action|deadline|blocker)\s*:\s*/i, "")
    .replace(/^(we need to|need to|must|should|let'?s|please|could you|can you)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function sentenceCase(text) {
  if (!text) {
    return text;
  }

  return text.charAt(0).toUpperCase() + text.slice(1);
}

function titleFromSegment(segment) {
  const cleaned = cleanSegment(segment).replace(/[.?!]+$/, "");
  const words = cleaned.split(" ").filter(Boolean);
  const shortened = words.length > 8 ? `${words.slice(0, 8).join(" ")}...` : cleaned;
  return sentenceCase(shortened);
}

function descriptionFromSegment(segment) {
  return sentenceCase(cleanSegment(segment));
}

function detectCategory(segment) {
  const text = segment.toLowerCase();

  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.some((keyword) => text.includes(keyword))) {
      return rule.label;
    }
  }

  return "Planning";
}

function scoreUrgency(segment) {
  const text = segment.toLowerCase();
  let score = 40;

  score += countKeywordHits(text, URGENCY_TERMS) * 9;

  if (/\b(blocker|stuck|late|overdue|urgent)\b/.test(text)) {
    score += 18;
  }

  if (/\b(today|tonight|tomorrow|monday|tuesday|wednesday|thursday|friday)\b/.test(text)) {
    score += 11;
  }

  if (/\b(next week|later|someday|optional|stretch)\b/.test(text)) {
    score -= 16;
  }

  return clamp(Math.round(score), 24, 99);
}

function scoreImpact(segment) {
  const text = segment.toLowerCase();
  let score = 44;

  score += countKeywordHits(text, IMPACT_TERMS) * 8;

  if (/\b(grade|gpa|final|midterm|project|portfolio|internship)\b/.test(text)) {
    score += 14;
  }

  if (/\b(clean up|organize|optional)\b/.test(text)) {
    score -= 10;
  }

  return clamp(Math.round(score), 28, 99);
}

function scoreEffort(segment) {
  const text = segment.toLowerCase();
  const wordCount = cleanSegment(segment).split(" ").filter(Boolean).length;
  let score = 26 + wordCount * 2;

  score += countKeywordHits(text, HIGH_EFFORT_TERMS) * 10;
  score -= countKeywordHits(text, LOW_EFFORT_TERMS) * 7;

  if (/\b(short|quick|simple|light)\b/.test(text)) {
    score -= 10;
  }

  return clamp(Math.round(score), 18, 94);
}

function computePriority(urgency, impact, effort) {
  const priority = urgency * 0.56 + impact * 0.44 - effort * 0.14;
  return clamp(Math.round(priority), 20, 99);
}

function priorityBand(priority) {
  if (priority >= 78) {
    return "Critical";
  }

  if (priority >= 59) {
    return "Soon";
  }

  return "Buffer";
}

function timeboxLabel(effort) {
  if (effort >= 80) {
    return "Deep block";
  }

  if (effort >= 62) {
    return "90 min";
  }

  if (effort >= 44) {
    return "45 min";
  }

  return "20 min";
}

function defaultStage(index) {
  if (index === 0) {
    return "Focus";
  }

  if (index <= 3) {
    return "Ready";
  }

  return "Inbox";
}

function preferredDayIndexes(task) {
  const text = task.source.toLowerCase();

  if (/\b(exam|quiz|midterm|final|deadline|submit|lab)\b/.test(text)) {
    return [0, 1, 2, 3, 4];
  }

  if (/\b(review|presentation|study group|mentor|share|demo)\b/.test(text)) {
    return [2, 3, 4, 1, 0];
  }

  if (task.category === "Wellbeing") {
    return [2, 4, 1, 3, 0];
  }

  if (task.effort >= 72) {
    return [1, 0, 2, 3, 4];
  }

  return [0, 1, 2, 3, 4];
}

function chooseWeekday(task, week, dayLoads) {
  const indexes = preferredDayIndexes(task);

  return indexes
    .map((index) => week[index])
    .sort((left, right) => {
      const leftLoad = dayLoads.get(left.key) ?? 0;
      const rightLoad = dayLoads.get(right.key) ?? 0;
      return leftLoad - rightLoad;
    })[0];
}

function createTask(segment, index) {
  const category = detectCategory(segment);
  const urgency = scoreUrgency(segment);
  const impact = scoreImpact(segment);
  const effort = scoreEffort(segment);
  const priority = computePriority(urgency, impact, effort);

  return {
    id: `task-${index + 1}`,
    title: titleFromSegment(segment),
    description: descriptionFromSegment(segment),
    category,
    urgency,
    impact,
    effort,
    priority,
    priorityBand: priorityBand(priority),
    timebox: timeboxLabel(effort),
    source: cleanSegment(segment),
    stage: "Inbox",
    dueDay: "",
    dueLabel: "",
  };
}

function doneDefinitionForTask(task) {
  if (task.category === "Assignments") {
    return "A real draft or submission-ready file exists.";
  }

  if (task.category === "Exam Prep") {
    return "You have solved, reviewed, or recalled the material without guessing.";
  }

  if (task.category === "Class Notes") {
    return "The notes are compressed into a summary you can actually reuse.";
  }

  if (task.category === "Admin") {
    return "The message or form is sent and the response path is clear.";
  }

  return "A visible artifact exists and the next step is unblocked.";
}

function createCheckIns(tasks, week) {
  const firstTask = tasks[0];
  const blockerTask = tasks.find((task) => task.urgency >= 84 && task.effort >= 62) ?? tasks[1] ?? tasks[0];
  const finishTask = tasks.find((task) => task.priorityBand !== "Buffer") ?? tasks[0];

  return [
    {
      label: "Kickoff lock-in",
      when: `${week[0].label} ${week[0].dateLabel}`,
      note: firstTask
        ? `Start ${firstTask.title.toLowerCase()} before distractions pile up.`
        : "Choose one real target before the week starts moving.",
    },
    {
      label: "Midweek checkpoint",
      when: `${week[2].label} ${week[2].dateLabel}`,
      note: blockerTask
        ? `If ${blockerTask.title.toLowerCase()} is still blocked, shrink scope or ask for help today.`
        : "Check whether your hardest work still fits the week.",
    },
    {
      label: "Friday closeout",
      when: `${week[4].label} ${week[4].dateLabel}`,
      note: finishTask
        ? `Ship ${finishTask.title.toLowerCase()} and update the brief before you shut down.`
        : "Archive progress, note carry-over work, and protect recovery time.",
    },
  ];
}

function createAgentBriefs(tasks, objective) {
  return tasks.slice(0, 3).map((task, index) => ({
    id: `brief-${index + 1}`,
    title: task.title,
    prompt: `Act as a study planning agent. Turn "${task.description}" into a ${task.timebox.toLowerCase()} session for "${objective}". Return the smallest useful first step, the working sequence, and one fallback if I get blocked.`,
    handoff: `${task.priorityBand} priority · ${task.dueLabel} · ${task.category}`,
    doneDefinition: doneDefinitionForTask(task),
  }));
}

export function extractSegments(rawText) {
  const lines = rawText
    .split(/\n+/)
    .flatMap((line) => line.split(/[.;](?=\s+[A-Z]|\s*$)/))
    .map(cleanSegment)
    .filter((segment) => segment.length >= 12);

  return dedupe(lines);
}

export function getWorkweek(baseDate = new Date()) {
  const monday = new Date(baseDate);
  monday.setHours(0, 0, 0, 0);

  const day = monday.getDay();
  const delta = day === 0 ? -6 : 1 - day;
  monday.setDate(monday.getDate() + delta);

  return Array.from({ length: 5 }, (_, index) => {
    const current = new Date(monday);
    current.setDate(monday.getDate() + index);
    const key = current.toISOString().slice(0, 10);

    return {
      key,
      label: WEEKDAY_FORMATTER.format(current),
      dateLabel: DATE_FORMATTER.format(current),
    };
  });
}

export function groupTasksByStage(tasks) {
  return STAGES.map((stage) => ({
    stage,
    tasks: sortTasksForDisplay(tasks.filter((task) => task.stage === stage)),
  }));
}

export function groupTasksByDay(tasks, week) {
  return week.map((day) => ({
    ...day,
    tasks: sortTasksForDisplay(tasks.filter((task) => task.dueDay === day.key)),
  }));
}

export function sortTasksForDisplay(tasks) {
  return [...tasks].sort((left, right) => {
    if (right.priority !== left.priority) {
      return right.priority - left.priority;
    }

    return right.urgency - left.urgency;
  });
}

export function createInsights(tasks, objective, week, weekLabel) {
  const sorted = sortTasksForDisplay(tasks);
  const topTask = sorted[0];
  const quickWins = sorted.filter((task) => task.effort <= 44).slice(0, 3);
  const riskTask =
    sorted.find((task) => task.urgency >= 82 && task.effort >= 62) ??
    sorted.find((task) => task.priorityBand === "Critical") ??
    sorted[0];

  const categoryTotals = new Map();
  for (const task of sorted.slice(0, 5)) {
    categoryTotals.set(task.category, (categoryTotals.get(task.category) ?? 0) + 1);
  }

  const focusCategory =
    [...categoryTotals.entries()].sort((left, right) => right[1] - left[1])[0]?.[0] ?? "Planning";

  return {
    headline: objective,
    focus: `${focusCategory} is driving the week, so keep the hardest block protected early.`,
    quickWins:
      quickWins.length > 0
        ? quickWins.map((task) => task.title)
        : ["Define one tiny win you can finish in the first 20 minutes."],
    blocker: riskTask
      ? `${riskTask.title} is the biggest risk. Remove friction before ${riskTask.dueLabel}.`
      : "No major delivery risk detected yet.",
    deadlineWatch: riskTask
      ? `Protect ${riskTask.title.toLowerCase()} by ${riskTask.dueLabel}.`
      : `Keep the week inside ${weekLabel}.`,
    rhythm:
      topTask && topTask.urgency >= 84
        ? "Front-load deep work on Monday and Tuesday, then use Thursday for review and polish."
        : "Use the first half of the week for heavy study blocks and the second half for revision and handoff.",
    recovery: "Leave one low-pressure block open for catch-up, office hours, or an early stop if energy drops.",
    checkIns: createCheckIns(sorted, week),
    agentBriefs: createAgentBriefs(sorted, objective),
  };
}

export function generateStudyPlan(
  rawText,
  { objective = "Turn messy coursework and deadlines into a stable week", baseDate = new Date(), maxTasks = 8 } = {},
) {
  const segments = extractSegments(rawText);
  const effectiveSegments =
    segments.length > 0 ? segments : [`Clarify the next study week around ${objective.toLowerCase()}`];

  const week = getWorkweek(baseDate);
  const weekLabel = `${WEEK_LABEL_FORMATTER.format(new Date(week[0].key))} - ${WEEK_LABEL_FORMATTER.format(
    new Date(week[week.length - 1].key),
  )}`;

  const rankedTasks = effectiveSegments
    .slice(0, maxTasks)
    .map((segment, index) => createTask(segment, index))
    .sort((left, right) => right.priority - left.priority)
    .map((task, index) => ({ ...task, stage: defaultStage(index) }));

  const dayLoads = new Map(week.map((day) => [day.key, 0]));
  const tasks = rankedTasks.map((task) => {
    const selectedDay = chooseWeekday(task, week, dayLoads);
    dayLoads.set(selectedDay.key, (dayLoads.get(selectedDay.key) ?? 0) + Math.max(1, task.effort / 34));

    return {
      ...task,
      dueDay: selectedDay.key,
      dueLabel: `${selectedDay.label} ${selectedDay.dateLabel}`,
    };
  });

  return {
    tasks,
    week,
    weekLabel,
    summary: createInsights(tasks, objective, week, weekLabel),
    generatedAt: new Date(baseDate).toISOString(),
  };
}
