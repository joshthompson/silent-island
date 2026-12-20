import { INK, bake } from './art'
import type { Groove, Hit } from './music/music'

/**
 * Characters about the level who move to the music. Each kind says how big
 * it is, where its feet are, its frames, and which frame it's on for a
 * moment of the music (a `Groove`: how far through its move it is, how
 * long since and till the hits it moves to, and what the band's playing). The game stands each one on the ground and asks it
 * every paint, so a new character that dances is a new kind here and a line
 * in `level.ts`'s NPCS.
 */
export interface NpcKind {
	size: { w: number; h: number }
	/** Where its feet touch the ground, in its frames. */
	feet: { x: number; y: number }
	/** The top of its head when it stands up straight, facing right: where its speech bubbles point. */
	head: { x: number; y: number }
	/** Facing right, and the same mirrored to face left. */
	right: string[]
	left: string[]
	/** It makes a move every this many beats, this many beats late. */
	every: number
	offset?: number
	/**
	 * The hits it moves to, if it moves to what's played rather than to the
	 * beat: its Groove's `since` and `until` are then from the last of them
	 * and to the next.
	 */
	on?: (hit: Hit) => boolean
	/**
	 * Which of its frames to show now: for the music, and how far into
	 * greeting Blip it is, 0 to 1, as he comes near.
	 */
	frame: (g: Groove, greet: number) => number
	/** Where Blip can bounce on it, facing right: the middle and top of the spot, and how far each side it goes. */
	bounce?: { x: number; y: number; half: number }
}

// --- Pixels ----------------------------------------------------------------

type Pixels = (string | null)[][]

const blank = (w: number, h: number): Pixels => Array.from({ length: h }, () => Array<string | null>(w).fill(null))

/** Frames as images, facing right and mirrored. */
function bakeBoth(frames: Pixels[]) {
	const paint = (mirror: boolean) =>
		frames.map((px) => {
			const h = px.length
			const w = px[0].length
			return bake(w, h, (p) => {
				for (let y = 0; y < h; y++)
					for (let x = 0; x < w; x++) {
						const c = px[y][mirror ? w - 1 - x : x]
						if (c) p.fill(c)(x, y)
					}
			})
		})
	return { right: paint(false), left: paint(true) }
}

/** A 1px line, Bresenham's; `over` paints on top of what's there, or only where's empty. */
function line(px: Pixels, x0: number, y0: number, x1: number, y1: number, colour: string, over: boolean) {
	x0 = Math.round(x0)
	y0 = Math.round(y0)
	x1 = Math.round(x1)
	y1 = Math.round(y1)
	const dx = Math.abs(x1 - x0)
	const dy = -Math.abs(y1 - y0)
	const sx = x0 < x1 ? 1 : -1
	const sy = y0 < y1 ? 1 : -1
	let err = dx + dy
	for (;;) {
		const row = px[y0]
		if (row && x0 >= 0 && x0 < row.length && (over || !row[x0])) row[x0] = colour
		if (x0 === x1 && y0 === y1) return
		const e2 = 2 * err
		if (e2 >= dy) {
			err += dy
			x0 += sx
		}
		if (e2 <= dx) {
			err += dx
			y0 += sy
		}
	}
}

// --- The punk carrot --------------------------------------------------------
// A tall carrot in wayfarer shades and a smirk, a black leather jacket over
// it, one arm behind it, a studded belt, leather trousers and big boots; its
// carrot tops a bunch of leafy green stalks. It head bangs: bends forward at
// the belt onto every big drum hit, its greens flopping forward, and back up
// again. When Blip comes near it throws him the horns.
//
// Its upper half is drawn in its own coordinates, `v` across (forward +) and
// `u` up from the belt, then turned at the belt for each frame; its legs stay
// put. Each part is outlined in ink on its own, as the concept's inked.

const CARROT_SIZE = { w: 84, h: 92 }
const HIPS = { x: 26, y: 68 }
const GROUND = 91
/** How far it bends at the most, in radians, and how many frames get it there. */
const CARROT_BEND = 0.6
const CARROT_FRAMES = 12
/** Steps of its arm going up to throw the horns. */
const RAISE_FRAMES = 4

