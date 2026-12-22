import { toNashvilleNumbers, transposeChords } from './songCharts.ts'

export type ChordProLine = { chord: string; text: string }[]

export function transformChordPro(source: string, fromKey: string, toKey: string, notationMode: 'chords' | 'nashville') {
  return source.replace(/\[([^\]]+)\]/g, (_match, chord: string) => {
    const transformed = notationMode === 'nashville' ? toNashvilleNumbers(chord, fromKey) : transposeChords(chord, fromKey, toKey)
    return `[${transformed}]`
  })
}

// Splits "[G]Hello [D7]there" into chords paired with the words that follow them,
// so each chord is drawn directly above its own word.
export function parseChordProLine(line: string): ChordProLine {
  const [intro, ...parts] = line.split(/\[([^\]]+)\]/)
  const tokens: ChordProLine = intro || !parts.length ? [{ chord: '', text: intro }] : []
  for (let index = 0; index < parts.length; index += 2) {
    tokens.push({ chord: parts[index], text: parts[index + 1] })
  }
  return tokens
}

export function visibleChordProLines(source: string, fromKey: string, toKey: string, notationMode: 'chords' | 'nashville') {
  return transformChordPro(source, fromKey, toKey, notationMode).split('\n').filter((line) => !/^\s*\{(?:title|artist|key|meta):/i.test(line))
}
