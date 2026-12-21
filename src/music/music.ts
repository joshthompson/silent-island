import { context } from '../audio'
import { OLD_MUSIC } from './old'
import {
	BPM,
	DRUM_BEAT,
	type Part,
	RIFF,
	RIFFS_OF,
	RIFF_PARTS,
	RIFF_STEPS,
	type Riff,
	type RiffPart,
	STEPS_PER_BAR,
	STEPS_PER_BEAT,
} from './song'
import { type Parsed, type Voice, isDrum, parse, playVoice } from './synth'

/**
 * The band: plays the song (see `song.ts`) a riff at a time for each part,
 * lined up a moment ahead on the audio clock, as the run game's music does.
 *
 * Every RIFF_STEPS steps is a slot, and in each slot lead, strings and bass
 * each play one of their riffs: round them in turn, the collected ones
 * heard and the rest silent. Collecting one makes it the part's next: it
 * plays in the next slot that hasn't started, and its part goes on round
 * from there. The drums are a bar's beat, a hit for each token collected
 * (see `DRUM_BEAT`), each heard from the next time its step comes round.
 *
 * The clock it keeps, in steps, is also the beat the world moves to (see
 * `groove`): before anything's been pressed and the audio can start, it
 * runs on the page's clock, and carries on from there in step when it does.
 */

/** How loud it all is, under the sound effects. */
const VOLUME = 0.5
/** How far ahead notes are lined up, in seconds, and how often that's topped up. */
const LOOKAHEAD = 0.15
const TICK_MS = 25

/** A step's length at the song's own tempo. */
const BASE_STEP_SECONDS = 60 / BPM / STEPS_PER_BEAT
/** A step's length now: shorter while the tempo's up. */
export let STEP_SECONDS = BASE_STEP_SECONDS

/**
 * Plays the song `times` as fast (2 for double time), from the next step
 * not lined up yet; 1 is back to the song's own tempo.
 */
export function setTempo(times: number) {
	STEP_SECONDS = BASE_STEP_SECONDS / times
}

/** Each riff's tracks, read and ready, and the steps any of its notes start on. */
const parsed = new Map<string, Parsed[]>()
const onsets = new Map<string, number[]>()
for (const riff of RIFF.values()) {
	const tracks = riff.tracks.map((track) => parse(track, RIFF_STEPS))
	parsed.set(riff.id, tracks)
	onsets.set(
		riff.id,
		[...Array(RIFF_STEPS).keys()].filter((step) => tracks.some((t) => t.events[step])),
	)
}

// --- What plays when --------------------------------------------------------

/** From `slot` on, a part goes round its riffs from the `index`th. */
interface Jump {
	slot: number
	index: number
	/** `performance.now()` it was made, for the bar to flash it in. */
	at: number
	/** Made by collecting a riff, rather than the song starting. */
	collected: boolean
}

/** The riffs collected, and the step each is heard from: none of it lined up before then. */
const collected = new Map<string, number>()
const jumps: Record<RiffPart, Jump[]> = { lead: [], strings: [], bass: [] }
/** For each of the drum beat's hits collected, in order: the step it's heard from, and when it was collected. */
const drumHits: { from: number; at: number }[] = []
/** Hits on their way, tokens still flying to the bar. */
let drumsReserved = 0

/** A new game: nothing collected, every part from its first riff. */
export function resetSong() {
	collected.clear()
	drumHits.length = 0
	drumsReserved = 0
	for (const part of RIFF_PARTS) jumps[part] = [{ slot: 0, index: 0, at: 0, collected: false }]
}
resetSong()

const jumpAt = (part: RiffPart, slot: number) => {
	const list = jumps[part]
	for (let i = list.length - 1; i >= 0; i--) if (list[i].slot <= slot) return list[i]
	return list[0]
}

/** The riff `part` plays in `slot`, heard or a ghost. */
export function riffAt(part: RiffPart, slot: number): Riff {
	const riffs = RIFFS_OF[part]
	const jump = jumpAt(part, slot)
	return riffs[(((jump.index + slot - jump.slot) % riffs.length) + riffs.length) % riffs.length]
}