const ORANGE = '#f28c28'
const ORANGE_DARK = '#cf6414'
const ORANGE_LIGHT = '#ffb35c'
const RIDGE = '#a94f0c'
const GREEN_LIGHT = '#8fdc4c'
const GREEN = '#4fae36'
const GREEN_DARK = '#2f7d2a'
const GREEN_DEEP = '#1d5520'
const LEATHER_DARK = '#23232a'
const LEATHER = '#33333b'
const LEATHER_MID = '#45454f'
const LEATHER_HI = '#6a6a78'
const STUD = '#d4d4dc'
const LENS = '#2b3038'
const GLINT = '#8d98a8'

/** How wide the carrot is at the belt, where it bends: its bottom's a disc this round, round that. */
const WAIST = 9.5
/**
 * Half the carrot's width at height u, above the belt: a round top, a
 * little narrower down to the belt, and round underneath, a disc about the
 * point it bends at, so it looks the same however far it's bent.
 */
function headHalf(u: number) {
	if (u > 38 || u < -WAIST) return -1
	if (u > 32) return 12 * Math.sqrt(1 - ((u - 32) / 6) ** 2)
	if (u < 0) return Math.sqrt(WAIST * WAIST - u * u)
	return WAIST + 2.5 * (u / 32) ** 0.7
}
/** Its point, below the belt, between its legs: half its width at height u (negative, down from the belt). */
const tipHalf = (u: number) => (u > 0.5 || u < -20 ? -1 : 0.4 + 9 * ((u + 20) / 20) ** 0.85)
/** The tip's middle leans forward a little as it goes down. */
const tipMid = (u: number) => 1 - u * 0.06

/** Lines across the carrot, as carrots have: short, in from one side or the other. */
const RIDGES = Array.from({ length: 16 }, (_, i) => ({ u: 36 - i * 3.6, front: i % 2 === 1, length: 3 + ((i * 7) % 4) }))

/** The carrot's colour at (v, u) for a body `half` wide there: shaded round its back, lit at its front, ridged. */
function carrotColour(v: number, u: number, half: number) {
	const side = v / half
	for (const r of RIDGES) {
		if (Math.abs(u - r.u) < 0.5 && (r.front ? v > half - r.length : v < -half + r.length)) return RIDGE
	}
	return side < -0.55 ? ORANGE_DARK : side > 0.35 && side < 0.8 ? ORANGE_LIGHT : ORANGE
}

/** How far (x, y) is from a path of points. */
function fromPath(x: number, y: number, path: [number, number][]) {
	let best = Infinity
	for (let i = 0; i < path.length - 1; i++) {
		const [ax, ay] = path[i]
		const [bx, by] = path[i + 1]
		const dx = bx - ax
		const dy = by - ay
		const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
		best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy))
	}
	return best
}

/** The jacket's open front, between its two halves: wider up by the collar. */
const openBack = (u: number) => -1.5 - u * 0.12
const openFront = (u: number) => 4.5 + u * 0.16

/**
 * Its greens, as a punk's mohawk: thick leafy blades fanned up out of the
 * top of its head from back to front, tallest in the middle, jagged at
 * their edges like carrot leaves. Where each grows from, its lean back (-)
 * or forward (+), its length, and how far it curls over at its end.
 */
const GREENS = [
	{ v: -8, lean: -1.05, length: 15, curl: -0.35 },
	{ v: -6.5, lean: -0.8, length: 21, curl: -0.3 },
	{ v: -5, lean: -0.56, length: 26, curl: -0.25 },
	{ v: -3, lean: -0.34, length: 30, curl: -0.15 },
	{ v: -1, lean: -0.14, length: 32, curl: -0.05 },
	{ v: 1, lean: 0.06, length: 32, curl: 0.05 },
	{ v: 3, lean: 0.26, length: 30, curl: 0.15 },
	{ v: 5, lean: 0.48, length: 26, curl: 0.25 },
	{ v: 6.5, lean: 0.72, length: 20, curl: 0.3 },
	{ v: 8, lean: 0.98, length: 14, curl: 0.35 },
]

/** Where the top of its head is, at v across. */
const topOf = (v: number) => 32 + 6 * Math.sqrt(Math.max(0, 1 - (v / 12) ** 2)) - 1

