import type { AdvisorCatalog, AdvisorCondition, AdvisorEvaluation, AdvisorSnapshot } from './types';

function matchesCondition(condition: AdvisorCondition, snapshot: AdvisorSnapshot): boolean {
  const raw = snapshot[condition.metric];
  if (typeof raw !== 'number' || Number.isNaN(raw)) return false;

  switch (condition.op) {
    case '<':
      return raw < condition.value;
    case '<=':
      return raw <= condition.value;
    case '>':
      return raw > condition.value;
    case '>=':
      return raw >= condition.value;
    case '==':
      return raw === condition.value;
    case '!=':
      return raw !== condition.value;
    default:
      return false;
  }
}

function interpolate(template: string, snapshot: AdvisorSnapshot): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const val = snapshot[key];
    return val === undefined ? '' : String(val);
  });
}

/**
 * Pure, framework-agnostic rules evaluator for in-game officer guidance.
 * Zero Three.js or DOM dependencies so it can be reused across projects.
 */
export class AdvisorEngine {
  private readonly catalog: AdvisorCatalog;
  private readonly sortedRules: AdvisorCatalog['rules'];

  constructor(catalog: AdvisorCatalog) {
    this.catalog = catalog;
    this.sortedRules = [...catalog.rules].sort((a, b) => b.priority - a.priority);
  }

  evaluate(snapshot: AdvisorSnapshot): AdvisorEvaluation {
    const matched = this.sortedRules.filter((rule) => matchesCondition(rule.condition, snapshot));
    if (matched.length === 0) {
      const text = interpolate(this.catalog.fallback.text, snapshot);
      return {
        speaker: this.catalog.fallback.speaker,
        portrait: this.catalog.fallback.portrait,
        lines: [text],
        messages: [{ speaker: this.catalog.fallback.speaker, portrait: this.catalog.fallback.portrait, text }],
      };
    }

    const top = matched[0];
    const limit = Math.max(1, this.catalog.maxLines);
    const selected = matched.slice(0, limit);
    const messages = selected.map((rule) => ({
      speaker: rule.speaker,
      portrait: rule.portrait,
      text: interpolate(rule.template, snapshot),
    }));
    return {
      speaker: top.speaker,
      portrait: top.portrait,
      lines: messages.map((m) => m.text),
      messages,
    };
  }

  getActionFeedback(actionId: string): string {
    return this.catalog.actionFeedback[actionId] ?? '';
  }
}