/** When `part`'s riff in `slot` was put there by collecting it, by `performance.now()`; or undefined. */
export function collectedInto(part: RiffPart, slot: number) {
	const jump = jumps[part].find((j) => j.slot === slot && j.collected)
	return jump?.at
}

export const isCollected = (id: string) => collected.has(id)
/** Whether riff `id` is heard at `step`: collected, and before that step came round. */
export const heardAt = (id: string, step: number) => (collected.get(id) ?? Number.POSITIVE_INFINITY) <= step

/**
 * The slot a riff of `part` collected `ahead` steps from now would play in:
 * the next that hasn't started being played, or after riffs of its part
 * collected just before it and still waiting.
 */
export function nextSlot(part: RiffPart, ahead = 0) {
	const free = Math.ceil((lined() + ahead) / RIFF_STEPS)
	const last = jumps[part][jumps[part].length - 1]
	return last.collected && last.slot >= free ? last.slot + 1 : free
}

/** `id` collected: its part plays it next, in `slot` if that's still to come. Returns the slot. */
export function collectRiff(id: string, slot = 0) {
	const riff = RIFF.get(id)
	if (!riff) return -1
	const at = Math.max(slot, nextSlot(riff.part))
	// Heard from its own slot: not the rest of one it's going by in now
	if (!collected.has(id)) collected.set(id, at * RIFF_STEPS)
	const list = jumps[riff.part].filter((j) => j.slot < at)
	list.push({ slot: at, index: RIFFS_OF[riff.part].indexOf(riff), at: performance.now(), collected: true })
	jumps[riff.part] = list
	return at
}

/** The first step from `from` on that the drum beat's `index`th hit falls on. */
function nextDrumStep(index: number, from: number) {
	const at = DRUM_BEAT[index].step
	const bar = Math.ceil((from - at) / STEPS_PER_BAR)
	return bar * STEPS_PER_BAR + at
}

/**
 * A token collected, on its way to the bar: the drum beat's next hit, and
 * the step it'll be heard from if it lands `ahead` steps from now. Undefined
 * once the beat's full.
 */
export function reserveDrumHit(ahead = 0) {
	if (drumsReserved >= DRUM_BEAT.length) return undefined
	const index = drumsReserved++
	return { index, step: nextDrumStep(index, Math.ceil(lined() + ahead)) }
}

/** A token landed: its hit's heard from `step`, or the next time it comes round if that's gone. */
export function collectDrumHit(index: number, step: number) {
	drumHits[index] = { from: step >= lined() ? step : nextDrumStep(index, lined()), at: performance.now() }
}

/**
 * The mime takes the last drum hit collected back off the bar: it's not
 * heard any more, and the next token collected puts it back. Where it falls
 * in a bar, and how long a bar is, in steps; or undefined if there's none
 * to take, or a token's still flying in.
 */
export function takeDrumHit() {
	const landed = drumHits.filter(Boolean).length
	if (!landed || landed !== drumsReserved) return undefined
	const index = --drumsReserved
	drumHits.length = index
	return { step: DRUM_BEAT[index].step, every: STEPS_PER_BAR }
}

/** The first step any drums are heard from, or Infinity. */
export const drumsFrom = () => Math.min(Number.POSITIVE_INFINITY, ...drumHits.filter(Boolean).map((h) => h.from))

/** A riff's main note: the one it sounds longest, all its tracks together. */
export function mainNote(id: string) {
	const length = new Map<string, number>()
	for (const track of parsed.get(id) ?? []) {
		for (const event of track.events) if (event) length.set(event.note, (length.get(event.note) ?? 0) + event.length)
	}
	let best = 'C4'
	let most = 0
	for (const [note, steps] of length) {
		if (steps > most) {
			best = note
			most = steps
		}
	}
	return best
}

/** The drum hits heard at `step`, with when each was collected. */
export function drumHitsAt(step: number) {
	const hits: { hit: (typeof DRUM_BEAT)[number]; at: number }[] = []
	const within = ((step % STEPS_PER_BAR) + STEPS_PER_BAR) % STEPS_PER_BAR
	drumHits.forEach((h, i) => {
		if (h && step >= h.from && DRUM_BEAT[i].step === within) hits.push({ hit: DRUM_BEAT[i], at: h.at })
	})
	return hits
}

// --- The clock --------------------------------------------------------------

