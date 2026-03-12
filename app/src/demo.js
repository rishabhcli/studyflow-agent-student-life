import { createWorkspace } from "./state.js";

export const DEMO_INPUT = `Goal: Survive a heavy school week without missing the real deadlines.
- Physics lab report is due Thursday night and the data section still needs a clean rewrite.
- Econ midterm is Friday morning and weeks three and four notes are still messy.
- Need to turn the AI ethics lecture into flashcards before Wednesday study group.
- Group project deck needs three stronger slides and a cleaner demo story before mentor review.
- Campus job shift on Wednesday kills deep work time, so front-load the hardest block.
- Email the professor about the citation format question on the public policy memo.
- Blocker: evening study sessions keep getting wrecked by noise in the dorm.
- Need a realistic accountability cadence so the week does not collapse into last-minute panic.`;

export function createSeedWorkspace(baseDate = new Date()) {
  return createWorkspace({
    workspaceName: "Asha's Week Control",
    objective: "Turn chaotic class work, notes, and blockers into a calm exam week",
    sourceInput: DEMO_INPUT,
    baseDate,
    mutateTasks(tasks) {
      return tasks.map((task, index) => {
        if (index === 0) {
          return { ...task, stage: "Focus" };
        }

        if (index === 1 || index === 2) {
          return { ...task, stage: "Ready" };
        }

        if (index === 4) {
          return { ...task, stage: "Done" };
        }

        return task;
      });
    },
  });
}