function carrotFrame(bend: number, raise: number): Pixels {
	const { w, h } = CARROT_SIZE
	const px = blank(w, h)
	const angle = bend * CARROT_BEND
	const cos = Math.cos(angle)
	const sin = Math.sin(angle)
	/** Body coordinates to the frame's, and back. */
	const toFrame = (v: number, u: number) => ({ x: HIPS.x + v * cos + u * sin, y: HIPS.y + v * sin - u * cos })
	const upper = (x: number, y: number) => {
		const dx = x + 0.5 - HIPS.x
		const dy = y + 0.5 - HIPS.y
		return { v: dx * cos + dy * sin, u: dx * sin - dy * cos }
	}
	const lower = (x: number, y: number) => ({ v: x + 0.5 - HIPS.x, u: HIPS.y - (y + 0.5) })

	/** A part: its colour at each pixel, outlined in ink round its own edge. */
	const part = (colourAt: (x: number, y: number) => string | null) => {
		const fill = blank(w, h)
		for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) fill[y][x] = colourAt(x, y)
		for (let y = 0; y < h; y++) {
			for (let x = 0; x < w; x++) {
				if (!fill[y][x]) continue
				const edge = !fill[y - 1]?.[x] || !fill[y + 1]?.[x] || !fill[y][x - 1] || !fill[y][x + 1]
				px[y][x] = edge ? INK : fill[y][x]
			}
		}
	}
	/** Round blobs along in its body's coordinates, as one part's colours. */
	const blobs = (grid: Pixels, points: { v: number; u: number; r: number; colour: string }[]) => {
		for (const { v, u, r, colour } of points) {
			const p = toFrame(v, u)
			for (let y = Math.floor(p.y - r); y <= p.y + r; y++) {
				for (let x = Math.floor(p.x - r); x <= p.x + r; x++) {
					if (!grid[y] || x < 0 || x >= w) continue
					if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) <= r) grid[y][x] = colour
				}
			}
		}
	}

	// Its back leg, in leather trousers, and its boot
	const backLeg: [number, number][] = [
		[HIPS.x - 4, HIPS.y + 1],
		[HIPS.x - 7, HIPS.y + 12],
		[HIPS.x - 6, GROUND - 5],
	]
	const frontLeg: [number, number][] = [
		[HIPS.x + 3, HIPS.y + 1],
		[HIPS.x + 6, HIPS.y + 12],
		[HIPS.x + 8, GROUND - 5],
	]
	const leg = (path: [number, number][]) => {
		const [ax] = path[path.length - 1]
		part((x, y) => {
			const cx = x + 0.5
			const cy = y + 0.5
			// The boot: a big round toe, a thick sole, laces
			const dx = cx - ax
			const up = GROUND + 1 - cy
			const top = dx < 2 ? 7.5 : 7.5 - ((dx - 2) / 6.5) ** 2 * 4.5
			if (dx > -4.5 && dx < 8.5 && up < top) {
				if (up < 2.2) return LEATHER_MID
				if (dx > 0 && dx < 3 && Math.abs(up - 5.5) < 0.5 && Math.floor(cx) % 2 === 0) return STUD
				if (dx > 4.5 && dx < 6.5 && Math.abs(up - 4.2) < 0.6) return LEATHER_HI
				return LEATHER
			}
			const d = fromPath(cx, cy, path)
			if (d > 3.4 || cy > GROUND - 4) return null
			// A shine down the front of the leg, at the knee most
			const knee = Math.hypot(cx - path[1][0] - 1.5, cy - path[1][1])
			return knee < 1.4 ? LEATHER_HI : LEATHER
		})
	}
	leg(backLeg)

	// Its far arm, behind it, in its shadow: its elbow out past its back and
	// its hand on its far hip; or up past its face, behind it, throwing the
	// horns, its first and little fingers up
	const lerp = (a: [number, number], b: [number, number]): [number, number] => [
		a[0] + (b[0] - a[0]) * raise,
		a[1] + (b[1] - a[1]) * raise,
	]
	const hand = lerp([-5, 4.5], [21, 28])
	const backArm: [number, number][] = [lerp([-4, 19], [-1, 20]), lerp([-12.5, 11], [16, 20]), hand]
	part((x, y) => {
		const { v, u } = upper(x, y)
		const hv = v - hand[0]
		const hu = u - hand[1]
		if (raise > 0.6) {
			// The fist, and two fingers up out of it
			if (Math.abs(hv) <= 3.5 && hu >= -2.5 && hu <= 2.5) return ORANGE
			if (hu > 2.5 && hu <= 7 && ((hv >= -3.5 && hv <= -1.1) || (hv >= 1.1 && hv <= 3.5))) return ORANGE
		}
		return fromPath(v, u, backArm) <= 2.5 ? LEATHER_DARK : null
	})

	// The carrot, from the belt up (and a little below, behind the belt, so
	// there's no gap at its back as it bends)
	part((x, y) => {
		const { v, u } = upper(x, y)
		const half = headHalf(u)
		if (half < 0 || Math.abs(v) > half) return null
		return carrotColour(v, u, half)
	})

	// The jacket, open down its front, round its shoulders
	part((x, y) => {
		const { v, u } = upper(x, y)
		if (u < 2.5 || u > 23.2) return null
		let half = headHalf(Math.min(u, 19)) + 1.8
		if (u > 19) half *= Math.sqrt(Math.max(0, 1 - ((u - 19) / 4.3) ** 2))
		if (Math.abs(v) > half) return null
		if (v > openBack(u) && v < openFront(u)) return null
		// A sheen on its shoulders and down its front, a zip on a pocket
		if (u > 16.5 && u < 18.5 && v < openBack(u) - 2.5) return LEATHER_HI
		if (v > openFront(u) + 1.8 && v < openFront(u) + 3 && u < 15) return LEATHER_MID
		if (Math.abs(u - 8) < 0.5 && v > -7 && v < -3) return LEATHER_HI
		return LEATHER
	})
	// Its collar: lapels turned back either side of the open front
	part((x, y) => {
		const { v, u } = upper(x, y)
		if (u < 12.5 || u > 22.5) return null
		const flap = (u - 12.5) * 0.45
		if (v >= openFront(u) - 0.5 && v <= openFront(u) + flap) return LEATHER_MID
		if (v <= openBack(u) + 0.5 && v >= openBack(u) - flap) return LEATHER_MID
		return null
	})
	leg(frontLeg)

	// Its point, between its legs
	part((x, y) => {
		const { v, u } = lower(x, y)
		const half = tipHalf(u)
		const across = v - tipMid(u)
		if (half < 0 || Math.abs(across) > half) return null
		return carrotColour(across, u, half)
	})

	// The studded belt, its buckle at the front, its end hanging loose
	const strap: [number, number][] = [
		[HIPS.x + 9, HIPS.y + 1],
		[HIPS.x + 14, HIPS.y + 10],
	]
	part((x, y) => {
		const cx = x + 0.5
		const cy = y + 0.5
		const band = cy > HIPS.y - 1.5 && cy < HIPS.y + 2.5 && cx > HIPS.x - 11 && cx < HIPS.x + 11.5
		const end = fromPath(cx, cy, strap) < 1.6
		if (!band && !end) return null
		return (x + y) % 3 === 0 ? STUD : LEATHER
	})
	part((x, y) => {
		const cx = x + 0.5 - HIPS.x
		const cy = y + 0.5 - HIPS.y
		if (cx < 3 || cx > 8 || cy < -2.5 || cy > 3.5) return null
		return cx > 4 && cx < 7 && cy > -1.5 && cy < 2.5 ? LEATHER : STUD
	})

	// Its near arm, in front of it: down its back, its elbow out behind,
	// its fist on its hip
	const fist: [number, number] = [-6, 4.5]
	const frontArm: [number, number][] = [[-4.5, 20.5], [-11.5, 12.5], fist]
	part((x, y) => {
		const { v, u } = upper(x, y)
		if (Math.hypot(v - fist[0], u - fist[1]) < 2.6) return ORANGE
		const d = fromPath(v, u, frontArm)
		if (d > 2.6) return null
		return d < 0.9 ? LEATHER_HI : LEATHER
	})

	// Its face: wayfarer shades, a glint across each lens, their arm back
	// over its ear; and a smirk
	for (let y = 0; y < h; y++) {
		for (let x = 0; x < w; x++) {
			const { v, u } = upper(x, y)
			for (const [v0, v1] of [
				[-2, 4.5],
				[5.5, 13],
			]) {
				if (v < v0 || v > v1 || u < 28.3 || u > 33.6) continue
				// The corners at the bottom rounded off
				if (u < 29.2 && (v < v0 + 0.8 || v > v1 - 0.8)) continue
				const inside = v > v0 + 1 && v < v1 - 1 && u > 29.3 && u < 32.4
				px[y][x] = !inside ? INK : Math.abs(v - v0 - 1.5 - (u - 29.3) * 0.9) < 0.6 ? GLINT : LENS
			}
			if (v > 4.5 && v < 5.5 && u > 31.8 && u < 33.6) px[y][x] = INK
			if (v > -12 && v < -2 && u > 32 && u < 33.2 && headHalf(u) > Math.abs(v)) px[y][x] = INK
			if (v > 3.3 && v < 10 && Math.abs(u - (23.8 + ((v - 7.2) / 3) ** 2 * 1.3)) < 0.6) px[y][x] = INK
		}
	}

	// Its greens: the blades from the outside in, so the tall middle ones are
	// in front, each inked, a darker stem up its middle. They flop forward
	// as it bangs, the more towards their ends
	const flop = bend * 1
	const order = [...GREENS.keys()].sort((a, b) => Math.abs(GREENS[b].lean) - Math.abs(GREENS[a].lean))
	for (const i of order) {
		const g = GREENS[i]
		const colour = Math.abs(g.lean) > 0.7 ? GREEN_DARK : i % 2 ? GREEN_LIGHT : GREEN
		const blade: { v: number; u: number; r: number; colour: string }[] = []
		const stem: { v: number; u: number; r: number; colour: string }[] = []
		let v = g.v * 0.7
		let u = topOf(g.v) - 2
		for (let l = 0; l <= g.length; l += 0.5) {
			const s = l / g.length
			// Thick at the root, a point at the end, its edges in leafy jags
			const jag = s > 0.2 ? 1 + 0.32 * ((l / 2.6 + i * 0.4) % 1) : 1
			blade.push({ v, u, r: Math.max(0.7, (3.6 - 2.8 * s) * jag), colour })
			if (s > 0.12 && s < 0.85) stem.push({ v, u, r: 0.55, colour: GREEN_DEEP })
			const a = g.lean + g.curl * s * s + flop * s ** 1.3
			v += Math.sin(a) * 0.5
			u += Math.cos(a) * 0.5
		}
		const grid = blank(w, h)
		blobs(grid, blade)
		blobs(grid, stem)
		part((x, y) => grid[y][x])
	}
	return px
}

