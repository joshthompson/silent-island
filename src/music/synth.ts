/**
 * The music's instruments, and its patterns: a tiny Web Audio synth, copied
 * from the run game (scoopbusrunclub `apps/run-game/src/music/synth.ts`), so
 * the music is made on the spot rather than shipped as files. Silent Island adds
 * `strings`.
 *
 * A track is a voice and a pattern, one token per step:
 *
 *   `C4`  play the note    `-`  rest    `_`  hold the note before
 *   `x`   hit (for drums)
 */

export type Voice =
	| 'square'
	| 'triangle'
	| 'sawtooth'
	| 'sine'
	/** A sine with vibrato and a soft start: a whistle, or pan pipes. */
	| 'whistle'
	/** Bright, and dying away fast: a banjo, a lute. */
	| 'pluck'
	/** Two detuned saws through a filter that snaps shut. */
	| 'bass'
	/** A soft, round sine bass. */
	| 'sub'
	/** Struck, and ringing on: a bell, or a drip. */
	| 'bell'
	/** Five saws, detuned against each other, wide and bright: a dance track's lead and chords. */
	| 'supersaw'
	/** An electric guitar through a distortion pedal: a power chord, its fifth over it. */
	| 'guitar'
	/** Voices singing "aah": detuned saws through a vowel's formants, swelling in, with vibrato. */
	| 'choir'
	/** A saxophone: a breathy, reedy saw and square, scooped up into each note, vibrato coming in as it's held. */
	| 'sax'
	| 'kick'
	/** FOREST: a heartbeat: a soft, low lub, and a dub after it. */
	| 'heart'
	/** FOREST: the ground rumbling: a deep roar, swelling and dying away over `duration`. */
	| 'rumble'
	/** FOREST: something huge going by: a rush of air, rising and falling over `duration`. */
	| 'whoosh'
	/** A big floor tom: a deep skin dropping onto its note, a stick's crack and a thump, ringing on for `duration`. */
	| 'tom'
	| 'snare'
	| 'hat'
	/** A crash cymbal: a hiss, high up, ringing on and dying away. */
	| 'crash'
	/** A ride cymbal: a ping and a shimmer, quieter and shorter than a crash. */
	| 'ride'
	/** A hand clap: a few hands, a hair apart, and the room after them. */
	| 'clap'
	/** An open hi-hat: a hiss, high, left to ring a moment. */
	| 'openHat'
	/** A record's crackle: a click or two, now and then, in a faint hiss. */
	| 'vinyl'
	/** A horn section: bright brass, swelling open as it's blown, punchy. */
	| 'brass'
	/** A string section: detuned saws, bowed in softly, warm, with a slow vibrato. */
	| 'strings'
	/** A xylophone's wooden bar, struck: a bright knock, ringing a moment through its tube. */
	| 'xylophone'

export interface Track {
	voice: Voice
	pattern: string
	/** How loud, about 0.05 for a tune to 0.3 for a kick. */
	gain?: number
	/** How much of a step a note sounds for, before any `_` holds it on. */
	gate?: number
}

/** A pattern read, ready to play: per step, a note to start and how many steps it's held, or nothing. */
export interface Parsed {
	voice: Voice
	gain: number
	gate: number
	events: ({ note: string; length: number } | null)[]
}

const NOTE_INDEX: Record<string, number> = {
	C: 0,
	D: 2,
	E: 4,
	F: 5,
	G: 7,
	A: 9,
	B: 11,
}

