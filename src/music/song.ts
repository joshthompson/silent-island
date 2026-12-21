import { ON as FOREST } from '../forest' // FOREST
import type { Track, Voice } from './synth'
import { WOODWIND } from './woodwind' // FOREST

/**
 * Silent Island's song, in A minor, made of riffs: two bars each, over the same
 * four chords, Am F C G, half a bar each. Lead, strings and bass each play
 * one riff at a time, all of them starting together, so any riff fits with
 * any other. Each riff is out in the level to be collected: till it is,
 * its turn is silent. The drums are a beat the tokens build, a hit each.
 *
 * Patterns are the run game's (see `synth.ts`): one token a step, `A4` a
 * note, `-` a rest, `_` the note before held on, `x` a drum hit. Written
 * half a bar (one chord) to a line.
 */

export const BPM = FOREST ? WOODWIND.bpm : 120 // FOREST: was 120
export const STEPS_PER_BEAT = 4
export const STEPS_PER_BAR = 16
/** A riff is two bars. */
export const RIFF_STEPS = 32

export type Part = 'lead' | 'strings' | 'bass' | 'drums'
/** Top to bottom, as they're drawn on the music bar. */
export const PARTS: Part[] = ['lead', 'strings', 'bass', 'drums']

export interface Riff {
	id: string
	part: RiffPart
	tracks: Track[]
}

/** Half bars, a chord each, as one pattern. */
const halves = (...lines: string[]) => lines.join(' ')
/** The same three notes, one for each of a chord's voices: a chord a half bar. */
const chords = (
	voicings: [string, string, string][],
	rhythm: (note: string) => string,
): string[] => [0, 1, 2].map((voice) => halves(...voicings.map((chord) => rhythm(chord[voice]))))

/** Am F C G, voiced close so each moves as little as it can to the next. */
const VOICINGS: [string, string, string][] = [
	['A3', 'C4', 'E4'],
	['A3', 'C4', 'F4'],
	['G3', 'C4', 'E4'],
	['G3', 'B3', 'D4'],
]

const lead = (id: string, voice: Track['voice'], pattern: string, gain: number, gate = 0.8): Riff => ({
	id,
	part: 'lead',
	tracks: [{ voice, pattern, gain, gate }],
})

const strings = (id: string, patterns: string[], gain = 0.05, gate = 0.95, voice: Track['voice'] = 'strings'): Riff => ({
	id,
	part: 'strings',
	tracks: patterns.map((pattern) => ({ voice, pattern, gain, gate })),
})

const bass = (id: string, pattern: string, voice: Track['voice'] = 'bass', gain = 0.13, gate = 0.55): Riff => ({
	id,
	part: 'bass',
	tracks: [{ voice, pattern, gain, gate }],
})

