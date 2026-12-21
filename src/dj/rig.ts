// The DJ set's rig: trusses with audio leads hanging off them to swing on,
// a strobe floor, a disco ball, the club's lights, and its signs.
import { createController } from 'scoopjs'
import * as art from '../art'
import * as music from '../music/music'
import { clamp, disc, fill, GEAR, GY, moveTo, near, NEON, NEONS, piece, platform, STEEL, type DjWorld } from './kit'

const TAU = Math.PI * 2

/** Audio leads: red, white, yellow and blue, like the backs of the gear. */
const LEADS = [
	{ cable: '#c83b3b', plug: '#e8a0a0' },
	{ cable: '#e6e6e6', plug: '#c9ccd3' },
	{ cable: '#e3c23a', plug: '#f4e19a' },
	{ cable: '#3b6fc8', plug: '#9fbcf0' },
]

/** A lighting truss across from x1 to x2 at y, its towers down to the ground at each end; lights hanging off it. */
function drawTruss(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number, ground: number, lit: number) {
	const H = 10
	// The towers
	for (const tx of [x1, x2 - 10]) {
		fill(ctx, art.INK, tx - 1, y - 1, 12, ground - y + 1)
		fill(ctx, STEEL.dark, tx, y, 10, ground - y)
		ctx.fillStyle = STEEL.light
		for (let k = y; k < ground - 10; k += 10) {
			art.drawLine(ctx, tx + 1, k, tx + 8, k + 9, 1)
			ctx.fillRect(tx, k, 10, 1)
		}
		fill(ctx, art.INK, tx - 4, ground - 3, 18, 3)
	}
	// The beam: two chords, a zigzag between
	fill(ctx, art.INK, x1 - 1, y - 1, x2 - x1 + 2, H + 2)
	fill(ctx, STEEL.base, x1, y, x2 - x1, 2)
	fill(ctx, STEEL.base, x1, y + H - 2, x2 - x1, 2)
	ctx.fillStyle = STEEL.dark
	for (let k = x1; k < x2 - 6; k += 12) {
		art.drawLine(ctx, k, y + 2, k + 6, y + H - 3, 1)
		art.drawLine(ctx, k + 6, y + H - 3, k + 12, y + 2, 1)
	}
	// Cans of light along it, lit in turn
	let n = 0
	for (let k = x1 + 40; k < x2 - 40; k += 90) {
		const on = n % NEONS.length === lit % NEONS.length
		fill(ctx, art.INK, k - 5, y + H, 10, 9)
		fill(ctx, GEAR.light, k - 4, y + H, 8, 7)
		fill(ctx, on ? NEONS[n % NEONS.length] : GEAR.dark, k - 3, y + H + 6, 6, 2)
		n++
	}
}

// --- Audio leads ---------------------------------------------------------------------------

/** The leads' truss: how high over the ground, and how long each lead is. */
const LEADS_TRUSS = { up: 210, lengths: [150, 158, 158, 150] }

/**
 * A lighting truss over a wide pit, audio leads hanging off it: jump and
 * catch one with your flag, swing (pushing the way you're going), and jump
 * to the next.
 */
export function audioLeads(world: DjWorld, x0: number, w: number) {
	const y = GY - LEADS_TRUSS.up
	const n = LEADS_TRUSS.lengths.length
	LEADS_TRUSS.lengths.forEach((length, i) => {
		const lead = LEADS[i % LEADS.length]
		const rope = world.addRope(Math.round(x0 + (w * (i + 1)) / (n + 1)), y + 10, length, lead.cable, lead.plug)
		// Not all hanging still: some already swaying
		rope.angle = i % 2 ? 0.15 : -0.1
	})
	const box = { x: x0 - 40, y: y - 4, w: w + 80, h: GY + 6 - (y - 4) }
	return piece(
		'leads',
		box,
		() => {},
		(ctx, ox, oy) => drawTruss(ctx, x0 - 32 - ox, x0 + w + 32 - ox, y - oy, GY - oy, music.groove(1).count),
	)
}