let playing:
	| {
			master: GainNode
			/** The next step to line up, counted from the start, and when it sounds. */
			step: number
			at: number
	  }
	| undefined

/** Before the audio's going: when step 0 was, by the page's clock. */
const pageStart = performance.now()
const pagePosition = () => (performance.now() - pageStart) / 1000 / BASE_STEP_SECONDS

/** How long after it's played a note's heard. */
const latency = () => (context.baseLatency || 0) + (context.outputLatency || 0)

/**
 * Where the song is, in steps, as it's heard now: 0 at the start, and
 * fractions between steps. Always moving forwards, audio or not.
 */
export function position() {
	if (!playing) return pagePosition()
	// Just after the tempo changes, the steps already lined up are still the
	// old length: it waits for them, rather than going back
	heard = Math.max(heard, playing.step - (playing.at - context.currentTime + latency()) / STEP_SECONDS)
	return heard
}
let heard = 0

/** The first step not lined up yet: anything from it on can still change. */
const lined = () => (playing ? playing.step : Math.ceil(pagePosition()))

function start() {
	// Carrying on where the page's clock had got to, a couple of steps on
	const now = pagePosition()
	const step = Math.ceil(now + 2)
	const master = context.createGain()
	master.gain.setValueAtTime(0, context.currentTime)
	master.gain.linearRampToValueAtTime(VOLUME * (1 - hushed), context.currentTime + 0.4)
	const compressor = context.createDynamicsCompressor()
	compressor.threshold.value = -14
	compressor.ratio.value = 4
	master.connect(compressor).connect(context.destination)
	playing = { master, step, at: context.currentTime + (step - now) * STEP_SECONDS - latency() }
}

/** Lines up the notes due in the next moment. */
function tick() {
	if (!playing) {
		if (context.state === 'running') start()
		return
	}
	// Fallen behind, the page hidden a while: on from now, not every note missed at once
	if (playing.at < context.currentTime - 0.05) {
		const missed = Math.ceil((context.currentTime - playing.at) / STEP_SECONDS)
		playing.step += missed
		playing.at += missed * STEP_SECONDS
	}
	while (playing.at < context.currentTime + LOOKAHEAD) {
		if (!OLD_MUSIC) line(playing.step, playing.at)
		playing.step++
		playing.at += STEP_SECONDS
	}
}

/** Step `step`'s notes, at `time`: each part's riff's, if it's been collected. */
function line(step: number, time: number) {
	if (!playing) return
	const slot = Math.floor(step / RIFF_STEPS)
	const at = step - slot * RIFF_STEPS
	for (const { hit } of drumHitsAt(step)) playVoice(context, playing.master, hit.voice, 'C4', time, 0.1, hit.gain)
	for (const part of RIFF_PARTS) {
		const riff = riffAt(part, slot)
		if (!collected.has(riff.id)) continue
		for (const track of parsed.get(riff.id) ?? []) {
			const event = track.events[at]
			if (!event) continue
			const duration = isDrum(track.voice) ? 0.1 : STEP_SECONDS * (event.length - 1 + track.gate)
			playVoice(context, playing.master, track.voice, event.note, time, duration, track.gain)
		}
	}
}

const timer = setInterval(tick, TICK_MS)
if (import.meta.hot) {
	import.meta.hot.dispose(() => {
		clearInterval(timer)
		playing?.master.disconnect()
	})
}

/** How far the music's faded down: 0 not at all, 1 silent. */
let hushed = 0

/** Fades the music down, smoothly: 0 back up full, 1 to silence. For the mime, who works in silence. */
export function hush(amount: number) {
	const to = Math.round(Math.max(0, Math.min(1, amount)) * 50) / 50
	if (to === hushed) return
	hushed = to
	if (playing) playing.master.gain.setTargetAtTime(VOLUME * (1 - to), context.currentTime, 0.12)
}

/** A note now, over the music: a chime for something collected. */
export function playNote(voice: Voice, note: string, gain = 0.1, seconds = 0.3, delay = 0) {
	if (!playing || context.state !== 'running') return
	playVoice(context, playing.master, voice, note, context.currentTime + 0.005 + delay, seconds, gain)
}

// --- Reading it, to draw ----------------------------------------------------

