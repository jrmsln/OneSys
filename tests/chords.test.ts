import assert from 'node:assert/strict'
import { test } from 'node:test'
import { toNashvilleNumbers, transposeChords } from '../src/lib/songCharts.ts'
import { parseChordProLine, visibleChordProLines } from '../src/lib/chordPro.ts'

test('keeps every chord unchanged in the same key', () => {
  const chart = 'G7 Cmaj7 Am7 Dsus4 Cadd9 D/F# Em7/D A2 Bm7b5 C6/9 G(add9) Db'
  assert.equal(transposeChords(chart, 'G', 'G'), chart)
})

test('keeps chord endings when transposing', () => {
  assert.equal(
    transposeChords('G7 Cmaj7 Am7 Dsus4 Cadd9 Em7/D A2 Bm7b5 C6/9 G(add9)', 'G', 'A'),
    'A7 Dmaj7 Bm7 Esus4 Dadd9 F#m7/E B2 C#m7b5 D6/9 A(add9)',
  )
})

test('spells notes for the target key', () => {
  assert.equal(transposeChords('D/F#', 'G', 'A'), 'E/G#')
  assert.equal(transposeChords('C F G/B', 'C', 'Eb'), 'Eb Ab Bb/D')
})

test('writes Nashville numbers', () => {
  assert.equal(toNashvilleNumbers('G D/F# Em7 Cmaj7 D7 Dsus4', 'G'), '1 5/7 6m7 4maj7 5⁷ 5sus4')
})

test('leaves words that are not chords alone', () => {
  assert.equal(transposeChords('Chorus Bridge Amen N.C.', 'G', 'A'), 'Chorus Bridge Amen N.C.')
})

test('transposes a ChordPro chart exactly once', () => {
  assert.deepEqual(visibleChordProLines('{title: Demo}\n[G]Hello [D7]there', 'G', 'A', 'chords'), ['[A]Hello [E7]there'])
})

test('pairs each chord with the words after it', () => {
  assert.deepEqual(parseChordProLine('[G]Hello [D7]there'), [{ chord: 'G', text: 'Hello ' }, { chord: 'D7', text: 'there' }])
  assert.deepEqual(parseChordProLine('Oh [C]yes'), [{ chord: '', text: 'Oh ' }, { chord: 'C', text: 'yes' }])
  assert.deepEqual(parseChordProLine('No chords'), [{ chord: '', text: 'No chords' }])
  assert.deepEqual(parseChordProLine(''), [{ chord: '', text: '' }])
})
