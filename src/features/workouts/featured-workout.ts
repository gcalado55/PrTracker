import type { EffectiveSession, EffectiveTemplate } from './workout-reads';

/** Prefer today's plan, then the last completed workout. A single workout can stand alone. */
export function selectFeaturedWorkout(templates: EffectiveTemplate[], sessions: EffectiveSession[], date: Date): EffectiveTemplate | undefined {
  const weekday = (date.getDay() + 6) % 7;
  const scheduled = templates.find(template => (template.weekdays & (1 << weekday)) !== 0);
  if (scheduled) return scheduled;
  const byId = new Map(templates.map(template => [template.id, template]));
  const recent = sessions.filter(session => session.state === 'completed' && session.sourceTemplateId && byId.has(session.sourceTemplateId))
    .sort((a, b) => (b.endedAt ?? b.startedAt).localeCompare(a.endedAt ?? a.startedAt) || a.id.localeCompare(b.id))[0];
  return recent?.sourceTemplateId ? byId.get(recent.sourceTemplateId) : templates.length === 1 ? templates[0] : undefined;
}
