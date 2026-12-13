import type { Expression } from '../../shared/contracts.ts'

// One value per parameter. A temporary reaction overrides the preview, keeping appearance.
export function mix(expressions: Map<string, Expression>, selected: string[], reaction: string[]) {
  const result = new Map<string, number>()
  for (const name of [...selected, ...reaction]) {
    const p = expressions.get(name)
    if (!p || (reaction.length && !reaction.includes(name) && !p.Id.startsWith('Paramcol_'))) continue
    result.set(p.Id, p.Value)
  }
  return result
}
