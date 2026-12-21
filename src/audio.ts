// The sounds pulled out of the SWF, played through Web Audio so notes can
// overlap and be re-pitched. Browsers only start audio after a key or a
// click, so the context is resumed on the first one.

/** The one AudioContext: these sounds and the music (see `music/music.ts`) share it. */
export const context = new AudioContext()
const buffers = new Map<string, AudioBuffer>()

export const SOUNDS = [
	'note',
	'strings1',
	'strings2',
	'strings3',
	'strings4',
	'bass1',
	'bass2',
	'bass3',
	'bass4',
	'bass5',
]

export function loadSounds() {
	return Promise.all(
		SOUNDS.map(async (name) => {
			const response = await fetch(`${import.meta.env.BASE_URL}sounds/${name}.mp3`)
			buffers.set(name, await context.decodeAudioData(await response.arrayBuffer()))
		}),
	)
}

/** Paused: the audio's held still, and a key pressed doesn't start it again. */
let held = false
const resume = () => {
	if (!held && context.state !== 'running') void context.resume()
}

/** Holds the audio still while the game's paused, its clock and all, or lets it go again. */
export function hold(on: boolean) {
	held = on
	if (on) void context.suspend()
	else void context.resume()
}
window.addEventListener('keydown', resume)
window.addEventListener('pointerdown', resume)

export function play(name: string, { volume = 0.6, semitones = 0 } = {}) {
	const buffer = buffers.get(name)
	if (!buffer || context.state !== 'running') return
	const source = context.createBufferSource()
	source.buffer = buffer
	source.playbackRate.value = 2 ** (semitones / 12)
	const gain = context.createGain()
	gain.gain.value = volume
	source.connect(gain).connect(context.destination)
	source.start()
}
