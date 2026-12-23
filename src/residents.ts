/**
 * FOREST: the folk of the Woodwind Forest. Notes, like Blip: a round head,
 * two eyes, legs, and most of them a stem; but each its own sort of note
 * (a quaver, a crotchet, a semiquaver, the old semibreve, twin quavers
 * beamed together), from families of their own colours, and dressed their
 * own ways: hats, hair, bows, ties, glasses.
 *
 * They're healthy for now, and busy: nodding to the beat, hopping about,
 * sitting with their legs swinging over the edges of their decks, out for a
 * walk, playing tunes that float up off their instruments, going up and
 * down the ladders, and riding the lifts. They look at Blip, turn to him as
 * he comes by, and some have something to say.
 *
 * `forest.ts` says who lives where.
 */
import { createController } from 'scoopjs'
import { INK, PAPER, drawLine } from './art'

export type Note = 'quaver' | 'crotchet' | 'semiquaver' | 'semibreve' | 'twins'
export type Wear =
	| 'tophat'
	| 'beanie'
	| 'cap'
	| 'straw'
	| 'bow'
	| 'flower'
	| 'quiff'
	| 'curls'
	| 'mop'
	| 'bowtie'
	| 'tie'
	| 'sunglasses'
	| 'glasses'
	| 'whiskers'
	| 'stick'
	/** A brown bob, a fringe swept across: Blip's mum. */
	| 'bob'
	/** A tweed flat cap: Blip's dad. */
	| 'flatcap'
	/** A neat little brown moustache: Blip's dad. */
	| 'tash'
	/** A shopkeeper's apron. */
	| 'apron'

/** What a resident's doing, in the world's coordinates. */
export type Doing =
	/** Standing about, nodding to the beat. */
	| { what: 'stand' }
	/** Hopping on every beat, as children do. */
	| { what: 'hop' }
	/** Sat on the edge of where it is, its legs swinging over it. */
	| { what: 'sit' }
	/** Walking back and forth between two places, stopping a while at each. */
	| { what: 'walk'; from: number; to: number }
	/** Playing a tune, the notes floating up off its instrument. */
	| { what: 'play'; instrument: 'lute' | 'flute' }
	/** Up and down a ladder, stopping a while at the top and the foot. */
	| { what: 'climb'; top: number; bottom: number }
	/** Going about at the top of a lift and at its foot, and up and down in it between, between these places at each. */
	| { what: 'commute'; lift: Lift; top: [number, number]; bottom: [number, number]; start: 'top' | 'bottom' }

export interface Resident {
	/** Where its feet are, in the world. */
	x: number
	y: number
	note: Note
	/** Its family's colour. */
	colour: string
	wear?: Wear[]
	/** The colour of its hat, bow or tie, if not the usual. */
	tint?: string
	/** A child: smaller, and its legs shorter. */
	small?: boolean
	facing?: 1 | -1
	doing: Doing
	says?: string[]
	/** What it says once the music's gone, and it's fading; or the usual sort of thing. */
	fading?: string[]
	/** Who it is, for the story to find it by. */
	name?: string
}

/** What someone says things with: now, or from now on. */
export interface Speaker {
	say: (text: string) => void
	setLines: (lines: string[]) => void
}

/** Someone who talks, where they are, for the story to have them say something. */
export interface FolkVoice {
	name?: string
	at: () => { x: number; y: number }
	speaker: Speaker
	/** How it looks just now, facing left, its feet at (`PORTRAIT.feet`): for its picture in a conversation. */
	portrait?: () => HTMLCanvasElement
}

/** Where a resident's feet are in its portrait, and the box round it there, down to its hips: shown in a conversation stood in a frame, its head up out of it. */
export const PORTRAIT = { feet: { x: 26, y: 66 }, box: { x: 6, y: 4, w: 42, h: 58 } }

/**
 * FOREST: the music's gone, and the forest with it: the folk fading, lying
 * where they were, greyed and too tired to go about; the critters still.
 */
export const ruin = { on: false, quake: 0 }

/** How hard the ground has to shake for the folk to stop what they're doing and brace. */
export const BRACE = 3
/**
 * Shaken by the quake (`ruin.quake`, how hard): how far off where it is this
 * tick, across, and up off the ground (`hops`: bounced off it now and then);
 * `seed` its own, so they don't all shake as one.
 */
export function shaken(t: number, seed: number, hops = true) {
	const q = ruin.quake
	if (q < 1) return { x: 0, y: 0 }
	const x = Math.round(Math.sin(t * 2.3 + seed) * Math.min(2, q / 8))
	const y = hops ? Math.round(Math.max(0, Math.sin(t * 0.45 + seed * 1.7)) * Math.min(5, q / 4)) : 0
	return { x, y }
}

export interface ResidentWorld {
	player: { x: number; y: number }
	/** Puts up a speech bubble that says these lines over `at` as Blip comes near; only while `may` says so, if it's given. */
	say: (id: string, lines: string[], at: () => { x: number; y: number; below?: boolean }, may?: () => boolean) => Speaker
	/** Everyone who talks, as they're made, if it wants to know. */
	voices?: FolkVoice[]
	/** Where the music is: how far through this beat, 0 on it, and how many beats in. */
	beat: () => { phase: number; count: number }
}

/** How far apart two talkers have to be to talk at once. */
const EARSHOT = 120

/**
 * Its `say`, but where some talk near each other, only the one nearest Blip
 * talks: so they don't talk over each other.
 */
export function speakOneAtATime(world: ResidentWorld): ResidentWorld['say'] {
	const talkers: (() => { x: number; y: number; below?: boolean })[] = []
	const from = (p: { x: number; y: number }) => Math.hypot(p.x - world.player.x, p.y - world.player.y)
	return (id, lines, at, may) => {
		talkers.push(at)
		return world.say(id, lines, at, () => {
			if (may && !may()) return false
			const me = at()
			const mine = from(me)
			return talkers.every((other) => {
				if (other === at) return true
				const o = other()
				return Math.hypot(o.x - me.x, o.y - me.y) > EARSHOT || from(o) > mine
			})
		})
	}
}