/** The travelling leads: how high the truss, how long the leads, how far the trolleys go each way, and in how many beats there and back. */
const TROLLEYS = { up: 215, length: 140, reach: 90, beats: 8 }

/**
 * Two trolleys running along a truss over a pit, back and forth, each
 * against the other, a lead hanging off each: catch one, and it takes you
 * along while you swing.
 */
export function travellingLeads(world: DjWorld, x0: number, w: number) {
	const y = GY - TROLLEYS.up
	const homes = [x0 + w * 0.3, x0 + w * 0.7]
	const ropes = homes.map((x, i) => world.addRope(Math.round(x), y + 14, TROLLEYS.length, LEADS[(i + 2) % LEADS.length].cable, LEADS[(i + 2) % LEADS.length].plug))
	const box = { x: x0 - 40, y: y - 4, w: w + 80, h: GY + 6 - (y - 4) }
	const across = () => Math.sin((TAU * music.groove(1).beats) / TROLLEYS.beats)
	return piece(
		'trolleys',
		box,
		() => {
			const k = across()
			ropes.forEach((r, i) => {
				r.x = Math.round(homes[i] + (i ? -1 : 1) * TROLLEYS.reach * k)
			})
		},
		(ctx, ox, oy) => {
			drawTruss(ctx, x0 - 32 - ox, x0 + w + 32 - ox, y - oy, GY - oy, music.groove(1).count)
			// The trolleys, hung under the beam
			for (const r of ropes) {
				const x = r.x - ox
				fill(ctx, art.INK, x - 9, y + 8 - oy, 18, 8)
				fill(ctx, NEON.amber, x - 8, y + 9 - oy, 16, 6)
				disc(ctx, art.INK, x - 5, y + 8 - oy, 3)
				disc(ctx, art.INK, x + 5, y + 8 - oy, 3)
			}
		},
	)
}

// --- Strobe floor -------------------------------------------------------------------------

/** The strobe's panels over the pit: each from the pit's left, how high, and how wide. And how long, in beats, one stays lit after a flash. */
const PANELS = [
	{ dx: 28, up: 30 },
	{ dx: 98, up: 62 },
	{ dx: 168, up: 44 },
	{ dx: 236, up: 84 },
	{ dx: 306, up: 58 },
	{ dx: 372, up: 32 },
]
const PANEL_W = 44
export const STROBE_W = 430
/** How much of a beat a flash stays full on, how long it then takes to fade, and how much of a panel always shows. */
const STROBE = { full: 0.12, fade: 0.42, ghost: 0.12, flash: 0.2 }

/**
 * Floor panels over a pit that only show when the strobe flashes, on every
 * beat, fading away after: always there to stand on, mind.
 */
