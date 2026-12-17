import type { Section } from '@codex/shared';

export interface SectionGroup {
  key: string;
  /** Null for the lead, which is always shown and never folds. */
  heading: string | null;
  sections: Section[];
}

/**
 * Groups a tab's sections for folding: each level-2 section folds together
 * with the level-3 sections under it.
 */
export function groupSections(sections: Section[]): SectionGroup[] {
  const groups: SectionGroup[] = [];
  for (const s of sections) {
    const last = groups[groups.length - 1];
    if (s.level === 3 && last && last.heading !== null) {
      last.sections.push(s);
    } else if (s.level === 0 && last && last.heading === null) {
      last.sections.push(s);
    } else {
      groups.push({ key: `${s.index}`, heading: s.level === 0 ? null : s.heading, sections: [s] });
    }
  }
  return groups;
}