/** A riff's tracks, read. */
export const tracksOf = (id: string) => parsed.get(id) ?? []

/**
 * How many steps ago the last note of riff `id` started, if it's the one
 * its part's on now (heard or a ghost); Infinity if it isn't.
 */
export function sinceNote(id: string, at = position()) {
	const riff = RIFF.get(id)
	if (!riff) return Number.POSITIVE_INFINITY
	const slot = Math.floor(at / RIFF_STEPS)
	if (riffAt(riff.part, slot).id !== id) return Number.POSITIVE_INFINITY
	const within = at - slot * RIFF_STEPS
	const list = onsets.get(id) ?? []
	for (let i = list.length - 1; i >= 0; i--) if (list[i] <= within) return within - list[i]
	return Number.POSITIVE_INFINITY
}

/** The parts being heard now: their riff this slot has been collected, or any drums. */
export function soundingParts(at = position()) {
	const slot = Math.floor(at / RIFF_STEPS)
	const parts = new Set<Part>(RIFF_PARTS.filter((part) => heardAt(riffAt(part, slot).id, Math.floor(at))))
	if (drumHits.some((h) => h && h.from <= at)) parts.add('drums')
	return parts
}

/** Something the band plays: a note or a drum hit, on a step. */
export interface Hit {
	part: Part
	voice: Voice
	/** A big one: a kick or a snare on the beat, a clap. Every note of a riff is. */
	accent: boolean
}

/** Everything heard at `step`. */
export function hitsAt(step: number): Hit[] {
	const hits: Hit[] = drumHitsAt(step).map(({ hit }) => ({ part: 'drums', voice: hit.voice, accent: hit.accent }))
	const slot = Math.floor(step / RIFF_STEPS)
	const at = step - slot * RIFF_STEPS
	for (const part of RIFF_PARTS) {
		const riff = riffAt(part, slot)
		if (!heardAt(riff.id, step)) continue
		for (const track of parsed.get(riff.id) ?? []) {
			if (track.events[at]) hits.push({ part, voice: track.voice, accent: true })
		}
	}
	return hits
}

/** How close to a beat, either side, something has to be to be on it, in seconds. */
const ON_BEAT = 0.14

/**
 * Whether now, as it's heard, is on the beat: within ON_BEAT of one. Only
 * while there's music playing to be on the beat of.
 */
export function onBeat() {
	const at = position()
	if (!soundingParts(at).size) return false
	const beats = at / STEPS_PER_BEAT
	return Math.abs(beats - Math.round(beats)) * STEPS_PER_BEAT * STEP_SECONDS <= ON_BEAT
}

// --- The beat, for things in the world to move to ---------------------------

/**
 * Where the music is, for something that moves to it: `beats` since the
 * start, how many moves it's made (`count`) and how far through this one
 * it is (`phase`, 0 to 1, 0 on the beat), if it makes a move every `every`
 * beats, `offset` beats late. And which parts are playing, to react to.
 *
 * Given `on`, the hits it moves to (only the drums' kicks and snares, say),
 * also how long since the last of them was heard and till the next is
 * due, in beats: Infinity if there's none in a bar.
 */
export interface Groove {
	beats: number
	count: number
	phase: number
	sounding: ReadonlySet<Part>
	since: number
	until: number
}

/** How far back and ahead `groove` looks for hits, in steps. */
const HIT_REACH = STEPS_PER_BAR

export function groove(every = 1, offset = 0, on?: (hit: Hit) => boolean): Groove {
	const at = position()
	const beats = at / STEPS_PER_BEAT
	const moves = (beats - offset) / every
	const count = Math.floor(moves)
	let since = Number.POSITIVE_INFINITY
	let until = Number.POSITIVE_INFINITY
	if (on) {
		const now = Math.floor(at)
		for (let step = now; step > now - HIT_REACH; step--) {
			if (hitsAt(step).some(on)) {
				since = (at - step) / STEPS_PER_BEAT
				break
			}
		}
		for (let step = now + 1; step <= now + HIT_REACH; step++) {
			if (hitsAt(step).some(on)) {
				until = (step - at) / STEPS_PER_BEAT
				break
			}
		}
	}
	return { beats, count, phase: moves - count, sounding: soundingParts(at), since, until }
}
