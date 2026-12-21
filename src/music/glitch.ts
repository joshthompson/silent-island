// The mime's static: where the music should be, near him, there's a hiss,
// and crackles, stutters and chirps of broken sound. It doesn't go through
// the music, so his hush doesn't quiet it.
import { context } from '../audio'

/** The hiss, all the way up, and the bursts' loudest. */
const HISS = 0.035
const BURST = 0.14
/** The chance of a burst, a frame, all the way up: a crackle, a stutter or a chirp. */
const BURSTS = 0.16

let chain: { out: GainNode; hiss: GainNode; noise: AudioBuffer } | null = null
/** How loud it is now: 0 not at all, 1 right by him. */
let level = 0

/** Two seconds of white noise, looped for the hiss, cut up for the bursts. */
function makeNoise() {
	const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
	const data = noise.getChannelData(0)
	for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
	return noise
}

function setUp() {
	const noise = makeNoise()
	const out = context.createGain()
	out.connect(context.destination)
	// The hiss: noise thinned to a high, airy band
	const source = context.createBufferSource()
	source.buffer = noise
	source.loop = true
	const band = context.createBiquadFilter()
	band.type = 'bandpass'
	band.frequency.value = 3200
	band.Q.value = 0.6
	const hiss = context.createGain()
	hiss.gain.value = 0
	source.connect(band).connect(hiss).connect(out)
	source.start()
	return { out, hiss, noise }
}

const pick = (lo: number, hi: number) => lo + Math.random() * (hi - lo)

/** A crackle: a few ms of noise, high or low, cut off sharp. */
function crackle(at: number, loud: number) {
	if (!chain) return
	const source = context.createBufferSource()
	source.buffer = chain.noise
	const filter = context.createBiquadFilter()
	filter.type = Math.random() < 0.5 ? 'highpass' : 'bandpass'
	filter.frequency.value = filter.type === 'highpass' ? pick(3000, 9000) : pick(300, 2000)
	filter.Q.value = pick(0.5, 6)
	const gain = context.createGain()
	const length = pick(0.008, 0.06)
	gain.gain.setValueAtTime(loud, at)
	gain.gain.setValueAtTime(0, at + length)
	source.connect(filter).connect(gain).connect(chain.out)
	source.start(at, pick(0, 1.9), length + 0.01)
}

/** A stutter: the same scrap of noise, gated on and off, two to five times. */
function stutter(at: number, loud: number) {
	if (!chain) return
	const source = context.createBufferSource()
	source.buffer = chain.noise
	const filter = context.createBiquadFilter()
	filter.type = 'bandpass'
	filter.frequency.value = pick(500, 5000)
	filter.Q.value = pick(1, 10)
	const gain = context.createGain()
	gain.gain.setValueAtTime(0, at)
	const times = 2 + Math.floor(Math.random() * 4)
	const every = pick(0.025, 0.06)
	for (let i = 0; i < times; i++) {
		gain.gain.setValueAtTime(loud, at + i * every)
		gain.gain.setValueAtTime(0, at + i * every + every * 0.55)
	}
	source.connect(filter).connect(gain).connect(chain.out)
	source.start(at, pick(0, 1.5), times * every + 0.02)
}

/** A chirp: a little broken digital beep, jumping in pitch. */
function chirp(at: number, loud: number) {
	if (!chain) return
	const osc = context.createOscillator()
	osc.type = 'square'
	const length = pick(0.02, 0.07)
	osc.frequency.setValueAtTime(pick(900, 4200), at)
	osc.frequency.setValueAtTime(pick(400, 3000), at + length * pick(0.3, 0.7))
	const gain = context.createGain()
	gain.gain.setValueAtTime(loud * 0.35, at)
	gain.gain.setValueAtTime(0, at + length)
	osc.connect(gain).connect(chain.out)
	osc.start(at)
	osc.stop(at + length + 0.01)
}

/**
 * The static, at `amount` (0 none, 1 right by him): a hiss, and bursts of
 * crackle, stutter and chirp, more and louder the higher it is. Call it every
 * frame.
 */
export function glitch(amount: number) {
	const to = Math.max(0, Math.min(1, amount))
	if (context.state !== 'running') return
	if (!chain) {
		if (to === 0) return
		chain = setUp()
	}
	if (Math.abs(to - level) > 0.01 || (to === 0 && level !== 0)) {
		level = to
		chain.hiss.gain.setTargetAtTime(HISS * to * to, context.currentTime, 0.08)
	}
	if (to === 0 || Math.random() > BURSTS * to) return
	const at = context.currentTime + 0.005
	const loud = BURST * pick(0.3, 1) * to
	const r = Math.random()
	if (r < 0.5) crackle(at, loud)
	else if (r < 0.8) stutter(at, loud)
	else chirp(at, loud)
}

if (import.meta.hot) {
	import.meta.hot.dispose(() => {
		chain?.out.disconnect()
		chain = null
	})
}