export function strobeFloor(world: DjWorld, x0: number) {
	const panels = PANELS.map((d, i) => {
		const p = platform(`strobe-${i}`, x0 + d.dx, GY - d.up, PANEL_W)
		world.platforms.push(p)
		return p
	})
	const box = { x: x0 - 60, y: GY - 130, w: STROBE_W + 60, h: 200 }
	const lit = () => {
		const f = music.groove(1).phase
		return f < STROBE.full ? 1 : clamp(1 - (f - STROBE.full) / STROBE.fade, 0, 1)
	}
	let last = -1
	const floor = piece(
		'strobe',
		box,
		() => {
			const g = music.groove(1)
			if (g.count !== last) {
				last = g.count
				if (near(world, x0 + STROBE_W / 2, 360)) music.playNote('hat', 'C4', 0.1, 0.03)
			}
		},
		(ctx, ox, oy) => {
			// The strobe on its stand, before the pit
			const sx = x0 - 34 - ox
			const sy = GY - oy
			fill(ctx, art.INK, sx + 6, sy - 40, 4, 40)
			fill(ctx, art.INK, sx - 2, sy - 52, 20, 14)
			fill(ctx, GEAR.light, sx - 1, sy - 51, 18, 12)
			const a = lit()
			fill(ctx, a > 0.6 ? art.PAPER : GEAR.dark, sx + 1, sy - 49, 14, 8)
			for (const p of panels) {
				ctx.globalAlpha = Math.max(STROBE.ghost, a)
				const x = p.x - ox
				const y = p.y - oy
				fill(ctx, art.INK, x, y - 1, PANEL_W, 8)
				fill(ctx, NEON.cyan, x + 1, y, PANEL_W - 2, 6)
				fill(ctx, art.PAPER, x + 1, y, PANEL_W - 2, 1)
				for (let k = 4; k < PANEL_W - 4; k += 8) fill(ctx, '#1aa8c8', x + k, y + 2, 4, 3)
			}
			ctx.globalAlpha = 1
		},
	)
	// The flash, all over the screen, while he's near
	const flash = createController({
		init: () => ({
			id: 'dj-strobe-flash',
			type: 'puff',
			x: () => world.view().x,
			y: () => world.view().y,
			width: () => world.view().w,
			height: () => world.view().h,
		}),
		draw: ({ ctx }) => {
			if (!near(world, x0 + STROBE_W / 2, 330)) return
			const f = music.groove(1).phase
			if (f > STROBE.full) return
			const v = world.view()
			ctx.globalAlpha = STROBE.flash * (1 - f / STROBE.full)
			fill(ctx, art.PAPER, 0, 0, v.w, v.h)
		},
	})
	return [floor, flash]
}

// --- Disco ball ----------------------------------------------------------------------------

/** The disco ball: how high it's hung, on how long a lead, how far it swings (radians), in how many beats there and back, and how big. */
const BALL = { up: 215, length: 150, swing: 0.8, beats: 8, r: 18, top: 28 }
export const DISCO_W = 300
/** How high the ledges either side of its pit are. */
export const DISCO_LEDGE = 100

/**
 * A mirror ball hung over a pit on a long lead, swinging from side to side,
 * glittering: stand on its top and ride it over, ledge to ledge.
 */
export function discoBall(world: DjWorld, x0: number) {
	const ax = x0 + DISCO_W / 2
	const ay = GY - BALL.up
	const top = platform('disco', ax, ay + BALL.length - BALL.r, BALL.top)
	world.platforms.push(top)
	let spin = 0
	const where = () => {
		const a = BALL.swing * Math.sin((TAU * music.groove(1).beats) / BALL.beats)
		return { a, x: ax + Math.sin(a) * BALL.length, y: ay + Math.cos(a) * BALL.length }
	}
	const box = { x: x0 - 140, y: ay - 6, w: DISCO_W + 280, h: GY + 6 - (ay - 6) }
	return piece(
		'disco',
		box,
		() => {
			const b = where()
			spin += 0.08
			moveTo(world, top, Math.round(b.x - BALL.top / 2), Math.round(b.y - BALL.r))
		},
		(ctx, ox, oy) => {
			// Its truss, standing on the ledges either side
			drawTruss(ctx, x0 - 44 - ox, x0 + DISCO_W + 44 - ox, ay - 10 - oy, GY - DISCO_LEDGE - oy, music.groove(2).count)
			const b = where()
			const bx = Math.round(b.x - ox)
			const by = Math.round(b.y - oy)
			// Its lead
			ctx.fillStyle = art.INK
			art.drawLine(ctx, ax - ox, ay - oy, bx, by - BALL.r, 1)
			// Glints thrown about, sweeping round as it turns
			for (let i = 0; i < 14; i++) {
				const a = i * 2.4 + spin * 0.6
				const d = 40 + ((i * 37) % 110)
				const gx = Math.round(bx + Math.cos(a) * d * 1.4)
				const gy = Math.round(by + Math.sin(a) * d * 0.6)
				if (gy > GY - oy - 2) continue
				fill(ctx, NEONS[i % NEONS.length], gx, gy, 2, 2)
			}
			// The ball: mirror tiles, their light running round
			disc(ctx, art.INK, bx, by, BALL.r + 1)
			disc(ctx, STEEL.dark, bx, by, BALL.r)
			const shades = [STEEL.light, STEEL.base, '#9fa3ad', STEEL.base]
			for (let ty = -BALL.r + 2; ty < BALL.r - 1; ty += 4) {
				for (let tx = -BALL.r + 2; tx < BALL.r - 1; tx += 4) {
					if (tx * tx + ty * ty > (BALL.r - 2) ** 2) continue
					const col = Math.floor(tx / 4 + spin * 3 + ty / 8)
					fill(ctx, shades[((col % 4) + 4) % 4], bx + tx, by + ty, 3, 3)
				}
			}
			fill(ctx, art.PAPER, bx - 8, by - 10, 3, 3)
			// Where it's hung from: a little cap on its top
			fill(ctx, art.INK, bx - 4, by - BALL.r - 2, 8, 3)
		},
	)
}

