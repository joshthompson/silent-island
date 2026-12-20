import { play } from '../audio'

/**
 * The SWF's own music, kept: its riffs as MP3s (`public/sounds`, see
 * `audio.ts`), each played on its step of the beat manager's 16-step bar,
 * a step every half second. Open the game with `?music=old` to hear it
 * instead of the new song: the riffs collected play their old sounds.
 */
export const OLD_MUSIC = new URLSearchParams(location.search).get('music') === 'old'

/**
 * The beat manager's bar: which instruments sound on each step (callBeat).
 * Step 16 is a rest. A step was 15 frames at 30fps.
 */
const PATTERN: string[][] = [
	['blue', 'strings1', 'bass1'],
	['blue'],
	['yellow', 'bass2'],
	['yellow'],
	['blue', 'strings2'],
	['blue'],
	['yellow'],
	['bass3'],
	['blue', 'strings3'],
	['blue'],
	['yellow'],
	['yellow', 'bass4'],
	['blue', 'strings4'],
	['blue'],
	['yellow', 'bass5'],
	[],
]

/** The old instruments, by the riff that's now where each was, and its sound. */
const OLD: Record<string, { riff: string; sound: string }> = {
	yellow: { riff: 'lead1', sound: 'note' },
	blue: { riff: 'lead2', sound: 'note' },
	bass5: { riff: 'lead3', sound: 'bass5' },
	strings1: { riff: 'strings1', sound: 'strings1' },
	strings2: { riff: 'strings2', sound: 'strings2' },
	strings3: { riff: 'strings3', sound: 'strings3' },
	strings4: { riff: 'strings4', sound: 'strings4' },
	bass1: { riff: 'bass1', sound: 'bass1' },
	bass2: { riff: 'bass2', sound: 'bass2' },
	bass3: { riff: 'bass3', sound: 'bass3' },
	bass4: { riff: 'bass4', sound: 'bass4' },
}

/** Half a second is four of the new song's steps. */
const STEPS_PER_OLD_STEP = 4
let lastStep = -1

/** Each frame, with the song's position: plays the old bar's step when it comes round. */
export function oldBeat(position: number, collected: (riff: string) => boolean) {
	if (!OLD_MUSIC) return
	const step = Math.floor(position / STEPS_PER_OLD_STEP)
	if (step === lastStep) return
	lastStep = step
	for (const name of PATTERN[step % PATTERN.length]) {
		const old = OLD[name]
		if (old && collected(old.riff)) play(old.sound)
	}
}
