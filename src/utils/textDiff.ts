/**
 * Word-level diff used to highlight what a suggestion changes (ANTES / DEPOIS).
 * Longest common subsequence over words and whitespace; small texts only (résumé fields).
 */

export type DiffPart = { kind: 'same' | 'added' | 'removed'; text: string }

const MAX_TOKENS = 1500

export function tokenize(text: string): string[] {
  // Words, runs of whitespace and each punctuation mark apart: "pagamento" and "pagamento," share the word
  return text.match(/\s+|[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) ?? []
}

/** Joins consecutive parts of the same kind ("a" + " " + "b" -> "a b"). */
function merge(parts: DiffPart[]): DiffPart[] {
  const out: DiffPart[] = []
  for (const p of parts) {
    const last = out[out.length - 1]
    if (last && last.kind === p.kind) last.text += p.text
    else out.push({ ...p })
  }
  return out
}

/**
 * A change spanning several words reads as one block: whitespace kept "same" between two
 * changes belongs to both sides, and inside each run of changes all removed text comes
 * first and all added text second ("Responsável pelo" -> "Conduzi o", not word by word).
 */
function groupChanges(parts: DiffPart[]): DiffPart[] {
  const out: DiffPart[] = []
  let removed = ''
  let added = ''
  const flush = () => {
    if (removed) out.push({ kind: 'removed', text: removed })
    if (added) out.push({ kind: 'added', text: added })
    removed = ''
    added = ''
  }
  parts.forEach((p, i) => {
    const between = p.kind === 'same' && /^\s+$/.test(p.text) && i > 0 && i < parts.length - 1 && parts[i - 1].kind !== 'same' && parts[i + 1].kind !== 'same'
    if (p.kind === 'removed') removed += p.text
    else if (p.kind === 'added') added += p.text
    else if (between) {
      removed += p.text
      added += p.text
    } else {
      flush()
      out.push({ ...p })
    }
  })
  flush()
  return merge(out)
}

export function diffWords(before: string, after: string): DiffPart[] {
  const a = tokenize(before)
  const b = tokenize(after)
  if (a.length > MAX_TOKENS || b.length > MAX_TOKENS) {
    return merge([
      ...(before ? [{ kind: 'removed' as const, text: before }] : []),
      ...(after ? [{ kind: 'added' as const, text: after }] : [])
    ])
  }
  // lcs[i][j] = LCS length of a[i..] and b[j..]
  const lcs: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1])
    }
  }
  const parts: DiffPart[] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      parts.push({ kind: 'same', text: a[i] })
      i++
      j++
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      parts.push({ kind: 'removed', text: a[i++] })
    } else {
      parts.push({ kind: 'added', text: b[j++] })
    }
  }
  while (i < a.length) parts.push({ kind: 'removed', text: a[i++] })
  while (j < b.length) parts.push({ kind: 'added', text: b[j++] })
  return groupChanges(merge(parts))
}

/** Parts for the ANTES column (no additions) and the DEPOIS column (no removals). */
export function splitDiff(before: string, after: string): { before: DiffPart[]; after: DiffPart[] } {
  const parts = diffWords(before, after)
  return {
    before: merge(parts.filter(p => p.kind !== 'added')),
    after: merge(parts.filter(p => p.kind !== 'removed'))
  }
}
