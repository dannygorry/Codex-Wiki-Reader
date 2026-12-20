/** Each relic era's metal, so eras can be told apart at a glance. Fixed: they read on any theme. */
const ERA_COLORS: Record<string, string> = {
  Lith: '#C2875A',
  Meso: '#AEB8C4',
  Neo: '#D8B65A',
  Axi: '#8FD0E0',
  Requiem: '#D46A6A',
  Omnia: '#B79CF0',
};

export const eraColor = (era: string): string => ERA_COLORS[era] ?? '#8A94A6';

/** "Meso Y2" → { era: "Meso", code: "Y2" }. */
export function splitRelicName(name: string): { era: string; code: string } {
  const era = name.split(' ')[0] ?? '';
  return { era, code: name.slice(era.length).trim() };
}