/** The song's riffs: in the forest, its own song's. */
export const RIFFS: Riff[] = FOREST ? WOODWIND.riffs : [ // FOREST: was without the forest's
	// --- Lead ---------------------------------------------------------------
	// A bright square tune, up and down the chords
	lead(
		'lead1',
		'square',
		halves('A4 - C5 - E5 _ D5 C5', 'A4 - C5 - F5 _ E5 C5', 'G4 - C5 - E5 _ G5 _', 'D5 _ _ _ B4 _ G4 _'),
		0.045,
	),
	// Plucked, answering it, up to a high C
	lead(
		'lead2',
		'pluck',
		halves('E5 _ _ A5 _ _ G5 _', 'F5 _ _ E5 _ _ C5 _', 'E5 _ _ G5 _ _ C6 _', 'B5 _ _ _ _ _ _ _'),
		0.07,
		0.9,
	),
	// Up the climb: big, wide arpeggios
	lead(
		'lead3',
		'supersaw',
		halves('A4 _ E4 _ A4 _ C5 _', 'A4 _ F4 _ C5 _ A4 _', 'G4 _ E4 _ C5 _ E4 _', 'D5 _ B4 _ G4 _ D4 _'),
		0.06,
		0.85,
	),

	// --- Strings ------------------------------------------------------------
	// Held chords
	strings(
		'strings1',
		chords(VOICINGS, (n) => `${n} _ _ _ _ _ _ _`),
		0.045,
	),
	// Bowed in a push and a pull
	strings(
		'strings2',
		chords(VOICINGS, (n) => `${n} _ _ ${n} _ _ ${n} _`),
		0.04,
		0.8,
	),
	// A high line rising over a soft chord
	{
		id: 'strings3',
		part: 'strings',
		tracks: [
			{
				voice: 'strings',
				pattern: halves('A4 _ _ _ C5 _ _ _', 'A4 _ _ _ C5 _ F5 _', 'G4 _ _ _ C5 _ E5 _', 'D5 _ _ _ B4 _ G4 _'),
				gain: 0.05,
				gate: 0.95,
			},
			...chords(VOICINGS, (n) => `${n} _ _ _ _ _ _ _`)
				.slice(0, 2)
				.map((pattern) => ({ voice: 'strings' as const, pattern, gain: 0.03, gate: 0.95 })),
		],
	},
	// Trembling, every sixteenth
	strings(
		'strings4',
		chords(VOICINGS, (n) => Array(8).fill(n).join(' ')),
		0.03,
		0.9,
	),

	// --- Bass ---------------------------------------------------------------
	// Driving eighths on the root
	bass('bass1', halves('A2 - A2 - A2 - A2 -', 'F2 - F2 - F2 - F2 -', 'C2 - C2 - C2 - C2 -', 'G2 - G2 - G2 - G2 -')),
	// Octaves, bouncing
	bass('bass2', halves('A2 - A3 - A2 - A3 -', 'F2 - F3 - F2 - F3 -', 'C2 - C3 - C2 - C3 -', 'G2 - G3 - G2 - G3 -')),
	// Funky, walking up to the next chord
	bass('bass3', halves('A2 _ - A2 - - C3 -', 'F2 _ - F2 - - A2 -', 'C2 _ - C2 - - E2 -', 'G2 _ - G2 - B2 - D3')),
	// Long and round, low down
	bass(
		'bass4',
		halves('A2 _ _ _ _ _ E2 _', 'F2 _ _ _ _ _ C3 _', 'C2 _ _ _ _ _ G2 _', 'G2 _ _ _ B2 _ _ _'),
		'sub',
		0.2,
		0.9,
	),
]

export const RIFF = new Map(RIFFS.map((riff) => [riff.id, riff]))
/** The parts made of riffs; the drums are made of tokens. */
export type RiffPart = Exclude<Part, 'drums'>
export const RIFF_PARTS: RiffPart[] = ['lead', 'strings', 'bass']
export const RIFFS_OF: Record<RiffPart, Riff[]> = {
	lead: RIFFS.filter((r) => r.part === 'lead'),
	strings: RIFFS.filter((r) => r.part === 'strings'),
	bass: RIFFS.filter((r) => r.part === 'bass'),
}

/** A hit of the drum beat: on which of a bar's 16 steps, on what, and whether it's a big one, a beat to move to. */
export interface DrumHit {
	step: number
	voice: Voice
	gain: number
	accent: boolean
}

const hit = (step: number, voice: Voice, gain: number, accent = false): DrumHit => ({ step, voice, gain, accent })

/**
 * The drums: a bar's beat, played over and over, built a hit at a time from
 * the tokens collected, in this order. A kick on one, then the backbeat,
 * then hats, then the fills that make it groove.
 */
export const DRUM_BEAT: DrumHit[] = FOREST ? WOODWIND.drums : [ // FOREST: was without the forest's
	hit(0, 'kick', 0.28, true),
	hit(4, 'snare', 0.09, true),
	hit(8, 'kick', 0.28, true),
	hit(12, 'snare', 0.09, true),
	hit(2, 'hat', 0.04),
	hit(6, 'hat', 0.04),
	hit(10, 'hat', 0.04),
	hit(14, 'openHat', 0.03),
	hit(11, 'kick', 0.24, true),
	hit(0, 'hat', 0.035),
	hit(4, 'hat', 0.035),
	hit(8, 'hat', 0.035),
	hit(12, 'hat', 0.035),
	hit(7, 'snare', 0.035),
	hit(15, 'snare', 0.04),
	hit(12, 'clap', 0.06, true),
]
