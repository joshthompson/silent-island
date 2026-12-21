/**
 * DEMO: the gold cape, and organ pipes to fly through in it, at the end of
 * the demos.
 *
 * The gold cape floats over the ground, its hem rippling. Put on, his own
 * cape goes gold, and he can jump in the air as often as he likes, flapping,
 * for as long as the rainbow plectrum's power lasts. It's back once that's
 * worn off, for another go.
 *
 * Organ pipes stand up out of a pit and hang down from the organ's case over
 * it, a gap between each pair, never at the same height twice: fly through,
 * as in Flappy Bird. Each pair toots its note as he gets through. Bump into
 * one and it stops him; fall and he's back where he took off.
 */
import { createController } from 'scoopjs'
import * as art from '../art'
import { wy } from '../level'
import * as music from '../music/music'
import type { DemoWorld } from '.'

/** The ground's top along the strip, as the other demos have it. */
const GY = wy(300)

const STEEL = { base: '#c9cbd2', light: '#eceef3', dark: '#8d9099', deep: '#5d6068' }
const WOOD = { base: '#a3693a', light: '#c48a4e', dark: '#7b4a26' }

function fill(ctx: CanvasRenderingContext2D, colour: string, x: number, y: number, w: number, h: number) {
	ctx.fillStyle = colour
	ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

// --- The gold cape ----------------------------------------------------------------------

/** How near Blip's middle has to come to pick it up, and how it bobs. */
const CAPE_REACH = 18
const CAPE_SIZE = { w: 16, h: 16 }

/** The gold cape, floating at (x, y), its middle: picked up, the power; back once that's worn off. */
export function goldCape(world: DemoWorld, x: number, y: number) {
	let taken = false
	let back = 0
	const bob = () => Math.sin(world.tick() * 0.08) * 2.5
	return createController({
		init: () => ({
			id: `demo-gold-cape-${x}`,
			type: 'token',
			x: () => x - CAPE_SIZE.w / 2 - 3,
			y: () => Math.round(y - CAPE_SIZE.h / 2 + bob()) - 3,
			width: () => CAPE_SIZE.w + 6,
			height: () => CAPE_SIZE.h + 6,
		}),
		onEnterFrame: () => {
			const pl = world.player
			if (taken) {
				if (pl.flight === 0) {
					taken = false
					back = 12
				}
				return
			}
			if (back > 0) back--
			if (Math.hypot(pl.x - x, pl.y - 16 - (y + bob())) < CAPE_REACH) {
				taken = true
				world.goldCape()
			}
		},
		draw: ({ ctx }) => {
			if (taken) return
			const t = world.tick()
			// Popping back in: drawn growing from its collar
			const k = 1 - back / 12
			ctx.save()
			ctx.translate(3 + CAPE_SIZE.w / 2, 3)
			ctx.scale(k, k)
			ctx.translate(-CAPE_SIZE.w / 2, 0)
			drawCape(ctx, t)
			ctx.restore()
		},
	})
}

/**
 * A little cape, its collar at the top: a gold band to tie it on, and the
 * cloth hanging from it, widening, its hem rippling; ink round it, a glint
 * running down it now and then.
 */
function drawCape(ctx: CanvasRenderingContext2D, t: number) {
	const rows = 13
	const span = (row: number) => {
		const half = 3 + row * 0.38
		const sway = Math.round(Math.sin(t * 0.09 + row * 0.45) * (row / rows) * 1.6)
		return { x0: Math.round(8 - half) + sway, x1: Math.round(8 + half) + sway }
	}
	// Ink round it, a pixel out
	for (let row = 0; row < rows; row++) {
		const { x0, x1 } = span(row)
		fill(ctx, art.INK, x0 - 1, row + 2, x1 - x0 + 2, row === rows - 1 ? 2 : 1)
	}
	fill(ctx, art.INK, 3, 0, 10, 4)
	// The cloth, a fold down it darker, and a glint running down it
	const glint = Math.floor(t / 3) % 60
	for (let row = 0; row < rows; row++) {
		const { x0, x1 } = span(row)
		fill(ctx, art.GOLD, x0, row + 2, x1 - x0, 1)
		fill(ctx, art.GOLD_DARK, Math.round((x0 + x1) / 2) + 1, row + 2, 1, 1)
		if (row === glint || row === glint - 1) fill(ctx, art.GOLD_LIGHT, x0, row + 2, x1 - x0, 1)
	}
	// Its collar
	fill(ctx, art.GOLD_LIGHT, 4, 1, 8, 2)
	fill(ctx, art.GOLD_DARK, 4, 2, 8, 1)
}

// --- Organ pipes -----------------------------------------------------------------------------

/** A run of organ pipes over a pit: where each pair's gap is, its middle up from the ground. */
export interface OrganPipes {
	/** How wide the pit is. */
	w: number
	/** How far in the first pair is, and how far apart the pairs are. */
	first: number
	every: number
	/** Each pair's gap's middle, up from the ground, and how tall the gaps are. */
	gaps: number[]
	gap: number
	/** The notes they toot, in turn. */
	notes: string[]
}

/** How wide a pipe is, and its rim. The organ's case over the pit: its underside, up from the ground, and how deep. How far down the pipes go. */
const PIPE = { w: 26, rim: 3, rimH: 8 }
const CASE = { under: 228, deep: 40 }
const PIPE_FOOT = GY + 280

/**
 * Organ pipes over a pit from x: the organ's case over all of it, pipes
 * hanging from it and standing up out of the pit, a gap between each pair;
 * solid, to fly through.
 */
export function organPipes(world: DemoWorld, id: string, x: number, o: OrganPipes) {
	const caseTop = GY - CASE.under - CASE.deep
	world.addBlock(x, o.w, caseTop, CASE.deep, false)
	const pairs = o.gaps.map((up, i) => {
		const px = x + o.first + i * o.every
		const top = GY - up - o.gap / 2
		const bottom = GY - up + o.gap / 2
		world.addBlock(px, PIPE.w, caseTop + CASE.deep, top - caseTop - CASE.deep, false)
		world.addBlock(px, PIPE.w, bottom, PIPE_FOOT - bottom, false)
		return { x: px, top, bottom, note: o.notes[i % o.notes.length], tooted: 0 }
	})
	const box = { x: x - 8, y: caseTop - 4, w: o.w + 16, h: PIPE_FOOT - caseTop + 4 }
	return createController({
		init: () => ({ id: `demo-${id}`, type: 'platform', x: () => box.x, y: () => box.y, width: () => box.w, height: () => box.h }),
		onEnterFrame: () => {
			// Through a gap, between its pipes: its note
			const pl = world.player
			for (const p of pairs) {
				if (p.tooted > 0) p.tooted--
				const inside = pl.x > p.x && pl.x < p.x + PIPE.w && pl.y < p.bottom + 4 && pl.y > p.top
				if (inside && p.tooted === 0) {
					music.playNote('whistle', p.note, 0.13, 0.45)
					p.tooted = 40
				} else if (inside) p.tooted = Math.max(p.tooted, 30)
			}
		},
		draw: ({ ctx }) => {
			const ox = box.x
			const oy = box.y
			const t = world.tick()
			for (const p of pairs) {
				const sing = p.tooted > 0 ? p.tooted / 40 : 0
				drawPipe(ctx, p.x - ox, caseTop + CASE.deep - oy, p.top - oy, 'down', sing, t)
				drawPipe(ctx, p.x - ox, p.bottom - oy, PIPE_FOOT - oy, 'up', sing, t)
			}
			// The organ's case over them: a wooden beam, a gold band along it
			const cx = x - ox
			const cy = caseTop - oy
			fill(ctx, art.INK, cx - 4, cy, o.w + 8, CASE.deep)
			fill(ctx, WOOD.base, cx - 3, cy + 1, o.w + 6, CASE.deep - 2)
			fill(ctx, WOOD.light, cx - 3, cy + 1, o.w + 6, 2)
			fill(ctx, WOOD.dark, cx - 3, cy + CASE.deep - 4, o.w + 6, 2)
			fill(ctx, art.GOLD, cx - 3, cy + CASE.deep - 10, o.w + 6, 2)
			for (let i = 4; i < o.w; i += 24) fill(ctx, art.GOLD_DARK, cx + i, cy + 8, 4, 4)
		},
	})
}

/**
 * An organ pipe from y0 down to y1, its open end at the gap: `up`, standing
 * up out of the pit, its end at the top; `down`, hanging from the case, its
 * end at the bottom. Tin, shaded round, a rim round its end and its mouth,
 * the slit it speaks from, just back from it; shivering as it sings.
 */
function drawPipe(ctx: CanvasRenderingContext2D, x: number, y0: number, y1: number, end: 'up' | 'down', sing: number, t: number) {
	const w = PIPE.w
	const h = y1 - y0
	if (h <= 0) return
	const shiver = sing > 0 ? Math.round(Math.sin(t * 1.7) * sing) : 0
	x += shiver
	fill(ctx, art.INK, x, y0, w, h)
	fill(ctx, STEEL.base, x + 1, y0, w - 2, h)
	fill(ctx, STEEL.light, x + 4, y0, 3, h)
	fill(ctx, STEEL.dark, x + w - 6, y0, 3, h)
	fill(ctx, STEEL.deep, x + w - 3, y0, 2, h)
	// The rim round its end, wider than it
	const ry = end === 'up' ? y0 : y1 - PIPE.rimH
	const { rim, rimH } = PIPE
	fill(ctx, art.INK, x - rim, ry, w + rim * 2, rimH)
	fill(ctx, STEEL.base, x - rim + 1, ry + 1, w + rim * 2 - 2, rimH - 2)
	fill(ctx, STEEL.light, x - rim + 1, ry + 1, w + rim * 2 - 2, 1)
	fill(ctx, STEEL.dark, x - rim + 1, ry + rimH - 2, w + rim * 2 - 2, 1)
	// Its mouth: a dark slit with a lip over it, back from the end
	const my = end === 'up' ? y0 + rimH + 14 : y1 - rimH - 22
	fill(ctx, art.INK, x + 7, my, w - 14, 8)
	fill(ctx, STEEL.deep, x + 8, my + 1, w - 16, 3 + (sing > 0.5 ? 2 : 0))
	fill(ctx, STEEL.light, x + 8, my + 5, w - 16, 2)
}
