import { describe, expect, it } from "vitest";
import {
  createSessionGoal,
  formatSurviveTimer,
  tickSessionGoal,
} from "./SessionGoal";

describe("session goal", () => {
  it("only accrues time while possessed", () => {
    const g = createSessionGoal(10);
    tickSessionGoal(g, 2, null, false);
    expect(g.possessedTime).toBe(0);
    tickSessionGoal(g, 3, 1, true);
    expect(g.possessedTime).toBe(3);
    expect(g.state).toBe("playing");
  });

  it("wins after goal seconds possessed", () => {
    const g = createSessionGoal(5);
    tickSessionGoal(g, 5, 7, true);
    expect(g.state).toBe("won");
  });

  it("loses when possessed creature dies", () => {
    const g = createSessionGoal(180);
    tickSessionGoal(g, 1, 3, false);
    expect(g.state).toBe("lost");
    expect(g.lostCreatureId).toBe(3);
  });

  it("formats remaining timer", () => {
    const g = createSessionGoal(180);
    g.possessedTime = 65;
    expect(formatSurviveTimer(g)).toBe("1:55");
  });
});