// --- The club's lights --------------------------------------------------------------------

/** The club: how dark over the sky, and its beams' colours' strength. */
const CLUB = { dark: 'rgba(28, 10, 54, 0.5)', beam: 0.11 }

/** Over the sky (under everything else): the club's dark, and beams of light sweeping across it to the beat. */
export function clubLights(world: DjWorld) {
	return createController({
		init: () => ({
			id: 'dj-club-lights',
			type: 'scenery',
			x: () => world.view().x,
			y: () => world.view().y,
			width: () => world.view().w,
			height: () => world.view().h,
		}),
		draw: ({ ctx }) => {
			const v = world.view()
			fill(ctx, CLUB.dark, 0, 0, v.w, v.h)
			const beats = music.groove(1).beats
			const bar = Math.floor(beats / 4)
			ctx.globalAlpha = CLUB.beam
			for (let i = 0; i < 4; i++) {
				const from = ((i + 0.5) * v.w) / 4
				const sweep = Math.sin((TAU * beats) / 8 + i * 1.7) * 220
				ctx.fillStyle = NEONS[(i + bar) % NEONS.length]
				art.fillPolygon(ctx, [
					{ x: from - 4, y: 0 },
					{ x: from + 4, y: 0 },
					{ x: from + sweep + 40, y: v.h },
					{ x: from + sweep - 40, y: v.h },
				])
			}
			ctx.globalAlpha = 1
		},
	})
}

/** A big neon sign on two posts, its letters flickering on in turn. */
export function neonSign(id: string, text: string, x: number) {
	const SIZE = 2
	const W = art.textWidth(text, SIZE) + 28
	const BOARD = 24
	const POST = 34
	const H = BOARD + POST
	let t = 0
	return createController({
		init: () => ({
			id: `dj-sign-${id}`,
			type: 'sign',
			x: () => x - Math.round(W / 2),
			y: () => GY - H,
			width: () => W,
			height: () => H,
		}),
		onEnterFrame: () => {
			t++
		},
		draw: ({ ctx }) => {
			for (const px of [10, W - 14]) {
				fill(ctx, art.INK, px, BOARD - 2, 4, POST + 2)
				fill(ctx, GEAR.light, px + 1, BOARD - 2, 2, POST + 2)
			}
			fill(ctx, art.INK, 0, 0, W, BOARD)
			fill(ctx, GEAR.dark, 1, 1, W - 2, BOARD - 2)
			const beat = music.groove(1).count
			const colour = beat % 2 ? NEON.pink : NEON.cyan
			fill(ctx, colour, 2, 2, W - 4, 1)
			fill(ctx, colour, 2, BOARD - 3, W - 4, 1)
			// Each letter lit, but now and then one flickers out
			text.split('').forEach((ch, i) => {
				const out = (t + i * 37) % 160 < 4
				art.drawText(ctx, ch, 14 + i * 4 * SIZE, 7, out ? GEAR.light : i % 2 ? NEON.pink : NEON.cyan, SIZE, false)
			})
		},
	})
}