/** A colour drained, the way the music's going takes it: greyer, and darker. */
export function drained(c: [number, number, number]): [number, number, number] {
	const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const mix = (v: number, tint: number) => Math.round((v * 0.25 + l * 0.75) * 0.78 + tint)
	return [mix(c[0], 4), mix(c[1], 6), mix(c[2], 14)]
}
const hex = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]
export const drainedHex = (c: string) => `rgb(${drained(hex(c)).join(',')})`
/** A sprite drained of its colour. */
export function greyed(src: HTMLCanvasElement) {
	const c = document.createElement('canvas')
	c.width = src.width
	c.height = src.height
	const g = c.getContext('2d')!
	g.drawImage(src, 0, 0)
	if (!c.width || !c.height) return c
	const img = g.getImageData(0, 0, c.width, c.height)
	const d = img.data
	for (let i = 0; i < d.length; i += 4) {
		if (!d[i + 3]) continue
		const [r, gr, b] = drained([d[i], d[i + 1], d[i + 2]])
		d[i] = r
		d[i + 1] = gr
		d[i + 2] = b
	}
	g.putImageData(img, 0, 0)
	return c
}

// --- Room to stand ---------------------------------------------------------------

/** Where everyone is, by id: so no one stops on top of anyone else. */
const crowd = new Map<string, () => { x: number; y: number }>()
/** How much room each wants to itself, stood still, across; and how near in height counts as beside it. */
const ROOM = { x: 24, y: 10 }

/**
 * A place to stop at x (at height y), or near it, clear of everyone else:
 * on the way it's going first, then back the other way, between `lo` and `hi`.
 */
export function clearOf(self: string, x: number, y: number, dir: number, lo: number, hi: number) {
	const free = (at: number) => {
		for (const [id, where] of crowd) {
			if (id === self) continue
			const w = where()
			if (Math.abs(w.y - y) < ROOM.y && Math.abs(w.x - at) < ROOM.x) return false
		}
		return true
	}
	if (free(x)) return x
	for (let d = 4; d <= 96; d += 4)
		for (const s of [dir || 1, -(dir || 1)]) {
			const at = x + s * d
			if (at >= lo && at <= hi && free(at)) return at
		}
	return x
}

/** A lift, for the folk to ride, in the world. */
export interface Lift {
	/** Its floor, which they stand on riding it. */
	floor: { y: number }
	left: number
	right: number
	/** Its stops: the top one, and its foot. */
	top: number
	bottom: number
	/** The stop it's stopped at, if it's stopped. */
	at: () => number | null
	/** Calls it to a stop, if it's stopped somewhere else and no one's getting in it; called where it is, it waits there. */
	call: (stop: number) => void
	/** Sends it to a stop. */
	send: (stop: number) => void
}

type Level = 'top' | 'bottom'

/**
 * Someone going about at the top of a lift and at its foot: wandering
 * about, now and then off to the lift; waiting by it for it (and calling
 * it); in, and off up or down; and out at the other end, and about there.
 * Where it is, which way it's going, and if it's on its feet going.
 */
export function commute(
	lift: Lift,
	range: Record<Level, [number, number]>,
	start: Level,
	pace: { speed: number; rest: number[] },
	/** Somewhere clear to stop at, at or near x; or just x. */
	clear: (x: number, y: number, dir: number, lo: number, hi: number) => number = (x) => x,
) {
	const rand = (a: number, b: number) => a + Math.random() * (b - a)
	const stopOf = (l: Level) => (l === 'top' ? lift.top : lift.bottom)
	const middle = (lift.left + lift.right) / 2
	/** Just off the lift, on the side where it goes about. */
	const door = (l: Level) => ((range[l][0] + range[l][1]) / 2 > middle ? lift.right + 9 : lift.left - 9)
	let level = start
	let phase: 'rest' | 'walk' | 'toLift' | 'wait' | 'board' | 'ride' | 'off' = 'rest'
	let rest = Math.floor(rand(pace.rest[0], pace.rest[1]))
	let target = 0
	/** Where it's waiting for the lift: by its door, or further off, clear of whoever's waiting there already. */
	let waitAt: number | null = null
	const c = { x: rand(...range[start]), y: stopOf(start), facing: -1, moving: false, riding: false, update, settle }
	/** Stopped where it is for good: if it was in the lift or getting in, out by it, where it was getting in. */
	function settle() {
		if (phase === 'board' || phase === 'ride') c.x = door(level)
		phase = 'rest'
		rest = Number.POSITIVE_INFINITY
		c.moving = false
		c.riding = false
		c.y = stopOf(level)
	}
	/** A step towards x; whether it's there. */
	const toward = (to: number) => {
		const d = to - c.x
		if (Math.abs(d) < 0.3) return true
		c.moving = true
		c.facing = Math.sign(d)
		c.x += Math.sign(d) * Math.min(pace.speed, Math.abs(d))
		return false
	}
	function update() {
		c.moving = false
		const stop = stopOf(level)
		const other: Level = level === 'top' ? 'bottom' : 'top'
		if (phase === 'rest') {
			if (--rest <= 0) {
				if (Math.random() < 0.5) phase = 'toLift'
				else {
					target = rand(...range[level])
					phase = 'walk'
				}
			}
		} else if (phase === 'walk') {
			if (toward(target)) {
				// Someone stood there already: on a bit further, to somewhere clear
				const spot = clear(c.x, c.y, c.facing, ...range[level])
				if (Math.abs(spot - c.x) > 0.5) target = spot
				else {
					phase = 'rest'
					rest = Math.floor(rand(pace.rest[0], pace.rest[1]))
				}
			}
		} else if (phase === 'toLift') {
			if (toward(waitAt ?? door(level))) {
				const d = door(level)
				const away = d > middle ? 1 : -1
				const spot = clear(c.x, c.y, away, away > 0 ? d : d - 72, away > 0 ? d + 72 : d)
				if (Math.abs(spot - c.x) > 0.5) waitAt = spot
				else {
					phase = 'wait'
					waitAt = null
				}
			}
		} else if (phase === 'wait') {
			if (lift.at() === stop) {
				phase = 'board'
				target = middle + rand(-5, 5)
			} else lift.call(stop)
		} else if (phase === 'board') {
			// Gone before it got in: it waits for the next; it holds it, getting in
			if (lift.at() !== stop) phase = 'toLift'
			else if ((lift.call(stop), toward(target))) {
				lift.send(stopOf(other))
				phase = 'ride'
			}
		} else if (phase === 'ride') {
			// Stopped at the other end: out
			const at = lift.at()
			if (at !== null && at !== stop) {
				level = other
				phase = 'off'
			}
		} else if (toward(door(level))) {
			target = rand(...range[level])
			phase = 'walk'
		}
		c.riding = phase === 'ride'
		c.y = c.riding ? lift.floor.y : stopOf(level)
	}
	return c
}

