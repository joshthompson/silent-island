import type { DrumHit, Riff } from './song'
import type { Track } from './synth'

/**
 * FOREST: the Woodwind Forest's song, playing from the start: everything
 * in it's heard, nothing to collect. Old and gentle, a bard's tune, in D
 * dorian: a recorder over a lute's broken chords and a soft bed of
 * strings, a round low bass, and a hand drum and a tambourine.
 *
 * Each part has four riffs, two bars each, and they go round together, so
 * it's eight bars, over these chords, a half bar each:
 *
 *   Dm C  Dm Am | Dm C  F  C | F  C  G  Dm | Bb C  Dm Dm
 *
 * Patterns as `song.ts`'s: one token a step, `-` a rest, `_` held on.
 */

const BPM = 84

/** A chord: its root down low for the bass, and three notes close together for the lute and the strings. */
interface Chord {
	root: string
	fifth: string
	notes: [string, string, string]
}
const CHORD: Record<string, Chord> = {
	Dm: { root: 'D2', fifth: 'A2', notes: ['A3', 'D4', 'F4'] },
	C: { root: 'C2', fifth: 'G2', notes: ['G3', 'C4', 'E4'] },
	Am: { root: 'A2', fifth: 'E2', notes: ['A3', 'C4', 'E4'] },
	F: { root: 'F2', fifth: 'C3', notes: ['A3', 'C4', 'F4'] },
	G: { root: 'G2', fifth: 'D2', notes: ['G3', 'B3', 'D4'] },
	Bb: { root: 'Bb1', fifth: 'F2', notes: ['Bb3', 'D4', 'F4'] },
}
/** Each riff's chords, a half bar each: the four of them go round in this order. */
const SECTIONS = [
	['Dm', 'C', 'Dm', 'Am'],
	['Dm', 'C', 'F', 'C'],
	['F', 'C', 'G', 'Dm'],
	['Bb', 'C', 'Dm', 'Dm'],
].map((names) => names.map((n) => CHORD[n]))

/** Half bars, a chord each, as one pattern. */
const halves = (...lines: string[]) => lines.join(' ')
/** A pattern over a section's chords, a half bar of it for each. */
const over = (section: Chord[], half: (c: Chord, i: number) => string) => halves(...section.map(half))
/** An octave down. */
const lower = (note: string) => note.replace(/(-?\d)$/, (n) => String(Number(n) - 1))

// --- The recorder ------------------------------------------------------------

const RECORDER = [
	halves('A4 _ _ _ D5 _ E5 _', 'F5 _ _ _ E5 _ D5 _', 'C5 _ D5 _ A4 _ _ _', 'C5 _ B4 _ A4 _ _ _'),
	halves('D5 _ _ _ F5 _ A5 _', 'G5 _ _ _ E5 _ C5 _', 'F5 _ E5 _ D5 _ C5 _', 'E5 _ _ _ _ _ - -'),
	halves('A5 _ _ _ G5 _ F5 _', 'E5 _ _ _ G5 _ _ _', 'D5 _ _ _ B4 _ D5 _', 'A4 _ _ _ _ _ - -'),
	halves('F5 _ _ _ D5 _ Bb4 _', 'C5 _ D5 _ E5 _ G5 _', 'F5 _ _ _ E5 _ C5 _', 'D5 _ _ _ _ _ _ _'),
]

// --- The lute, over soft strings -------------------------------------------------

/** How the lute breaks each section's chords: up and down, in and out, rolling. */
const LUTE: ((c: Chord) => string)[] = [
	(c) => `${lower(c.notes[1])} - ${c.notes[0]} - ${c.notes[1]} - ${c.notes[2]} -`,
	(c) => `${lower(c.notes[1])} - ${c.notes[2]} ${c.notes[1]} - ${c.notes[2]} ${c.notes[1]} -`,
	(c) => `${lower(c.notes[1])} - ${c.notes[0]} ${c.notes[1]} ${c.notes[2]} - ${c.notes[1]} -`,
	(c) => `${lower(c.notes[1])} - ${c.notes[2]} - ${c.notes[1]} - ${c.notes[0]} -`,
]
/** The strings under it, each holding one of the chord's notes, quietly. */
const pad = (section: Chord[]): Track[] =>
	[0, 1, 2].map((voice) => ({ voice: 'strings', pattern: over(section, (c) => `${c.notes[voice]} _ _ _ _ _ _ _`), gain: 0.016, gate: 0.95 }))

// --- The bass -------------------------------------------------------------------

/** Long and low: the root, and in some, its fifth on the half bar's second beat. */
const BASS: ((c: Chord) => string)[] = [
	(c) => `${c.root} _ _ _ _ _ _ _`,
	(c) => `${c.root} _ _ _ ${c.fifth} _ _ _`,
	(c) => `${c.root} _ _ _ _ _ ${c.fifth} _`,
	(c) => `${c.root} _ _ _ ${c.fifth} _ _ _`,
]

const riffs: Riff[] = SECTIONS.flatMap((section, i): Riff[] => [
	{ id: `forest-lead${i + 1}`, part: 'lead', tracks: [{ voice: 'whistle', pattern: RECORDER[i], gain: 0.075, gate: 0.85 }] },
	{
		id: `forest-strings${i + 1}`,
		part: 'strings',
		tracks: [{ voice: 'pluck', pattern: over(section, LUTE[i]), gain: 0.055, gate: 0.9 }, ...pad(section)],
	},
	{ id: `forest-bass${i + 1}`, part: 'bass', tracks: [{ voice: 'sub', pattern: over(section, BASS[i]), gain: 0.17, gate: 0.9 }] },
])

const hit = (step: number, voice: DrumHit['voice'], gain: number, accent = false): DrumHit => ({ step, voice, gain, accent })

/** A hand drum on the first and third beats, softer on the "and" before the third; a tambourine shaken lightly between. */
const drums: DrumHit[] = [
	hit(0, 'tom', 0.1, true),
	hit(8, 'tom', 0.08, true),
	hit(6, 'tom', 0.04),
	hit(4, 'hat', 0.018),
	hit(12, 'hat', 0.018),
	hit(10, 'hat', 0.01),
	hit(14, 'hat', 0.01),
	hit(2, 'hat', 0.008),
	// Blip's heart: not heard while there's music, only once it's gone (see `music.heartHit`)
	hit(0, 'heart', 0.5, true),
]

export const WOODWIND = { bpm: BPM, riffs, drums }
