export type AdvisorOp = '<' | '<=' | '>' | '>=' | '==' | '!=';

export type AdvisorPortrait = 'sailor' | 'officer' | 'pilot';

export type AdvisorSnapshot = Record<string, number | string>;

export interface AdvisorCondition {
  metric: string;
  op: AdvisorOp;
  value: number;
}

export interface AdvisorRule {
  id: string;
  priority: number;
  speaker: string;
  portrait: AdvisorPortrait;
  condition: AdvisorCondition;
  template: string;
}

export interface AdvisorFallback {
  speaker: string;
  portrait: AdvisorPortrait;
  text: string;
}

export interface AdvisorCatalog {
  maxLines: number;
  rules: AdvisorRule[];
  fallback: AdvisorFallback;
  actionFeedback: Record<string, string>;
}

export interface AdvisorMessageEntry {
  speaker: string;
  portrait: AdvisorPortrait;
  text: string;
}

export interface AdvisorEvaluation {
  speaker: string;
  portrait: AdvisorPortrait;
  lines: string[];
  messages: AdvisorMessageEntry[];
}
