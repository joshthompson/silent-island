/**
 * Knocking the mimes about: slide into one fast and it may not see him
 * coming in time: its feet go out from under it, and it goes down like a
 * rag doll, a moment, and then picks itself up, deliberately; mostly, and
 * always if he's slow, it plants its feet wide and steps over Blip a foot at
 * a time. Up on its hands, it may hop up off them over him, or not. Slam down on one's
 * head and it crumples in a heap, picks itself up, and sways there, dazed,
 * stars going round its head: 10 s in all. Knocked down or stunned, a mime can't touch Blip; nor
 * can it go for him sliding, low, under its hands, or slamming down on it.
 */
import * as art from '../art'
import * as music from '../music/music'
import type { DemoPlayer, DemoWorld } from '.'

/** Below this, Blip sliding can never trip a mime up: it just gets over him. */
export const TRIP_SPEED = 2.3
/** The chance a mime's tripped: none sliding at `slow`, growing steeply to `most` at `fast`; otherwise it sees him coming and gets over him. */
const TRIP_CHANCE = { slow: 2.8, fast: 5, most: 0.8, steep: 1.6 }
/** How near a mime's middle, across, Blip sliding at it: it sees him coming, and makes up its mind; trips it; starts it getting over him. */
const NEAR = { see: 110, trip: 22, over: 100 }
/** Tripped: down, a rag doll, only this long, in ticks; then getting back up, deliberately, this long. */
export const TRIPPED = { ticks: 70, up: 120 }
/** Slammed on the head: stunned 10 s in all; crumpled in a heap first, then getting up, swaying, dazed; and coming round at the end. */
export const STUNNED = { ticks: 600, crumpled: 60, up: 120, round: 24 }
/**
 * Getting over Blip: how near a foot (past his half) he has to be for it to
 * come up, and nearer still the faster he's going, so it's up in time; how
 * quick a foot comes up and down; how quick the feet go out wide, and back
 * together; and how long, at most, it's at it.
 */
export const GET_OVER = { near: 4, lead: 2.5, ease: 0.3, spread: 0.2, most: 150 }
/** Tripped: how hard its feet are swept on, and up, one harder than the other; and its top the other way; or, up on its hands, its legs, up there. Slammed: its head driven down; its body; its knees buckling forward. */
export const KICK = { feet: 5, up: 1.5, top: 1.4, legs: 4.5, head: 5, body: 2.5, knees: 2.5, uneven: 0.25 }
/** Blip, bounced back up off a head. */
const BOUNCE = -5.5
/** Blip's half, across. */
const BLIP_HALF = 13

/** Blip sliding along the ground. */
export const sliding = (pl: DemoPlayer) => pl.pose === 'slide' && pl.platform !== null && !pl.held
/** Blip sliding along the ground, under its hands, or slamming down on it: no going for him. */
export const slippery = (pl: DemoPlayer) => sliding(pl) || pl.stomping

/** The chance Blip sliding at `speed` trips a mime up. */
const tripChance = (speed: number) => {
	const { slow, fast, most, steep } = TRIP_CHANCE
	return most * Math.min(1, Math.max(0, (speed - slow) / (fast - slow))) ** steep
}

/**
 * A mime keeping an eye out for Blip sliding along its ground at it. Seeing
 * him coming, it makes up its mind, once a slide, whether it'll get over him
 * or be caught out: the slower he is, the likelier it gets over him, and if
 * he's slowed too much by the time he gets there, it does anyway. Each call,
 * Blip at it at (x, y): 'trip', caught out, him at its feet; 'over', getting
 * over him, him coming at it or under it; nothing, if not.
 */
export function slideWatch() {
	let call: 'trip' | 'over' | undefined
	return (pl: DemoPlayer, x: number, y: number): 'trip' | 'over' | undefined => {
		const d = Math.abs(pl.x - x)
		if (!sliding(pl) || Math.abs(pl.y - y) > 10 || d > NEAR.see) {
			call = undefined
			return
		}
		const coming = Math.sign(pl.vx) === Math.sign(x - pl.x)
		const speed = Math.abs(pl.vx)
		call ??= coming && Math.random() < tripChance(speed) ? 'trip' : 'over'
		if (call === 'trip' && speed < TRIP_SPEED) call = 'over'
		if (call === 'trip') return d < NEAR.trip && (coming || d < 8) ? 'trip' : undefined
		return d <= NEAR.over && (coming || d < NEAR.trip) ? 'over' : undefined
	}
}

/** Up on its hands, the chance Blip sliding into them, at any speed, topples a mime; otherwise it hops up off them over him. */
const HANDS_TRIP = 0.55

/**
 * A mime up on its hands keeping an eye out for Blip sliding at them: it
 * can't step over him, but it might see him coming and hop up off them over
 * him, or not: made up its mind once a slide. Each call, its hands halfway
 * between at `hx`, `apart` across, its ground at `y`: 'trip', him into its
 * hands; 'hop', him under them, or about to be; nothing, if not.
 */
