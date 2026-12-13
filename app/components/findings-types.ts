export type Level = "high" | "medium" | "low";

export type Finding = {
  title: string;
  severity: Level;
  confidence: Level;
  confidenceReason: string;
  why: string;
  suggestedFix: string;
  evidence: string;
};