export function noteToFrequency(note: string) {
	const match = /^([A-G])([#b]?)(-?\d)$/.exec(note)
	if (!match) throw new Error(`Bad note ${note}`)
	const semitone =
		NOTE_INDEX[match[1]] + (match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0)
	const midi = (Number(match[3]) + 1) * 12 + semitone
	return 440 * 2 ** ((midi - 69) / 12)
}

/** A track's pattern, `steps` long: shorter patterns go round again to fill it. */
export function parse(track: Track, steps: number): Parsed {
	const tokens = track.pattern.trim().split(/\s+/)
	const events: Parsed['events'] = []
	for (let i = 0; i < steps; i++) {
		const token = tokens[i % tokens.length]
		if (token === '-' || token === '_') {
			events.push(null)
			continue
		}
		let length = 1
		for (let j = i + 1; j < steps && tokens[j % tokens.length] === '_'; j++)
			length++
		events.push({ note: token, length })
	}
	return {
		voice: track.voice,
		gain: track.gain ?? 0.2,
		gate: track.gate ?? 0.85,
		events,
	}
}

export const isDrum = (voice: Voice) =>
	voice === 'kick' ||
	voice === 'heart' ||
	voice === 'snare' ||
	voice === 'hat' ||
	voice === 'crash' ||
	voice === 'ride' ||
	voice === 'clap' ||
	voice === 'openHat' ||
	voice === 'vinyl'

/** A distortion pedal's curve: soft clipping, driven hard. */
let driveCurve: Float32Array<ArrayBuffer> | undefined
function drive() {
	if (!driveCurve) {
		const n = 1024
		driveCurve = new Float32Array(n)
		for (let i = 0; i < n; i++) {
			const x = (i / (n - 1)) * 2 - 1
			driveCurve[i] = Math.tanh(x * 6)
		}
	}
	return driveCurve
}

let noiseBuffer: AudioBuffer | undefined
function noise(ctx: AudioContext) {
	if (!noiseBuffer) {
		noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
		const data = noiseBuffer.getChannelData(0)
		for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
	}
	return noiseBuffer
}

/** One note (or hit) on `voice`, at `time`, into `out`. */
export function playVoice(
	ctx: AudioContext,
	out: AudioNode,
	voice: Voice,
	note: string,
	time: number,
	duration: number,
	gain: number,
) {
	const env = ctx.createGain()
	// Silent till the note's own envelope starts: a sound started between
	// two samples is heard from the one before, and at full level, a click.
	env.gain.value = 0
	env.connect(out)

	switch (voice) {
		case 'kick': {
			const osc = ctx.createOscillator()
			osc.frequency.setValueAtTime(150, time)
			osc.frequency.exponentialRampToValueAtTime(45, time + 0.12)
			env.gain.setValueAtTime(gain, time)
			env.gain.exponentialRampToValueAtTime(0.001, time + 0.22)
			osc.connect(env)
			osc.start(time)
			osc.stop(time + 0.25)
			return
		}
		case 'heart': {
			// Lub, and dub a moment after, softer and a touch higher
			for (const [at, hz, level] of [
				[0, 58, 1],
				[0.2, 66, 0.7],
			]) {
				const osc = ctx.createOscillator()
				osc.frequency.setValueAtTime(hz * 1.6, time + at)
				osc.frequency.exponentialRampToValueAtTime(hz, time + at + 0.06)
				const g = ctx.createGain()
				g.gain.setValueAtTime(0, time + at)
				g.gain.linearRampToValueAtTime(level, time + at + 0.012)
				g.gain.exponentialRampToValueAtTime(0.001, time + at + 0.2)
				osc.connect(g).connect(env)
				osc.start(time + at)
				osc.stop(time + at + 0.22)
			}
			env.gain.setValueAtTime(gain, time)
			return
		}
		case 'rumble':
		case 'whoosh': {
			const src = ctx.createBufferSource()
			src.buffer = noise(ctx)
			src.loop = true
			const filter = ctx.createBiquadFilter()
			const rumble = voice === 'rumble'
			filter.type = rumble ? 'lowpass' : 'bandpass'
			filter.Q.value = rumble ? 6 : 1.2
			filter.frequency.setValueAtTime(rumble ? 70 : 300, time)
			if (!rumble) filter.frequency.exponentialRampToValueAtTime(1400, time + duration * 0.5)
			filter.frequency.exponentialRampToValueAtTime(rumble ? 45 : 200, time + duration)
			env.gain.setValueAtTime(0.0001, time)
			env.gain.exponentialRampToValueAtTime(gain, time + duration * (rumble ? 0.25 : 0.5))
			env.gain.exponentialRampToValueAtTime(0.0001, time + duration)
			src.connect(filter).connect(env)
			src.start(time)
			src.stop(time + duration + 0.05)
			if (rumble) {
				// And the deep shudder under it
				const sub = ctx.createOscillator()
				sub.frequency.setValueAtTime(38, time)
				const wobble = ctx.createOscillator()
				wobble.frequency.value = 7
				const depth = ctx.createGain()
				depth.gain.value = 6
				wobble.connect(depth).connect(sub.frequency)
				const g = ctx.createGain()
				g.gain.value = 0.8
				sub.connect(g).connect(env)
				sub.start(time)
				wobble.start(time)
				sub.stop(time + duration + 0.05)
				wobble.stop(time + duration + 0.05)
			}
			return
		}
		case 'tom': {
			const frequency = noteToFrequency(note)
			env.gain.setValueAtTime(gain, time)
			/** A part of it, at its own level, dying away over `fade`. */
			const part = (level: number, fade: number) => {
				const g = ctx.createGain()
				g.gain.setValueAtTime(level, time)
				g.gain.exponentialRampToValueAtTime(0.001, time + fade)
				g.connect(env)
				return g
			}
			// The skin: struck high, dropping onto its note; and its overtone, out of tune
			for (const [ratio, level, fade] of [
				[1, 1, duration],
				[1.59, 0.35, duration * 0.45],
			]) {
				const osc = ctx.createOscillator()
				osc.frequency.setValueAtTime(frequency * ratio * 1.7, time)
				osc.frequency.exponentialRampToValueAtTime(frequency * ratio, time + 0.07)
				osc.connect(part(level, fade))
				osc.start(time)
				osc.stop(time + duration + 0.02)
			}
			// The stick's crack, and a papery thump of the skin
			for (const [type, hz, level, fade] of [
				['bandpass', 3200, 0.35, 0.03],
				['lowpass', 500, 0.6, 0.14],
			] as const) {
				const src = ctx.createBufferSource()
				src.buffer = noise(ctx)
				const filter = ctx.createBiquadFilter()
				filter.type = type
				filter.frequency.value = hz
				src.connect(filter).connect(part(level, fade))
				src.start(time)
				src.stop(time + fade + 0.02)
			}
			return
		}
		case 'snare': {
			const src = ctx.createBufferSource()
			src.buffer = noise(ctx)
			const filter = ctx.createBiquadFilter()
			filter.type = 'bandpass'
			filter.frequency.value = 1800
			filter.Q.value = 0.7
			env.gain.setValueAtTime(gain, time)
			env.gain.exponentialRampToValueAtTime(0.001, time + 0.14)
			src.connect(filter).connect(env)
			src.start(time)
			src.stop(time + 0.16)
			return
		}
		case 'hat': {
			const src = ctx.createBufferSource()
			src.buffer = noise(ctx)
			const filter = ctx.createBiquadFilter()
			filter.type = 'highpass'
			filter.frequency.value = 7000
			env.gain.setValueAtTime(gain, time)
			env.gain.exponentialRampToValueAtTime(0.001, time + 0.04)
			src.connect(filter).connect(env)
			src.start(time)
			src.stop(time + 0.05)
			return
		}
		case 'crash': {
			const src = ctx.createBufferSource()
			src.buffer = noise(ctx)
			src.loop = true
			const filter = ctx.createBiquadFilter()
			filter.type = 'highpass'
			filter.frequency.value = 4500
			env.gain.setValueAtTime(gain, time)
			env.gain.exponentialRampToValueAtTime(0.001, time + 1.4)
			src.connect(filter).connect(env)
			src.start(time)
			src.stop(time + 1.45)
			return
		}
		case 'ride': {
			// A hiss, high, and a bell-like ping in it, dying away.
			const src = ctx.createBufferSource()
			src.buffer = noise(ctx)
			src.loop = true
			const filter = ctx.createBiquadFilter()
			filter.type = 'highpass'
			filter.frequency.value = 6000
			env.gain.setValueAtTime(gain, time)
			env.gain.exponentialRampToValueAtTime(0.001, time + 0.45)
			src.connect(filter).connect(env)
			src.start(time)
			src.stop(time + 0.5)
			const ping = ctx.createOscillator()
			ping.type = 'sine'
			ping.frequency.value = 5200
			const pingGain = ctx.createGain()
			pingGain.gain.value = 0
			pingGain.gain.setValueAtTime(gain * 0.5, time)
			pingGain.gain.exponentialRampToValueAtTime(0.001, time + 0.3)
			ping.connect(pingGain).connect(env)
			ping.start(time)
			ping.stop(time + 0.32)
			return
		}
		case 'clap': {
			// Three hands a hair apart, then the room.
			const filter = ctx.createBiquadFilter()
			filter.type = 'bandpass'
			filter.frequency.value = 1300
			filter.Q.value = 1.1
			filter.connect(env)
			env.gain.setValueAtTime(1, time)
			for (const [at, level, decay] of [
				[0, 1, 0.012],
				[0.011, 0.9, 0.012],
				[0.022, 1, 0.14],
			]) {
				const src = ctx.createBufferSource()
				src.buffer = noise(ctx)
				const hand = ctx.createGain()
				hand.gain.value = 0
				// Loud: a narrow band of noise is quiet for its level.
				hand.gain.setValueAtTime(gain * level * 3, time + at)
				hand.gain.exponentialRampToValueAtTime(0.001, time + at + decay)
				src.connect(hand).connect(filter)
				src.start(time + at)
				src.stop(time + at + decay + 0.02)
			}
			return
		}
		case 'openHat': {
			const src = ctx.createBufferSource()
			src.buffer = noise(ctx)
			src.loop = true
			const filter = ctx.createBiquadFilter()
			filter.type = 'highpass'
			filter.frequency.value = 6500
			env.gain.setValueAtTime(gain, time)
			env.gain.exponentialRampToValueAtTime(0.001, time + 0.28)
			src.connect(filter).connect(env)
			src.start(time)
			src.stop(time + 0.3)
			return
		}
		case 'vinyl': {
			// A faint hiss, and a click or two at random in it.
			const src = ctx.createBufferSource()
			src.buffer = noise(ctx)
			const filter = ctx.createBiquadFilter()
			filter.type = 'bandpass'
			filter.frequency.value = 2600
			filter.Q.value = 0.5
			env.gain.setValueAtTime(gain * 0.25, time)
			env.gain.linearRampToValueAtTime(gain * 0.25, time + 0.1)
			env.gain.linearRampToValueAtTime(0.0001, time + 0.12)
			for (let i = 0; i < 2; i++) {
				if (Math.random() < 0.55) continue
				const at = time + Math.random() * 0.1
				env.gain.setValueAtTime(gain * (0.6 + Math.random()), at)
				env.gain.setValueAtTime(gain * 0.25, at + 0.002)
			}
			src.connect(filter).connect(env)
			src.start(time)
			src.stop(time + 0.13)
			return
		}
		case 'brass': {
			// Two saws, a little apart, through a filter that opens as the
			// note's blown and settles back: the swell of a horn. Scooped up
			// into the note, and a little vibrato as it's held.
			const frequency = noteToFrequency(note)
			const filter = ctx.createBiquadFilter()
			filter.type = 'lowpass'
			filter.Q.value = 1.2
			filter.frequency.setValueAtTime(frequency * 1.2, time)
			filter.frequency.exponentialRampToValueAtTime(
				Math.min(7000, frequency * 7),
				time + 0.05,
			)
			filter.frequency.exponentialRampToValueAtTime(
				Math.min(5000, frequency * 4),
				time + 0.25,
			)
			const lfo = ctx.createOscillator()
			lfo.frequency.value = 5.5
			const depth = ctx.createGain()
			depth.gain.setValueAtTime(0, time)
			depth.gain.linearRampToValueAtTime(
				frequency * 0.006,
				time + Math.min(0.3, duration),
			)
			lfo.connect(depth)
			const each = gain / 1.6
			env.gain.setValueAtTime(0.0001, time)
			env.gain.exponentialRampToValueAtTime(each, time + 0.02)
			env.gain.setValueAtTime(
				each * 0.85,
				time + Math.max(0.03, duration - 0.03),
			)
			env.gain.exponentialRampToValueAtTime(0.001, time + duration + 0.06)
			for (const detune of [-8, 8]) {
				const osc = ctx.createOscillator()
				osc.type = 'sawtooth'
				osc.detune.value = detune
				osc.frequency.setValueAtTime(frequency * 0.985, time)
				osc.frequency.exponentialRampToValueAtTime(frequency, time + 0.03)
				depth.connect(osc.frequency)
				osc.connect(filter)
				osc.start(time)
				osc.stop(time + duration + 0.08)
			}
			filter.connect(env)
			lfo.start(time)
			lfo.stop(time + duration + 0.08)
			return
		}
		case 'sax': {
			// A saw and a quieter square, scooped up a little into the note,
			// through a reedy band of the mouth and a soft top end; breathy
			// to start, vibrato coming in as it's held.
			const frequency = noteToFrequency(note)
			const mouth = ctx.createBiquadFilter()
			mouth.type = 'peaking'
			mouth.frequency.value = 1300
			mouth.Q.value = 1.4
			mouth.gain.value = 7
			const top = ctx.createBiquadFilter()
			top.type = 'lowpass'
			top.frequency.setValueAtTime(frequency * 3, time)
			top.frequency.linearRampToValueAtTime(
				Math.min(5200, frequency * 6),
				time + 0.08,
			)
			top.Q.value = 0.8
			const lfo = ctx.createOscillator()
			lfo.frequency.value = 5.2
			const depth = ctx.createGain()
			depth.gain.setValueAtTime(0, time)
			depth.gain.linearRampToValueAtTime(
				frequency * 0.01,
				time + Math.min(0.35, duration),
			)
			lfo.connect(depth)
			env.gain.setValueAtTime(0.0001, time)
			env.gain.exponentialRampToValueAtTime(gain, time + 0.04)
			env.gain.setValueAtTime(
				gain * 0.85,
				time + Math.max(0.05, duration - 0.04),
			)
			env.gain.exponentialRampToValueAtTime(0.001, time + duration + 0.05)
			for (const [type, level] of [
				['sawtooth', 1],
				['square', 0.35],
			] as const) {
				const osc = ctx.createOscillator()
				osc.type = type
				osc.frequency.setValueAtTime(frequency * 0.976, time)
				osc.frequency.exponentialRampToValueAtTime(frequency, time + 0.05)
				depth.connect(osc.frequency)
				const g = ctx.createGain()
				g.gain.value = level
				osc.connect(g).connect(mouth)
				osc.start(time)
				osc.stop(time + duration + 0.07)
			}
			// Breath: a whisper of noise as it starts.
			const breath = ctx.createBufferSource()
			breath.buffer = noise(ctx)
			const air = ctx.createBiquadFilter()
			air.type = 'bandpass'
			air.frequency.value = 2400
			const airGain = ctx.createGain()
			airGain.gain.value = 0
			airGain.gain.setValueAtTime(gain * 0.25, time)
			airGain.gain.exponentialRampToValueAtTime(0.001, time + 0.09)
			breath.connect(air).connect(airGain).connect(env)
			breath.start(time)
			breath.stop(time + 0.1)
			mouth.connect(top).connect(env)
			lfo.start(time)
			lfo.stop(time + duration + 0.07)
			return
		}
		case 'strings': {
			// Four saws, a little apart, through a warm filter, bowed in and
			// let go of softly, wavering together as the note's held.
			const frequency = noteToFrequency(note)
			const filter = ctx.createBiquadFilter()
			filter.type = 'lowpass'
			filter.Q.value = 0.7
			filter.frequency.setValueAtTime(Math.min(3000, frequency * 3), time)
			filter.frequency.linearRampToValueAtTime(Math.min(4200, frequency * 5), time + Math.min(0.4, duration))
			const lfo = ctx.createOscillator()
			lfo.frequency.value = 4.6
			const depth = ctx.createGain()
			depth.gain.setValueAtTime(0, time)
			depth.gain.linearRampToValueAtTime(frequency * 0.005, time + Math.min(0.5, duration))
			lfo.connect(depth)
			const each = gain / 2.4
			const bow = Math.min(0.16, duration * 0.45)
			env.gain.setValueAtTime(0.0001, time)
			env.gain.exponentialRampToValueAtTime(each, time + bow)
			env.gain.setValueAtTime(each, time + Math.max(bow, duration - 0.04))
			env.gain.exponentialRampToValueAtTime(0.001, time + duration + 0.25)
			for (const detune of [-12, -4, 5, 13]) {
				const osc = ctx.createOscillator()
				osc.type = 'sawtooth'
				osc.frequency.value = frequency
				osc.detune.value = detune
				depth.connect(osc.frequency)
				osc.connect(filter)
				osc.start(time)
				osc.stop(time + duration + 0.3)
			}
			filter.connect(env)
			lfo.start(time)
			lfo.stop(time + duration + 0.3)
			return
		}
		case 'xylophone': {
			// The bar's note, and its overtones: tuned three times up, and
			// a higher, out-of-tune one; the overtones die first, so it
			// knocks bright and rings round. A click of the mallet on top.
			const frequency = noteToFrequency(note)
			const ring = Math.max(0.5, duration)
			env.gain.setValueAtTime(gain, time)
			for (const [ratio, level, decay] of [
				[1, 1, ring],
				[3, 0.35, ring * 0.3],
				[6.27, 0.12, ring * 0.12],
			]) {
				const osc = ctx.createOscillator()
				osc.type = 'sine'
				osc.frequency.value = frequency * ratio
				const partial = ctx.createGain()
				partial.gain.value = 0
				partial.gain.setValueAtTime(level, time)
				partial.gain.exponentialRampToValueAtTime(0.001, time + decay)
				osc.connect(partial).connect(env)
				osc.start(time)
				osc.stop(time + decay + 0.05)
			}
			const click = ctx.createBufferSource()
			click.buffer = noise(ctx)
			const tone = ctx.createBiquadFilter()
			tone.type = 'bandpass'
			tone.frequency.value = Math.min(8000, frequency * 4)
			const knock = ctx.createGain()
			knock.gain.value = 0
			knock.gain.setValueAtTime(0.5, time)
			knock.gain.exponentialRampToValueAtTime(0.001, time + 0.015)
			click.connect(tone).connect(knock).connect(env)
			click.start(time)
			click.stop(time + 0.02)
			return
		}
		case 'pluck': {
			const osc = ctx.createOscillator()
			osc.type = 'sawtooth'
			osc.frequency.value = noteToFrequency(note)
			const filter = ctx.createBiquadFilter()
			filter.type = 'lowpass'
			filter.frequency.setValueAtTime(3600, time)
			filter.frequency.exponentialRampToValueAtTime(500, time + 0.15)
			const ring = Math.max(0.15, duration)
			env.gain.setValueAtTime(gain, time)
			env.gain.exponentialRampToValueAtTime(0.001, time + ring)
			osc.connect(filter).connect(env)
			osc.start(time)
			osc.stop(time + ring + 0.05)
			return
		}
		case 'whistle': {
			const osc = ctx.createOscillator()
			osc.type = 'sine'
			osc.frequency.value = noteToFrequency(note)
			const lfo = ctx.createOscillator()
			lfo.frequency.value = 6
			const depth = ctx.createGain()
			depth.gain.value = osc.frequency.value * 0.012
			lfo.connect(depth).connect(osc.frequency)
			env.gain.setValueAtTime(0.0001, time)
			env.gain.exponentialRampToValueAtTime(gain, time + 0.03)
			env.gain.setValueAtTime(gain, time + Math.max(0.035, duration - 0.03))
			env.gain.exponentialRampToValueAtTime(0.001, time + duration)
			osc.connect(env)
			osc.start(time)
			lfo.start(time)
			osc.stop(time + duration + 0.02)
			lfo.stop(time + duration + 0.02)
			return
		}
		case 'bass': {
			const frequency = noteToFrequency(note)
			const filter = ctx.createBiquadFilter()
			filter.type = 'lowpass'
			filter.Q.value = 5
			filter.frequency.setValueAtTime(frequency * 7, time)
			filter.frequency.exponentialRampToValueAtTime(
				frequency * 1.5,
				time + 0.12,
			)
			env.gain.setValueAtTime(gain, time)
			env.gain.setValueAtTime(gain, time + Math.max(0.02, duration - 0.02))
			env.gain.exponentialRampToValueAtTime(0.001, time + duration)
			for (const detune of [-7, 7]) {
				const osc = ctx.createOscillator()
				osc.type = 'sawtooth'
				osc.frequency.value = frequency
				osc.detune.value = detune
				osc.connect(filter)
				osc.start(time)
				osc.stop(time + duration + 0.02)
			}
			filter.connect(env)
			return
		}
		case 'sub': {
			const osc = ctx.createOscillator()
			osc.type = 'sine'
			osc.frequency.value = noteToFrequency(note)
			env.gain.setValueAtTime(0.0001, time)
			env.gain.exponentialRampToValueAtTime(gain, time + 0.02)
			env.gain.setValueAtTime(gain, time + Math.max(0.03, duration - 0.05))
			env.gain.exponentialRampToValueAtTime(0.001, time + duration)
			osc.connect(env)
			osc.start(time)
			osc.stop(time + duration + 0.02)
			return
		}
		case 'bell': {
			// A sine and two quieter, out-of-tune overtones, dying away.
			const frequency = noteToFrequency(note)
			const ring = Math.max(0.9, duration)
			env.gain.setValueAtTime(gain, time)
			env.gain.exponentialRampToValueAtTime(0.001, time + ring)
			for (const [ratio, level] of [
				[1, 1],
				[2.76, 0.3],
				[5.4, 0.1],
			]) {
				const osc = ctx.createOscillator()
				osc.type = 'sine'
				osc.frequency.value = frequency * ratio
				const partial = ctx.createGain()
				partial.gain.value = level
				osc.connect(partial).connect(env)
				osc.start(time)
				osc.stop(time + ring + 0.05)
			}
			return
		}
		case 'supersaw': {
			const frequency = noteToFrequency(note)
			const filter = ctx.createBiquadFilter()
			filter.type = 'lowpass'
			filter.frequency.value = Math.min(9000, frequency * 6 + 1400)
			filter.Q.value = 0.6
			// Each saw a fifth as loud: together, about as loud as one square.
			const each = gain / 2.2
			env.gain.setValueAtTime(0.0001, time)
			env.gain.exponentialRampToValueAtTime(each, time + 0.012)
			env.gain.setValueAtTime(each, time + Math.max(0.02, duration - 0.03))
			env.gain.exponentialRampToValueAtTime(0.001, time + duration + 0.06)
			for (const detune of [-21, -11, 0, 11, 21]) {
				const osc = ctx.createOscillator()
				osc.type = 'sawtooth'
				osc.frequency.value = frequency
				osc.detune.value = detune
				osc.connect(filter)
				osc.start(time)
				osc.stop(time + duration + 0.08)
			}
			filter.connect(env)
			return
		}
		case 'guitar': {
			// The note and its fifth, two strings, slightly out with each
			// other, through the pedal and a speaker cabinet's dull top end.
			const frequency = noteToFrequency(note)
			const pedal = ctx.createWaveShaper()
			pedal.curve = drive()
			const pre = ctx.createGain()
			pre.gain.value = 0.7
			const cabinet = ctx.createBiquadFilter()
			cabinet.type = 'lowpass'
			cabinet.frequency.value = 3200
			cabinet.Q.value = 0.9
			const body = ctx.createBiquadFilter()
			body.type = 'highpass'
			body.frequency.value = 90
			env.gain.setValueAtTime(0.0001, time)
			env.gain.exponentialRampToValueAtTime(gain, time + 0.006)
			env.gain.setValueAtTime(
				gain * 0.8,
				time + Math.max(0.02, duration - 0.03),
			)
			env.gain.exponentialRampToValueAtTime(0.001, time + duration + 0.05)
			for (const [ratio, detune] of [
				[1, -4],
				[1.5, 4],
				[2, 0],
			]) {
				const osc = ctx.createOscillator()
				osc.type = 'sawtooth'
				osc.frequency.value = frequency * ratio
				osc.detune.value = detune
				osc.connect(pre)
				osc.start(time)
				osc.stop(time + duration + 0.07)
			}
			pre.connect(pedal).connect(cabinet).connect(body).connect(env)
			return
		}
		case 'choir': {
			// Three voices on the note, a touch apart, wavering together,
			// through the formants of an "aah", swelling in and dying away.
			const frequency = noteToFrequency(note)
			const lfo = ctx.createOscillator()
			lfo.frequency.value = 5
			const depth = ctx.createGain()
			depth.gain.value = frequency * 0.007
			lfo.connect(depth)
			const voices = ctx.createGain()
			voices.gain.value = 1
			for (const detune of [-9, 0, 9]) {
				const osc = ctx.createOscillator()
				osc.type = 'sawtooth'
				osc.frequency.value = frequency
				osc.detune.value = detune
				depth.connect(osc.frequency)
				osc.connect(voices)
				osc.start(time)
				osc.stop(time + duration + 0.45)
			}
			lfo.start(time)
			lfo.stop(time + duration + 0.45)
			const out = ctx.createGain()
			out.gain.value = 1.6
			for (const [at, q, level] of [
				[750, 5, 1],
				[1150, 7, 0.6],
				[2600, 9, 0.25],
			]) {
				const formant = ctx.createBiquadFilter()
				formant.type = 'bandpass'
				formant.frequency.value = at
				formant.Q.value = q
				const amount = ctx.createGain()
				amount.gain.value = level
				voices.connect(formant).connect(amount).connect(out)
			}
			// And a little of them unfiltered, low down, for body.
			const warmth = ctx.createBiquadFilter()
			warmth.type = 'lowpass'
			warmth.frequency.value = 600
			const warm = ctx.createGain()
			warm.gain.value = 0.15
			voices.connect(warmth).connect(warm).connect(out)
			const swell = Math.min(0.18, duration * 0.4)
			env.gain.setValueAtTime(0.0001, time)
			env.gain.exponentialRampToValueAtTime(gain, time + swell)
			env.gain.setValueAtTime(gain, time + Math.max(swell, duration - 0.05))
			env.gain.exponentialRampToValueAtTime(0.001, time + duration + 0.4)
			out.connect(env)
			return
		}
		default: {
			const osc = ctx.createOscillator()
			osc.type = voice
			osc.frequency.value = noteToFrequency(note)
			env.gain.setValueAtTime(0.0001, time)
			env.gain.exponentialRampToValueAtTime(gain, time + 0.008)
			env.gain.setValueAtTime(gain, time + Math.max(0.01, duration - 0.02))
			env.gain.exponentialRampToValueAtTime(0.001, time + duration)
			osc.connect(env)
			osc.start(time)
			osc.stop(time + duration + 0.02)
		}
	}
}