// --- How they look ------------------------------------------------------------
//
// Drawn as Blip is, facing left, in a sprite of their own: feet at (FX, FY).
// Their bodies, stems, flags, hats and so on are painted once, flat, as
// the edges; eyes, legs and whatever they're holding are drawn each paint.

const SW = 72
const SH = 72
const FX = 26
const FY = 66
/** Room above the sprite for the notes off a tune to float up into. */
const AIR = 44
/** Blip's body, placed in the sprite: where his would be, his feet on ours. */
const OX = FX - 14
const OY = FY - 51

/** How fast they walk and climb, how long they stop between, and how near Blip comes before they turn to him. */
const PACE = { walk: 0.45, climb: 1.1, stop: [90, 200], turn: { x: 130, y: 90 } }

/** A body: where its middle is, how big, its legs, its eyes. */
interface Body {
	cx: number
	cy: number
	rx: number
	ry: number
	/** 1 for grown-ups, smaller for children. */
	s: number
	hips: [number, number]
	leg: number
}

function bodiesOf(r: Resident): Body[] {
	const s = r.small || r.note === 'twins' ? 0.72 : 1
	const leg = s < 1 ? 6 : 8
	const wide = r.note === 'semibreve' ? 1.15 : 1
	const make = (dx: number): Body => {
		const ry = 11.5 * s
		const rx = 15.5 * s * wide
		const bottom = FY - leg + 3
		const cx = OX + 15 + dx - (1 - s) * 4
		return { cx, cy: bottom - ry, rx, ry, s, hips: [Math.round(cx - 7 * s), Math.round(cx + 4 * s)], leg }
	}
	return r.note === 'twins' ? [make(-6), make(16)] : [make(0)]
}

type Ctx = CanvasRenderingContext2D
/** A part of a sprite, painted in the context's fill colour, `k` pixels bigger all round (for its ink outline). */
type Part = (g: Ctx, k: number) => void

function fillEllipse(g: Ctx, cx: number, cy: number, rx: number, ry: number, keep?: (x: number, y: number) => boolean) {
	for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
		for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
			const dx = (x + 0.5 - cx) / rx
			const dy = (y + 0.5 - cy) / ry
			if (dx * dx + dy * dy <= 1 && (!keep || keep(x, y))) g.fillRect(x, y, 1, 1)
		}
	}
}
const ellipse =
	(cx: number, cy: number, rx: number, ry: number, below = Infinity): Part =>
	(g, k) =>
		fillEllipse(g, cx, cy, rx + k, ry + k, (_, y) => y <= below + k)
const rect =
	(x: number, y: number, w: number, h: number): Part =>
	(g, k) =>
		g.fillRect(Math.round(x) - k, Math.round(y) - k, Math.round(w) + 2 * k, Math.round(h) + 2 * k)
