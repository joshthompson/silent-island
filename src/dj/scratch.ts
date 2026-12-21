// A record scratched: a scrap of noise, pitched by how fast the vinyl's
// dragged under the needle, with a squeal on top. Straight out, past the
// music.
import { context } from '../audio'

let noise: AudioBuffer | null = null
let out: GainNode | null = null

function setUp() {
	noise = context.createBuffer(1, context.sampleRate, context.sampleRate)
	const data = noise.getChannelData(0)
	for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
	out = context.createGain()
	out.gain.value = 1
	out.connect(context.destination)
}

/**
 * One scrap of scratch, `speed` how fast the record's going under the needle
 * (either way; faster is higher), `loud` 0 to 1.
 */
export function scratch(speed: number, loud = 0.5, seconds = 0.07) {
	if (context.state !== 'running') return
	if (!noise || !out) setUp()
	if (!noise || !out) return
	const at = context.currentTime + 0.005
	const fast = Math.min(1, Math.abs(speed) / 4)
	const source = context.createBufferSource()
	source.buffer = noise
	const band = context.createBiquadFilter()
	band.type = 'bandpass'
	band.Q.value = 4
	band.frequency.setValueAtTime(500 + 1800 * fast, at)
	band.frequency.exponentialRampToValueAtTime(300 + 900 * fast, at + seconds)
	const gain = context.createGain()
	gain.gain.setValueAtTime(0, at)
	gain.gain.linearRampToValueAtTime(0.5 * loud, at + 0.008)
	gain.gain.exponentialRampToValueAtTime(0.001, at + seconds)
	source.connect(band).connect(gain).connect(out)
	source.start(at, Math.random() * 0.8, seconds + 0.02)
	// The squeal: a voice in the record, sped up and slowed down
	const osc = context.createOscillator()
	osc.type = 'sawtooth'
	osc.frequency.setValueAtTime(180 + 520 * fast, at)
	osc.frequency.exponentialRampToValueAtTime(120 + 260 * fast, at + seconds)
	const tone = context.createGain()
	tone.gain.setValueAtTime(0.06 * loud, at)
	tone.gain.exponentialRampToValueAtTime(0.001, at + seconds)
	const soft = context.createBiquadFilter()
	soft.type = 'lowpass'
	soft.frequency.value = 1400
	osc.connect(soft).connect(tone).connect(out)
	osc.start(at)
	osc.stop(at + seconds + 0.02)
}

if (import.meta.hot) {
	import.meta.hot.dispose(() => {
		out?.disconnect()
		out = null
	})
}
