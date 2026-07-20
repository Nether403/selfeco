export type GoalState = "playing" | "won" | "lost";

export const SURVIVE_GOAL_SECONDS = 180;

export interface SessionGoal {
  state: GoalState;
  possessedTime: number;
  goalSeconds: number;
  /** Creature id that died while possessed (for loss). */
  lostCreatureId: number | null;
}

export function createSessionGoal(goalSeconds = SURVIVE_GOAL_SECONDS): SessionGoal {
  return {
    state: "playing",
    possessedTime: 0,
    goalSeconds,
    lostCreatureId: null,
  };
}

export function tickSessionGoal(
  goal: SessionGoal,
  dt: number,
  possessedId: number | null,
  possessedAlive: boolean,
): void {
  if (goal.state !== "playing") return;

  if (possessedId !== null && !possessedAlive) {
    goal.state = "lost";
    goal.lostCreatureId = possessedId;
    return;
  }

  if (possessedId !== null && possessedAlive) {
    goal.possessedTime += dt;
    if (goal.possessedTime >= goal.goalSeconds) {
      goal.state = "won";
    }
  }
}

export function remainingSeconds(goal: SessionGoal): number {
  return Math.max(0, goal.goalSeconds - goal.possessedTime);
}

export function formatSurviveTimer(goal: SessionGoal): string {
  const rem = remainingSeconds(goal);
  const m = Math.floor(rem / 60);
  const s = Math.floor(rem % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}