/** A blob along a curve, from `a` through near `via` to `b`, `from` thick at its start and `to` at its end. */
const curve =
	(a: [number, number], via: [number, number], b: [number, number], from: number, to: number): Part =>
	(g, k) => {
		for (let i = 0; i <= 24; i++) {
			const t = i / 24
			const x = (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * via[0] + t * t * b[0]
			const y = (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * via[1] + t * t * b[1]
			const r = from + (to - from) * t + k
			fillEllipse(g, x, y, r, r)
		}
	}
/** A stem, up from its body, thin at its top and thicker down to `w`. */
const stem =
	(x: number, top: number, bottom: number, w: number): Part =>
	(g, k) => {
		for (let y = top - k; y <= bottom; y++) {
			const width = Math.min(w, 1 + Math.floor(Math.max(0, y - top) / 2))
			g.fillRect(x - k, y, width + 2 * k, 1)
		}
	}

/** Parts painted in a colour, flat, as Blip is: no ink round them. */
function painted(g: Ctx, colour: string, ...parts: Part[]) {
	g.fillStyle = colour
	for (const p of parts) p(g, 0)
}

const WEAR_COLOUR: Partial<Record<Wear, string>> = {
	tophat: '#a39cbc',
	beanie: '#d8423a',
	cap: '#2f6fd1',
	straw: '#e8c66a',
	bow: '#ff6fa8',
	bowtie: '#d8423a',
	tie: '#2f6fd1',
}
/** What's a hat, sat over the middle of its head. */
const HATS = new Set<Wear>(['tophat', 'beanie', 'cap', 'straw', 'flatcap'])
const HAIR = '#f0c24a'
const WHITE_HAIR = '#eeeae0'
const BROWN_HAIR = { base: '#a0602e', light: '#d0924e', dark: '#6e3c1c' }

/** Its body, stem and what it wears: everything but its eyes, legs and what it holds. */
function paintBody(g: Ctx, r: Resident) {
	const bodies = bodiesOf(r)
	const wear = r.wear ?? []
	const tint = (w: Wear) => r.tint ?? WEAR_COLOUR[w] ?? INK
	for (const b of bodies) {
		const s = b.s
		const parts: Part[] = [ellipse(b.cx, b.cy, b.rx, b.ry)]
		if (r.note !== 'semibreve') {
			// A stem up from the back of its head, and its flags
			const sx = Math.round(b.cx + 6 * s)
			const top = Math.round(b.cy - 34.5 * s)
			const w = Math.round(5 * s)
			parts.push(stem(sx, top, Math.round(b.cy), w))
			const flags = r.note === 'quaver' ? 1 : r.note === 'semiquaver' ? 2 : 0
			for (let f = 0; f < flags; f++) {
				const y = top + 1 + f * 7 * s
				parts.push(curve([sx + 2, y], [sx + 4 + 3 * s, y + 9 * s], [sx + 4 + 10 * s, y + 17 * s], 2.4 * s, 0.6))
			}
		}
		painted(g, r.colour, ...parts)
	}
	if (r.note === 'twins') {
		// Beamed together at the tops of their stems
		const [a, b] = bodies
		const top = Math.round(a.cy - 34.5 * a.s)
		painted(g, r.colour, rect(a.cx + 6 * a.s, top, b.cx - a.cx + 4, 4))
	}

	for (const b of bodies) {
		const s = b.s
		const top = b.cy - b.ry
		const bottom = b.cy + b.ry
		// Its hair sits a little forward of its stem; a hat, more over the middle of its head
		const hairX = b.cx - 4 * s
		for (const w of wear) {
			const hx = HATS.has(w) ? b.cx - 1.5 * s : hairX
			const c = tint(w)
			if (w === 'tophat') {
				painted(g, c, rect(hx - 8 * s, top - 1, 16 * s, 2), rect(hx - 5 * s, top - 12 * s, 10 * s, 12 * s))
				g.fillStyle = '#d8423a'
				g.fillRect(Math.round(hx - 5 * s), Math.round(top - 4 * s), Math.round(10 * s), 2)
			} else if (w === 'beanie') {
				painted(g, c, ellipse(hx, top + 2, 8 * s, 7 * s, top + 2))
				painted(g, '#f4efe4', rect(hx - 8 * s, top, 16 * s, 2))
				painted(g, '#f4efe4', ellipse(hx, top - 6 * s, 2.5, 2.5))
			} else if (w === 'cap') {
				painted(g, c, ellipse(hx + 1, top + 2, 7.5 * s, 6 * s, top + 2), rect(hx - 12 * s, top + 1, 8 * s, 2))
			} else if (w === 'straw') {
				painted(g, c, ellipse(hx, top + 0.5, 13 * s, 2), rect(hx - 5 * s, top - 7 * s, 10 * s, 7 * s))
				g.fillStyle = '#c0392b'
				g.fillRect(Math.round(hx - 5 * s), Math.round(top - 3 * s), Math.round(10 * s), 2)
			} else if (w === 'bow') {
				painted(g, c, ellipse(hx - 4 * s, top - 1, 3 * s, 2.5 * s), ellipse(hx + 4 * s, top - 1, 3 * s, 2.5 * s))
				painted(g, c, ellipse(hx, top - 1, 1.5, 1.5))
			} else if (w === 'flower') {
				for (const [dx, dy] of [
					[0, -2],
					[2, 0],
					[0, 2],
					[-2, 0],
				])
					painted(g, PAPER, ellipse(hx + 7 * s + dx, top + 1 + dy, 1.6, 1.6))
				g.fillStyle = '#f2c94a'
				g.fillRect(Math.round(hx + 7 * s), Math.round(top + 1), 1, 1)
			} else if (w === 'quiff') {
				painted(g, r.tint ?? HAIR, ellipse(hx - 1, top + 1, 7 * s, 3.5 * s), ellipse(hx - 7 * s, top - 2 * s, 3.5 * s, 3 * s))
			} else if (w === 'curls') {
				const curls = [-8, -4, 0, 4].map((dx) => ellipse(hx + dx * s, top + 1 - Math.abs(dx + 2) * 0.2, 2.6 * s, 2.6 * s))
				painted(g, r.tint ?? HAIR, ...curls)
			} else if (w === 'mop') {
				painted(g, r.tint ?? HAIR, ellipse(hx, top + 3 * s, 10 * s, 5 * s, top + 4 * s))
			} else if (w === 'bowtie') {
				const x = b.cx - 3 * s
				const y = bottom - 3 * s
				painted(g, c, rect(x - 5 * s, y - 2, 4 * s, 5), rect(x + 1 * s, y - 2, 4 * s, 5))
				painted(g, c, rect(x - 1, y - 1, 2, 3))
			} else if (w === 'tie') {
				const x = b.cx - 2 * s
				const y = bottom - 4 * s
				painted(g, c, rect(x - 1.5, y, 3, 3), rect(x - 2, y + 3, 4, 6 * s), rect(x - 1, y + 3 + 6 * s, 2, 1))
			} else if (w === 'whiskers') {
				// White brows over its eyes, and under them, clear of them, a big
				// white handlebar moustache: thick in the middle, under its nose,
				// sweeping out each way to fine tips curled up
				painted(g, WHITE_HAIR, rect(b.cx - 1, b.cy - 8, 9, 2), rect(b.cx - 13, b.cy - 7, 6, 2))
				const mx = b.cx - 4
				const my = b.cy + 7.5
				painted(
					g,
					WHITE_HAIR,
					curve([mx, my], [mx - 7, my + 2.5], [mx - 10, my - 2], 2.2, 0.6),
					curve([mx, my], [mx + 7, my + 2.5], [mx + 10, my - 2], 2.2, 0.6),
				)
			} else if (w === 'bob') {
				// A bob, a little fuller than its head: a fringe swept across its forehead,
				// over its eyes but clear of them, lower at its face; down past its cheek
				// in front and to its jaw behind, the ends rounded under
				const ins = (x: number, y: number, rx: number, ry: number) => ((x + 0.5 - b.cx) / rx) ** 2 + ((y + 0.5 - b.cy + 0.5) / ry) ** 2 <= 1
				const fringe = (x: number) => b.cy - 6 * s - Math.max(0, x - (b.cx - 6 * s)) * 0.28 + (Math.floor(x) % 3 === 0 ? 1 : 0)
				// Down its sides it follows its head, a band in from its edge, to its jaw behind and its cheek in front, tapering
				const band = (x: number, y: number) => {
					const behind = x >= b.cx + 6 * s
					const before = x <= b.cx - 12 * s
					if (!behind && !before) return false
					const to = behind ? b.cy + 5 * s : b.cy + 1 * s
					if (y > to) return false
					const thick = 3.5 * s * Math.min(1, (to - y) / (4 * s) + 0.3)
					return !ins(x, y, b.rx + 1.5 - thick, b.ry + 2 - thick)
				}
				const keep = (x: number, y: number) => y <= fringe(x) || band(x, y)
				g.fillStyle = r.tint ?? BROWN_HAIR.base
				fillEllipse(g, b.cx, b.cy - 0.5, b.rx + 1.5, b.ry + 2, keep)
				// Its shine, along the top
				g.fillStyle = BROWN_HAIR.light
				fillEllipse(g, b.cx - 3 * s, b.cy - b.ry + 0.5, 6 * s, 1.4, (x, y) => keep(x, y))
				// A strand or two
				g.fillStyle = BROWN_HAIR.dark
				for (const dx of [-9, -4, 2]) g.fillRect(Math.round(b.cx + dx * s), Math.round(fringe(b.cx + dx * s) - 3), 1, 3)
			} else if (w === 'flatcap') {
				// Bright red, checked in yellow and green, and a bobble on top
				const cap = { x: hx + 1, y: top + 2.5, rx: 9 * s, ry: 5.5 * s }
				painted(g, '#d8423a', ellipse(cap.x, cap.y, cap.rx, cap.ry, cap.y), rect(hx - 13 * s, top + 1, 9 * s, 2.5))
				g.fillStyle = '#f2c94a'
				fillEllipse(g, cap.x, cap.y, cap.rx, cap.ry, (x, y) => y <= cap.y - 1 && (x - Math.round(hx)) % 4 === 0)
				g.fillStyle = '#3f9a4a'
				fillEllipse(g, cap.x, cap.y, cap.rx, cap.ry, (x, y) => y <= cap.y - 1 && (y - Math.round(top)) % 3 === 0 && (x - Math.round(hx)) % 4 !== 0)
				g.fillStyle = '#f2c94a'
				for (let x = Math.round(hx - 12 * s); x < hx - 4 * s; x += 4) g.fillRect(x, Math.round(top + 1), 1, 2)
				painted(g, '#3f9a4a', ellipse(cap.x + 1, cap.y - cap.ry - 1, 2.2, 2.2))
			} else if (w === 'tash') {
				const mx = b.cx - 4
				const my = b.cy + 7.5
				painted(g, BROWN_HAIR.base, curve([mx, my], [mx - 4, my + 1.5], [mx - 7, my], 2, 0.8), curve([mx, my], [mx + 4, my + 1.5], [mx + 7, my], 2, 0.8))
			} else if (w === 'apron') {
				// Over its front, low down, with a pocket
				const keep = (x: number, y: number) => x >= b.cx - 13 * s && x <= b.cx + 5 * s && y >= b.cy + 1
				const apron: Part = (gg) => fillEllipse(gg, b.cx, b.cy, b.rx, b.ry, keep)
				painted(g, '#efe4cc', apron)
				painted(g, '#d4c6a6', rect(b.cx - 7 * s, b.cy + 4, 6 * s, 3), rect(b.cx - 13 * s, b.cy + 1, 18 * s, 1))
			} else if (w === 'stick') {
				const x = Math.round(b.cx - b.rx - 4)
				painted(g, '#7a5232', rect(x, b.cy - 4, 2, FY - (b.cy - 4)), curve([x + 1, b.cy - 4], [x - 2, b.cy - 9], [x - 5, b.cy - 5], 1, 1))
			}
		}
	}
}

/** What goes over its eyes: glasses. */
function paintOver(g: Ctx, r: Resident) {
	for (const b of bodiesOf(r)) {
		const e = eyesOf(b)
		if (r.wear?.includes('sunglasses')) {
			// Blue mirrored lenses on a light frame, so they show on a black note too
			painted(g, '#c9d3e0', rect(e.big.x - e.big.r - 2, b.cy - 5 * b.s, e.big.r * 2 + 5, 9 * b.s), rect(e.small.x - 2, b.cy - 5 * b.s, e.small.w + 4, 9 * b.s))
			painted(g, '#c9d3e0', rect(e.small.x + e.small.w, b.cy - 3 * b.s, e.big.x - e.big.r - e.small.x - e.small.w, 1))
			painted(g, '#3f63a8', rect(e.big.x - e.big.r - 1, b.cy - 4 * b.s, e.big.r * 2 + 3, 7 * b.s), rect(e.small.x - 1, b.cy - 4 * b.s, e.small.w + 2, 7 * b.s))
			g.fillStyle = '#dff0ff'
			g.fillRect(Math.round(e.big.x - 2), Math.round(b.cy - 3 * b.s), 2, 1)
			g.fillRect(Math.round(e.small.x), Math.round(b.cy - 3 * b.s), 1, 1)
		} else if (r.wear?.includes('glasses')) {
			g.fillStyle = '#c9a46c'
			const ring = (x: number, y: number, w: number, h: number) => {
				g.fillRect(x, y, w, 1)
				g.fillRect(x, y + h - 1, w, 1)
				g.fillRect(x, y, 1, h)
				g.fillRect(x + w - 1, y, 1, h)
			}
			ring(Math.round(e.big.x - e.big.r - 2), Math.round(b.cy - 5 * b.s - 1), Math.round(e.big.r * 2 + 5), Math.round(10 * b.s + 2))
			ring(Math.round(e.small.x - 2), Math.round(b.cy - 5 * b.s - 1), e.small.w + 4, Math.round(10 * b.s + 2))
			g.fillRect(Math.round(e.small.x + e.small.w + 2), Math.round(b.cy - 3 * b.s), Math.round(e.big.x - e.big.r - e.small.x - e.small.w - 4), 1)
		}
	}
}

/** Where a body's eyes are: a big one, and a small one further forward, as Blip's. */
function eyesOf(b: Body) {
	return {
		big: { x: b.cx + 2.5 * b.s, y: b.cy, r: 4.5 * b.s },
		small: { x: Math.round(b.cx - 12 * b.s), y: Math.round(b.cy - 2.5 * b.s), w: Math.max(3, Math.round(5 * b.s)), h: Math.max(4, Math.round(6 * b.s)) },
	}
}

function sprite(paint: (g: Ctx) => void) {
	const canvas = document.createElement('canvas')
	canvas.width = SW
	canvas.height = SH
	paint(canvas.getContext('2d')!)
	return canvas
}

/** What they say once the music's gone, fading, unless they've something of their own. */
/** What the folk say once the music's gone, fading: each is dealt a few of these, no two the same, so neighbours don't say the same things. */
const FADING = [
	'...Blip...?',
	"...it's so... quiet...",
	'...the music... where did it go...?',
	'...so... tired...',
	"...can't... hear... anything...",
	'...Blip... is that you...?',
	'...cold... so cold...',
	'...hold on... Blip...',
	'...what... happened...?',
	'...everything... went... grey...',
	"...I can't... remember... the tune...",
	'...hum it... for me...?',
	'...was that... thunder...?',
	"...something... went over... so big...",
	'...the leaves... are falling...',
	"...I was... singing... a moment ago...",
	"...why won't... my voice... come...?",
	'...is it... night already...?',
	"...the birds... they've stopped...",
	'...I just... need... a little rest...',
	'...my beat... I can\'t... find it...',
	'...one... two... one...',
	"...don't... worry... about me...",
	'...you\'re... still... bright...',
	'...is anyone... still... playing...?',
	'...the lifts... have stopped...',
	"...it's like... a held breath...",
	'...shh... listen... nothing...',
	'...I can feel... something... in you...',
	'...go... find... the others...',
	'...the bridges... creak... so loud now...',
	"...who's... there...?",
	'...it took... the music... it took it...',
	"...I'm... fading... aren't I...?",
	'...remember... how it went...?',
	'...the sky... it was... so dark...',
	'...sit... with me... a while...',
	"...don't let... the beat... stop...",
	'...tell my family... I tried...',
	"...it's... all... so far away...",
]

/**
 * A few fading lines for someone, from a deck of `FADING` shuffled once and
 * dealt round, shuffled again when it runs out: no one says the same thing
 * twice, and those dealt one after the other say different things.
 */
/** A number from a string, the same each time: for choosing for someone by their id. */
function hashOf(text: string) {
	let h = 7
	for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0
	return h
}

let fadingDeck: string[] = []
function dealFading(n = 3) {
	const lines: string[] = []
	while (lines.length < n) {
		if (!fadingDeck.length) {
			fadingDeck = [...FADING]
			for (let i = fadingDeck.length - 1; i > 0; i--) {
				const j = Math.floor(Math.random() * (i + 1))
				;[fadingDeck[i], fadingDeck[j]] = [fadingDeck[j], fadingDeck[i]]
			}
		}
		const line = fadingDeck.pop()!
		if (!lines.includes(line)) lines.push(line)
	}
	return lines
}

/** A little quaver, floating up off a tune. */
const TUNE_NOTE = ['..#.', '..##', '..#.#', '..#..', '###.', '###.']

// --- What they do ---------------------------------------------------------------

export function resident(world: ResidentWorld, id: string, r: Resident) {
	const bodies = bodiesOf(r)
	const body = sprite((g) => paintBody(g, r))
	const over = sprite((g) => paintOver(g, r))
	// Fading, greyed
	const greyBody = greyed(body)
	const greyOver = greyed(over)
	const greyColour = drainedHex(r.colour)
	const fading = r.fading ?? dealFading(2 + Math.floor(Math.random() * 2))
	/** Lying where it was, the music gone. */
	let fallen = false
	const shades = !!r.wear?.includes('sunglasses')
	/** Fallen, some lie on their backs (not those the story talks to, nor twins, nor those up a ladder). */
	const onBack = !r.name && r.note !== 'twins' && r.doing.what !== 'climb' && hashOf(id) % 5 < 2
	// Drawn each paint, facing left, then turned round if it's facing right
	const scratch = sprite(() => {})
	const sg = scratch.getContext('2d')!
	const pl = world.player
	const doing = r.doing
	let x = r.x
	let y = r.y
	let facing: number = r.facing ?? -1
	let turning = 0
	let blink = 0
	let nextBlink = 60 + Math.floor(Math.random() * 200)
	// Walking or climbing: which way, how far it's gone, and how long it's stopped
	let going = 1
	let moved = 0
	let stopped = 0
	/** Walking: where it's stopping next, if not at the end it's going to (somewhere clear, someone stood at the end). */
	let goal: number | null = null
	/** On its feet going somewhere, this tick. */
	let walking = false
	const commuter =
		doing.what === 'commute' ? commute(doing.lift, doing, doing.start, { speed: PACE.walk, rest: PACE.stop }, (cx, cy, dir, lo, hi) => clearOf(id, cx, cy, dir, lo, hi)) : null
	if (commuter) {
		x = commuter.x
		y = commuter.y
	}
	crowd.set(id, () => ({ x, y }))
	const tune: { x: number; y: number; age: number; drift: number }[] = []
	let lastCount = -1
	let t = Math.floor(Math.random() * 1000)
	/** Its own, so it shakes in the quake not quite as the rest do. */
	const seed = hashOf(id) % 100

	const head = () => ({ x: x - facing * 2, y: y - (fallen ? bodies[0].leg - 3 : 0) - (bodies[0].s < 1 ? 38 : 52) - (r.wear?.some((w) => w === 'tophat') ? 4 : 0) })
	const speaker = r.says ? world.say(id, r.says, head) : null
	if (speaker) world.voices?.push({ name: r.name, at: () => ({ x, y }), speaker, portrait: () => (fallen ? composeFallen() : compose(), scratch) })

	/** The music gone: down where it is, done going about, and what it says now. */
	function fall() {
		fallen = true
		tune.length = 0
		if (doing.what === 'climb') y = Math.abs(y - doing.top) < Math.abs(y - doing.bottom) ? doing.top : doing.bottom
		if (commuter) {
			commuter.settle()
			x = commuter.x
			y = commuter.y
		}
		walking = false
		speaker?.setLines(fading)
	}

	function onEnterFrame() {
		t++
		if (ruin.on) {
			if (!fallen) fall()
			// Slow, heavy blinks
			if (--nextBlink <= 0) {
				blink = 40
				nextBlink = 200 + Math.floor(Math.random() * 300)
			}
			blink = Math.max(0, blink - 1)
			return
		}
		const beat = world.beat()
		// Blinking now and then
		if (--nextBlink <= 0) {
			blink = 6
			nextBlink = 120 + Math.floor(Math.random() * 260)
		}
		blink = Math.max(0, blink - 1)
		const near = Math.abs(pl.x - x) < PACE.turn.x && Math.abs(pl.y - y) < PACE.turn.y
		// The ground shaking: stood still (or holding on to its ladder) where it is, bracing
		// (in a lift, it goes on with it)
		const bracing = ruin.quake > BRACE && !commuter
		if (bracing) {
			// Nothing
		} else if (doing.what === 'walk') {
			if (stopped > 0) {
				stopped--
				// Off again, to its far end
				if (stopped === 0) going = x - doing.from < doing.to - x ? 1 : -1
			} else {
				x += going * PACE.walk
				moved += PACE.walk
				facing = going
				const end = goal ?? (going > 0 ? doing.to : doing.from)
				if ((x - end) * going >= 0) {
					x = end
					// Someone stood there already: on a bit further, to somewhere clear, and stop there
					const spot = clearOf(id, x, y, going, doing.from, doing.to)
					if (Math.abs(spot - x) > 0.5) {
						goal = spot
						going = spot > x ? 1 : -1
					} else {
						goal = null
						stopped = PACE.stop[0] + Math.floor(Math.random() * (PACE.stop[1] - PACE.stop[0]))
					}
				}
			}
		} else if (doing.what === 'climb') {
			if (stopped > 0) {
				stopped--
				if (stopped === 0) going = -going
			} else {
				y += going * PACE.climb
				moved += PACE.climb
				const end = going > 0 ? doing.bottom : doing.top
				if ((y - end) * going >= 0) {
					y = end
					stopped = PACE.stop[0] + Math.floor(Math.random() * (PACE.stop[1] - PACE.stop[0]))
				}
			}
		} else if (commuter) {
			commuter.update()
			x = commuter.x
			y = commuter.y
			if (commuter.moving) {
				moved += PACE.walk
				facing = commuter.facing
			}
		}
		walking = commuter ? commuter.moving : doing.what === 'walk' && stopped === 0 && !bracing
		// Stood still, it turns to Blip as he comes by, a moment after he's passed it
		const still = !walking && !(doing.what === 'climb' && stopped === 0)
		if (still && near) {
			const want = pl.x > x + 10 ? 1 : pl.x < x - 10 ? -1 : facing
			turning = want === facing ? 0 : turning + 1
			if (turning > 10) {
				facing = want
				turning = 0
			}
		}
		// A tune: a note up off it on every other beat
		if (doing.what === 'play' && beat.count !== lastCount && !bracing) {
			lastCount = beat.count
			if (beat.count % 2 === 0) tune.push({ x: 0, y: 0, age: 0, drift: Math.random() * Math.PI * 2 })
		}
		for (const n of tune) {
			n.age++
			n.y -= 0.35
			n.x = Math.sin(n.age * 0.06 + n.drift) * 4
		}
		while (tune.length && tune[0].age > 110) tune.shift()
	}

	/** Its feet in its sprite, as it's facing. */
	const feetX = () => (facing < 0 ? FX : SW - 1 - FX)

	/** Fading: sat slumped on the ground, its legs out in front of it, its eyes heavy, all its colour going. */
	/** Fallen, sat slumped (or on its back), into its scratch sprite, facing left. */
	function composeFallen() {
		const drop = onBack ? 0 : bodies[0].leg - 3
		sg.clearRect(0, 0, SW, SH)
		sg.fillStyle = greyColour
		if (!onBack)
			for (const b of bodies) {
				const hipY = FY - b.leg + drop
				b.hips.forEach((hx, i) => {
					const fx = hx - 6 - (i === 0 ? 0 : 1)
					drawLine(sg, hx, hipY, fx, FY - 1, 2)
					sg.fillRect(fx - 1, FY - 3, 2, 3)
				})
			}
		sg.drawImage(greyBody, 0, drop)
		for (const b of bodies) {
			const e = eyesOf(b)
			const shut = blink > 0
			sg.fillStyle = PAPER
			if (shut || r.wear?.includes('sunglasses')) {
				if (!r.wear?.includes('sunglasses')) {
					sg.fillRect(Math.round(e.big.x - e.big.r + 1), Math.round(e.big.y + drop + 1), Math.round(e.big.r * 2 - 1), 1)
					sg.fillRect(e.small.x, Math.round(e.big.y + drop + 1), e.small.w, 1)
				}
				continue
			}
			// Half shut, looking down (on its back, up at the sky)
			fillEllipse(sg, e.big.x, e.big.y + drop, e.big.r, e.big.r, (_, yy) => yy >= e.big.y + drop - 0.5)
			sg.fillRect(e.small.x, e.small.y + drop + Math.ceil(e.small.h / 2), e.small.w, Math.floor(e.small.h / 2))
			sg.fillStyle = INK
			const look = onBack ? -2 : 0
			sg.fillRect(Math.round(e.big.x - 1.5 + look), Math.round(e.big.y + drop + 2), 2, 2)
			sg.fillRect(Math.round(e.small.x + e.small.w / 2 - 1 + look), Math.round(e.small.y + drop + e.small.h - 2), 2, 2)
		}
		sg.drawImage(greyOver, 0, drop)
	}

	function drawFallen(ctx: Ctx) {
		composeFallen()
		ctx.save()
		if (facing > 0) {
			ctx.translate(SW, 0)
			ctx.scale(-1, 1)
		}
		if (onBack) {
			// Turned a quarter round, onto its back: its face up at the sky, its stem along the ground
			// behind it, its body's round on the ground, and its legs up in the air in front
			const b = bodies[0]
			const cy = AIR + FY - b.rx + 1
			ctx.save()
			ctx.translate(Math.round(b.cx), Math.round(cy))
			ctx.rotate(Math.PI / 2)
			ctx.drawImage(scratch, -Math.round(b.cx), -Math.round(b.cy))
			ctx.restore()
			ctx.fillStyle = greyColour
			const lx = Math.round(b.cx - b.ry + 2)
			const wiggle = Math.round(Math.sin(t * 0.05) * 0.6)
			drawLine(ctx, lx, Math.round(cy - 3), lx - 5, Math.round(cy - 9 + wiggle), 2)
			drawLine(ctx, lx, Math.round(cy + 3), lx - 6, Math.round(cy - 2 - wiggle), 2)
		} else ctx.drawImage(scratch, 0, AIR)
		ctx.restore()
	}

	/** It, as it is just now, facing left, into its scratch sprite. */
	function compose() {
		const beat = world.beat()
		const onLadder = doing.what === 'climb' && stopped === 0
		// Up on a hop; down a pixel on the beat, nodding; sat down, its body on the edge
		let lift = 0
		let drop = 0
		if (doing.what === 'hop') lift = Math.round(Math.sin(Math.PI * beat.phase) * 5)
		else if (walking) drop = Math.floor(moved / 4) % 2
		else if (!onLadder && beat.phase < 0.18) drop = 1
		const sitting = doing.what === 'sit'
		if (sitting) drop += bodies[0].leg - 2

		sg.clearRect(0, 0, SW, SH)
		// Its legs, behind it, its own colour
		sg.fillStyle = r.colour
		for (const b of bodies) {
			const hipY = FY - b.leg + drop - lift
			b.hips.forEach((hx, i) => {
				const front = i === 0
				let fx = hx
				let fy = FY - lift
				if (sitting) {
					// Hanging over the edge, swinging, one then the other
					const swing = Math.round(Math.sin(t * 0.07 + (front ? 0 : 2)) * 2)
					fx = hx - 2 + swing
					fy = hipY + b.leg + 1
				} else if (onLadder) {
					// A foot up on the rung above, then the other
					const up = Math.floor(moved / 8) % 2 === (front ? 0 : 1)
					fx = front ? hx + 3 : hx - 3
					fy = FY - (up ? 5 : 0)
				} else if (walking) {
					const a = moved / 3 + (front ? 0 : Math.PI)
					fx = Math.round(hx - Math.sin(a) * 3)
					fy = FY - Math.max(0, Math.round(Math.cos(a) * 2))
				} else if (lift > 1) {
					// Tucked up in a hop
					fx = front ? hx - 1 : hx + 1
					fy = FY - lift - 1
				}
				drawLine(sg, hx, hipY, fx, fy - 1, 2)
				sg.fillRect(fx - 2, fy - 1, 3, 1)
			})
		}
		sg.drawImage(body, 0, drop - lift)
		// Eyes, looking at Blip; in the quake, darting about
		const scared = ruin.quake > BRACE
		const lx = scared ? Math.round(Math.sin(t * 0.21 + seed)) : Math.abs(pl.x - x) < 12 ? 0 : Math.sign(pl.x - x) === facing ? -1 : 1
		const ly = scared ? -1 : Math.max(-2, Math.min(2, Math.round((pl.y - 20 - y) / 50)))
		for (const b of bodies) {
			const e = eyesOf(b)
			const oy = drop - lift
			if (shades) continue
			if (blink > 0 && blink < 5) {
				sg.fillStyle = PAPER
				sg.fillRect(Math.round(e.big.x - e.big.r + 1), Math.round(e.big.y + oy), Math.round(e.big.r * 2 - 1), 1)
				sg.fillRect(e.small.x, Math.round(e.big.y + oy), e.small.w, 1)
				continue
			}
			sg.fillStyle = PAPER
			fillEllipse(sg, e.big.x, e.big.y + oy, e.big.r, e.big.r)
			sg.fillRect(e.small.x + 1, e.small.y + oy, e.small.w - 2, e.small.h)
			sg.fillRect(e.small.x, e.small.y + oy + 1, e.small.w, e.small.h - 2)
			sg.fillStyle = INK
			sg.fillRect(Math.round(e.big.x - 1.5 + lx), Math.round(e.big.y - 0.5 + oy + ly * b.s), 2, 2)
			sg.fillRect(Math.round(e.small.x + e.small.w / 2 - 1 + lx), Math.round(e.small.y + e.small.h / 2 - 1 + oy + Math.max(-1, Math.min(1, ly))), 2, 2)
		}
		sg.drawImage(over, 0, drop - lift)
		// What it's playing, held in front of it, bobbing with it
		if (doing.what === 'play') {
			const b = bodies[0]
			const oy = drop
			if (doing.instrument === 'lute') {
				const lx0 = Math.round(b.cx - b.rx + 2)
				const ly0 = Math.round(b.cy + 5 + oy)
				sg.fillStyle = INK
				drawLine(sg, lx0 - 2, ly0 - 1, lx0 - 12, ly0 - 12, 3)
				sg.fillStyle = '#d9a15a'
				drawLine(sg, lx0 - 3, ly0 - 2, lx0 - 11, ly0 - 11, 1)
				sg.fillStyle = INK
				fillEllipse(sg, lx0, ly0, 6, 5)
				sg.fillStyle = '#c27a34'
				fillEllipse(sg, lx0, ly0, 5, 4)
				sg.fillStyle = '#3a2614'
				sg.fillRect(lx0 - 1, ly0 - 1, 2, 2)
			} else {
				const fx0 = Math.round(b.cx - b.rx - 14)
				const fy0 = Math.round(b.cy + 3 + oy)
				sg.fillStyle = INK
				sg.fillRect(fx0 - 1, fy0 - 1, 22, 4)
				sg.fillStyle = '#d6d6de'
				sg.fillRect(fx0, fy0, 20, 2)
				sg.fillStyle = INK
				for (const h of [3, 6, 9, 12]) sg.fillRect(fx0 + h, fy0, 1, 1)
			}
		}
	}

	function draw(ctx: Ctx) {
		// Shaken by the quake, bounced off the ground (not off its ladder)
		const jolt = shaken(t, seed, !(doing.what === 'climb' && stopped === 0))
		ctx.translate(jolt.x, -jolt.y)
		if (fallen) {
			drawFallen(ctx)
			return
		}
		compose()
		// Turned round to face right
		ctx.save()
		if (facing > 0) {
			ctx.translate(SW, 0)
			ctx.scale(-1, 1)
		}
		ctx.drawImage(scratch, 0, AIR)
		ctx.restore()
		// Its tune, floating up and away
		for (const n of tune) {
			ctx.globalAlpha = Math.min(1, (110 - n.age) / 30)
			ctx.fillStyle = INK
			const nx = Math.round(feetX() - facing * 18 + n.x)
			const ny = Math.round(AIR + FY - 34 + n.y)
			TUNE_NOTE.forEach((row, j) => {
				for (let i = 0; i < row.length; i++) if (row[i] === '#') ctx.fillRect(nx + i, ny + j, 1, 1)
			})
		}
		ctx.globalAlpha = 1
	}

	return createController({
		init: () => ({
			id,
			type: 'npc',
			x: () => Math.round(x) - feetX(),
			y: () => Math.round(y) - FY - AIR,
			width: () => SW,
			height: () => SH + AIR,
		}),
		onEnterFrame,
		draw: ({ ctx }) => draw(ctx),
	})
}
