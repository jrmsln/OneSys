export type ChartSection = { name: string; lyrics: string; chords: string }

export const SONG_KEYS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']

// How many semitones each note is above C.
const KEY_PITCH: Record<string, number> = { C: 0, 'B#': 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, Fb: 4, F: 5, 'E#': 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11, Cb: 11 }

// The same twelve notes, spelled for sharp keys and for flat keys.
const SHARP_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const FLAT_NOTES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
const FLAT_KEYS = ['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb']

const NASHVILLE_NUMBERS = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7']
const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹'

// A chord is a root note, an optional ending (m7, maj9, sus4, 7b5...), and an optional bass note.
const CHORD = /(^|[\s|,;:(])([A-G][#b]?)((?:maj|min|mi|ma|dim|aug|sus|add|omit|no|alt|m|M|6\/9|\d|[#b+°øΔ-]|\([^)\s]*\))*)(?:\/([A-G][#b]?))?(?=$|[\s|,;:)])/g

function transformChords(text: string, transform: (root: string, ending: string, bass: string | undefined) => string) {
  return text.replace(CHORD, (_match, before: string, root: string, ending: string, bass: string | undefined) => `${before}${transform(root, ending, bass)}`)
}

export function transposeChords(text: string, fromKey: string, toKey: string) {
  const semitones = (KEY_PITCH[toKey] ?? 0) - (KEY_PITCH[fromKey] ?? 0)
  // Same key: keep the chart exactly as it was written.
  if (semitones === 0) return text
  const notes = FLAT_KEYS.includes(toKey) ? FLAT_NOTES : SHARP_NOTES
  const move = (note: string) => notes[(KEY_PITCH[note] + semitones + 12) % 12]
  return transformChords(text, (root, ending, bass) => `${move(root)}${ending}${bass ? `/${move(bass)}` : ''}`)
}

export function toNashvilleNumbers(text: string, key: string) {
  const tonic = KEY_PITCH[key] ?? 0
  const number = (note: string) => NASHVILLE_NUMBERS[(KEY_PITCH[note] - tonic + 12) % 12]
  return transformChords(text, (root, ending, bass) => {
    // G7 in the key of C becomes 5⁷, because "57" would be hard to read.
    const clearEnding = ending.replace(/^\d+/, (digits) => [...digits].map((digit) => SUPERSCRIPT[Number(digit)]).join(''))
    return `${number(root)}${clearEnding}${bass ? `/${number(bass)}` : ''}`
  })
}