/** Every bend, for each step of its arm going up: frame `raise * CARROT_FRAMES + bend`. */
const carrotFrames = bakeBoth(
	Array.from({ length: CARROT_FRAMES * RAISE_FRAMES }, (_, i) =>
		carrotFrame((i % CARROT_FRAMES) / (CARROT_FRAMES - 1), Math.floor(i / CARROT_FRAMES) / (RAISE_FRAMES - 1)),
	),
)

/**
 * Head down on a hit, held a moment, back up slowly over half a beat; and
 * thrown down again just before the next, if there's one coming. Nothing
 * to bang to, it stands up straight. `since` and `until` are in beats.
 */
function headBang(since: number, until: number) {
	const t = clamp01((since - 0.06) / 0.5)
	const up = 1 - t * t * (3 - 2 * t)
	const down = until < 0.2 ? ((0.2 - until) / 0.2) ** 2 : 0
	return Math.max(up, down)
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

export const NPC_KINDS: Record<'carrot', NpcKind> = {
	carrot: {
		size: CARROT_SIZE,
		feet: { x: HIPS.x, y: GROUND + 1 },
		head: { x: HIPS.x + 1, y: 2 },
		...carrotFrames,
		every: 1,
		// Only the drums' big hits: kicks, snares on the beat, claps
		on: (hit) => hit.part === 'drums' && hit.accent,
		frame: (g, greet) =>
			Math.round(greet * (RAISE_FRAMES - 1)) * CARROT_FRAMES + Math.round(headBang(g.since, g.until) * (CARROT_FRAMES - 1)),
		// The top of its head, in among its greens
		bounce: { x: HIPS.x + 1, y: HIPS.y - 46, half: 12 },
	},
}

/** Every NPC frame, for the Scene to load up front. */
export const NPC_IMAGES = Object.values(NPC_KINDS).flatMap((k) => [...k.right, ...k.left])
