import { INK, PAPER, drawText, textWidth } from './art'

/**
 * Background dialog: characters say things in speech bubbles while you play,
 * without stopping anything. A `Talker` keeps track of one character's
 * lines: it starts talking when Blip comes near, types each line out, holds
 * it long enough to read, pauses, and goes on to the next, round and round,
 * resting longer once it's said them all. Walk away and it finishes what it's
 * saying, then stops. `drawBubble` draws what it's saying.
 */

/** Ticks per letter as a line types out. */
const TYPE_TICKS = 2
/** How long a line stays up once it's all out: a moment, and longer for longer lines. */
const holdTicks = (text: string) => 80 + text.length * 3
/** The pause between lines, and before starting again once it's said them all. */
const GAP_TICKS = 70
const REST_TICKS = 600

/** How wide a bubble gets before its words wrap, in art pixels. */
const BUBBLE_MAX_TEXT = 110
const PAD = 4
const LINE_H = 7
/** How far the tail reaches down from the bubble to the speaker. */
export const TAIL = 5

export interface Talker {
	/** Call every tick, saying whether Blip is close enough to talk to. */
	update(near: boolean): void
	/** What's showing, if anything: the line, wrapped, and how many letters of it are out. */
	showing(): { rows: string[]; shown: number; age: number } | null
	/** Says this now, cutting off whatever it was saying; its other lines carry on after. */
	say(text: string): void
	/** From now on it says these instead, from the first, once it's done with what it's saying. */
	setLines(lines: string[]): void
}

export function talker(lines: string[]): Talker {
	lines = [...lines]
	let next = 0
	let current: { rows: string[]; length: number; age: number; hold: number } | null = null
	let wait = 0
	return {
		update(near) {
			if (current) {
				current.age++
				const typed = current.length * TYPE_TICKS
				// Out of earshot it cuts its hold short
				const hold = near ? current.hold : Math.min(current.hold, 30)
				if (current.age > typed + hold) {
					current = null
					wait = next === 0 ? REST_TICKS : GAP_TICKS
				}
				return
			}
			if (wait > 0) wait--
			if (wait > 0 || !near || lines.length === 0) return
			const text = lines[next]
			next = (next + 1) % lines.length
			current = { rows: wrap(text, BUBBLE_MAX_TEXT), length: text.length, age: 0, hold: holdTicks(text) }
		},
		say(text) {
			current = { rows: wrap(text, BUBBLE_MAX_TEXT), length: text.length, age: 0, hold: holdTicks(text) }
		},
		setLines(now) {
			lines = [...now]
			next = 0
			wait = Math.min(wait, GAP_TICKS)
		},
		showing() {
			if (!current) return null
			return { rows: current.rows, shown: Math.floor(current.age / TYPE_TICKS), age: current.age }
		},
	}
}

/**
 * Words into rows no wider than `max`, as evenly as they'll go: as few rows
 * as fit, then as narrow as they can be in that many, so a line doesn't end
 * with one word on its own.
 */
export function wrap(text: string, max: number): string[] {
	let rows = wrapTo(text, max)
	for (let w = max - 4; w > 0 && rows.length > 1; w -= 4) {
		const narrower = wrapTo(text, w)
		if (narrower.length > rows.length) break
		rows = narrower
	}
	return rows
}

function wrapTo(text: string, max: number): string[] {
	const rows: string[] = []
	let row = ''
	for (const word of text.split(' ')) {
		const tried = row ? `${row} ${word}` : word
		if (row && textWidth(tried) > max) {
			rows.push(row)
			row = word
		} else row = tried
	}
	if (row) rows.push(row)
	return rows
}

/** A bubble's size for its rows, not counting the tail. */
export function bubbleSize(rows: string[]) {
	const w = Math.max(...rows.map((r) => textWidth(r))) + PAD * 2 + 2
	const h = rows.length * LINE_H - 2 + PAD * 2 + 2
	return { w, h }
}

/**
 * A speech bubble at (0, 0), `w` by `h`, its tail pointing down from `tailX`
 * along the bottom (or up from its top, for a bubble under its speaker). Only the first `shown` letters are out, the rest still
 * to come; it pops up a pixel bigger for its first moment.
 */
export function drawBubble(
	ctx: CanvasRenderingContext2D,
	rows: string[],
	shown: number,
	age: number,
	w: number,
	h: number,
	tailX: number,
	below = false,
) {
	const pop = age < 4 ? 1 : 0
	const x = -pop
	const y = -pop
	const bw = w + pop * 2
	const bh = h + pop * 2
	// Ink, then paper inside it, corners cut round
	ctx.fillStyle = INK
	ctx.fillRect(x + 1, y, bw - 2, bh)
	ctx.fillRect(x, y + 1, bw, bh - 2)
	ctx.fillStyle = PAPER
	ctx.fillRect(x + 2, y + 1, bw - 4, bh - 2)
	ctx.fillRect(x + 1, y + 2, bw - 2, bh - 4)
	// The tail: a little wedge down to the speaker, leaning to its side
	const tx = Math.max(4, Math.min(w - 8, Math.round(tailX) - 2))
	for (let i = 0; i < TAIL; i++) {
		const across = Math.max(1, 4 - i)
		ctx.fillStyle = INK
		const ty = below ? -i : h - 1 + i
		ctx.fillRect(tx - 1 + i, ty, across + 2, 1)
		if (i < TAIL - 1) {
			ctx.fillStyle = PAPER
			ctx.fillRect(tx + i, ty, across, 1)
		}
	}
	// The words, typed out a letter at a time
	let left = shown
	rows.forEach((row, i) => {
		if (left <= 0) return
		drawText(ctx, row.slice(0, left), PAD + 1, PAD + 1 + i * LINE_H, INK, 1, false)
		// The space the wrap took counts as a letter
		left -= row.length + 1
	})
}