export function handsWatch() {
	let call: 'trip' | 'hop' | undefined
	return (pl: DemoPlayer, hx: number, apart: number, y: number): 'trip' | 'hop' | undefined => {
		const d = Math.abs(pl.x - hx)
		if (!sliding(pl) || Math.abs(pl.y - y) > 10 || d > NEAR.see) {
			call = undefined
			return
		}
		const coming = Math.sign(pl.vx) === Math.sign(hx - pl.x)
		call ??= coming && Math.random() < HANDS_TRIP ? 'trip' : 'hop'
		if (call === 'trip') return d < apart / 2 + BLIP_HALF ? 'trip' : undefined
		return d < apart / 2 + BLIP_HALF + GET_OVER.near + Math.abs(pl.vx) * GET_OVER.lead ? 'hop' : undefined
	}
}

/** Whether Blip's low on the ground at a foot at `fx`, a mime's ground at `y`: under it, or about to be, for it to come up over him. */
export const underFoot = (pl: DemoPlayer, fx: number, y: number) => !pl.held && Math.abs(pl.y - y) < 10 && Math.abs(pl.x - fx) < BLIP_HALF + GET_OVER.near + Math.abs(pl.vx) * GET_OVER.lead

/** A mime getting over Blip: how far each foot's up, 0 to 1, and how far its feet are out wide. */
export type GettingOver = { lift: { L: number; R: number }; spread: number }

/**
 * A tick of a mime getting over Blip sliding at it, a foot at a time, its
 * feet at `feet` across, its ground at `y`; `coming`, him still coming at
 * it, and `ticks` it's been at it: its feet out wide first; then whichever
 * foot he's at up off the floor, only once the other's down, and down again
 * once he's by it; and its feet back together after. Whether it's done.
 */
export function getOver(o: GettingOver, pl: DemoPlayer, feet: { L: number; R: number }, y: number, coming: boolean, ticks: number) {
	const want = { L: 0, R: 0 }
	if (o.spread > 0.85 && ticks < GET_OVER.most) {
		const at = (['L', 'R'] as const).filter((side) => underFoot(pl, feet[side], y))
		const foot = at.sort((a, b) => Math.abs(pl.x - feet[a]) - Math.abs(pl.x - feet[b]))[0]
		const other = foot === 'L' ? 'R' : 'L'
		if (foot && o.lift[other] < 0.15) want[foot] = 1
	}
	for (const side of ['L', 'R'] as const) o.lift[side] += Math.max(-GET_OVER.ease, Math.min(GET_OVER.ease, want[side] - o.lift[side]))
	const busy = (coming && ticks < GET_OVER.most) || o.lift.L > 0.01 || o.lift.R > 0.01
	o.spread += Math.max(-GET_OVER.spread, Math.min(GET_OVER.spread, (busy ? 1 : 0) - o.spread))
	return ticks > 6 && !busy && o.spread < 0.01
}

/**
 * Blip slamming down onto a head, its top at (x, y), its half across that:
 * bounced back up off it, his air jump back. Whether he was.
 */
export function slamOn(world: DemoWorld, x: number, y: number, half: number) {
	const pl = world.player
	if (!pl.stomping || pl.vy <= 0 || pl.held || Math.abs(pl.x - x) > half + BLIP_HALF - 2) return false
	if (pl.y < y - 6 || pl.y > y + pl.vy + 12) return false
	pl.y = y
	pl.vy = BOUNCE
	pl.stomping = false
	pl.jumps = 1
	pl.platform = null
	world.shake(8)
	world.dust(x, y)
	music.playNote('kick', 'C4', 0.5)
	music.playNote('bell', 'E6', 0.05, 0.15)
	return true
}

/** Tripped: thud, and dust either side. */
export function tripped(world: DemoWorld, x: number, y: number) {
	world.dust(x - 16, y)
	world.dust(x + 16, y)
	world.shake(5)
	music.playNote('kick', 'G3', 0.4)
}

/** A star: five points, ink round gold, a glint on it. */
const STAR = ['....#....', '...#w#...', '...#o#...', '###ooo###', '#oowooooo#', '.##ooo##.', '..#ooo#..', '.#oo#oo#.', '.##...##.']

/** Stars going round and round over a head, its top at (x, y) on screen; `fade` 0 to 1, fewer of them. */
export function drawStars(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, fade = 0) {
	const n = fade > 0.66 ? 1 : fade > 0.33 ? 2 : 3
	for (let i = 0; i < n; i++) {
		const a = t * 0.1 + (i * Math.PI * 2) / 3
		const sx = Math.round(x + Math.cos(a) * 20 - 4)
		const sy = Math.round(y - 10 + Math.sin(a) * 6 - 4)
		STAR.forEach((row, py) =>
			[...row].forEach((c, px) => {
				if (c === '.') return
				ctx.fillStyle = c === '#' ? art.INK : c === 'w' ? art.GOLD_LIGHT : art.GOLD
				ctx.fillRect(sx + px, sy + py, 1, 1)
			}),
		)
	}
}
