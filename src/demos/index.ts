/**
 * DEMO: instrument obstacles and platforms to try out, carrying on from the
 * end of the level, under a DEMO ZONE sign; the slingshot home is at their
 * end. With `?demo` in the URL, Blip starts at them.
 *
 * To take them out: delete this folder, and the lines marked `// DEMO` in
 * game.tsx (and the second slingshot, `demos.SLINGSHOT_X`, from its list).
 *
 * Left to right, each followed by a second take on it:
 * 1. Piano keys: a bridge of keys over a pit. Each plays its note as he
 *    lands on it, and gives way if he stands on it too long.
 *    Scale stairs: floating keys climbing a scale, quicker to give way.
 * 2. Beat blocks: two sets of blocks over a pit, swapping every two beats;
 *    the set that's about to go blinks.
 *    Tricky beats: three sets, swapping every beat and a half: a hop on each.
 * 3. Tuba updraft: tubas in a pit, always blowing a little, puffing hard in
 *    turn on the beat.
 *    Trumpet gust: a trumpet blowing across a pit too wide to jump.
 * 4. Trombone slide: its slide carries him out over a pit and back, in a bar.
 *    Trombone lift: one standing up, its slide a lift up to a ledge.
 * 5. Metronome: ride its weight over a pit, tick, tock.
 *    Twin metronomes: two, swinging opposite ways, to hop between.
 * 6. Drumsticks: giant sticks slamming down in turn; time it between them.
 *    Drum roll: more, quicker, in pairs.
 * 7. Guitar strings: springy strings up to a high ledge, each a note.
 *    Bass strings: two big ones; only a stomp's bounce reaches the ledge.
 *
 * Then the band, an otamatone friend hopping along ahead, cheering:
 * 8. Harp: brush its strings in the air, each a note up the scale and a lift.
 * 9. Hurdy-gurdy: its wheel turns over a pit, droning; ride its seats over.
 * 10. Didgeridoo: its drones roll along the floor as waves, to jump.
 * 11. Theremin: a pad that goes up, and its note, the nearer the antenna he is.
 * 12. Drum kit: bounce up it, drum to drum, to the crash cymbal.
 * 13. Accordions: three squeezing open and shut in turn, as lifts.
 */
import { createController } from 'scoopjs'
import * as art from '../art'
import type { Platform } from '../game'
import { STAGES, wx, wy } from '../level'
import * as music from '../music/music'

/** Whether Blip starts at the demos: `?demo` in the URL. */
export const START_THERE = typeof location !== 'undefined' && new URLSearchParams(location.search).has('demo')

/** What of Blip the demos read and push about. */
export interface DemoPlayer {
	x: number
	y: number
	vx: number
	vy: number
	platform: Platform | null
	jumps: number
	coyoteUntil: number
	hurt: number
	stomping: boolean
	safe: { x: number; y: number }
}

type Controller = ReturnType<typeof createController>

/** What of the game the demos use. */
export interface DemoWorld {
	player: DemoPlayer
	/** Everything he can land on: a demo platform's in it while it's solid. */
	platforms: Platform[]
	addController: (...c: Controller[]) => void
	/** A plain stage block, its top left at (x, y). */
	addStage: (x: number, w: number, y: number) => Platform
	/** A wall at x from top to bottom; 'right' stops him moving right into it. */
	addWall: (x: number, top: number, bottom: number, blocks: 'right' | 'left') => void
	/** Hurt him as an enemy at x would. */
	hurt: (fromX: number) => void
	dust: (x: number, y: number) => void
	shake: (ticks: number) => void
	tick: () => number
}

// --- Bits shared by them -----------------------------------------------------

/** The ground's top along the strip. */
const GY = wy(300)
/** The game's gravity, a tick. */
const G = 0.375

const BRASS = { base: '#e3ab3c', light: '#f7d77e', dark: '#a8711f' }
const WOOD = { base: '#a3693a', light: '#c48a4e', dark: '#7b4a26' }
const STEEL = { base: '#c9cbd2', dark: '#8d9099' }
/** Moving air: pale blue, so it shows against the pale sky. */
const AIR_COLOUR = { soft: '#b9dcea', mid: '#86bdd6', deep: '#5d9dbd' }

function fill(ctx: CanvasRenderingContext2D, colour: string, x: number, y: number, w: number, h: number) {
	ctx.fillStyle = colour
	ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

function disc(ctx: CanvasRenderingContext2D, colour: string, cx: number, cy: number, r: number) {
	ctx.fillStyle = colour
	art.drawDisc(ctx, cx, cy, r)
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
const near = (world: DemoWorld, x: number, reach = 420) => Math.abs(world.player.x - x) < reach
const octave = (note: string, by: number) => note.replace(/\d/, (o) => String(Number(o) + by))

function platform(id: string, x: number, y: number, w: number): Platform {
	return { id: `demo-${id}`, kind: 'demo', x, y, w, hit: 99 }
}

/** In the list of things to land on, or out of it, dropping him if he's on it. */
function setSolid(world: DemoWorld, p: Platform, solid: boolean) {
	const i = world.platforms.indexOf(p)
	if (solid && i < 0) world.platforms.push(p)
	if (!solid && i >= 0) {
		world.platforms.splice(i, 1)
		if (world.player.platform === p) {
			world.player.platform = null
			world.player.coyoteUntil = world.tick() + 6
		}
	}
}

/** Moves a platform, carrying him along with it if he's on it (his height follows it by itself). */
function moveTo(world: DemoWorld, p: Platform, x: number, y: number) {
	if (world.player.platform === p) world.player.x += x - p.x
	p.x = x
	p.y = y
}

/** A controller drawing in the box given, at its top left. */
function piece(
	id: string,
	box: { x: number; y: number; w: number; h: number },
	onEnterFrame: () => void,
	draw: (ctx: CanvasRenderingContext2D, ox: number, oy: number) => void,
) {
	return createController({
		init: () => ({
			id: `demo-${id}`,
			type: 'platform',
			x: () => box.x,
			y: () => box.y,
			width: () => box.w,
			height: () => box.h,
		}),
		onEnterFrame,
		draw: ({ ctx }) => draw(ctx, box.x, box.y),
	})
}

/** A little plaque on a post, naming what's next. */
function plaque(id: string, text: string, x: number, ground = GY) {
	const w = art.textWidth(text) + 8
	const h = 11
	const post = 16
	return createController({
		init: () => ({
			id: `demo-plaque-${id}`,
			type: 'sign',
			x: () => x - Math.round(w / 2),
			y: () => ground - post - h,
			width: () => w,
			height: () => post + h,
		}),
		draw: ({ ctx }) => {
			fill(ctx, art.INK, w / 2 - 2, h - 1, 4, post + 1)
			fill(ctx, WOOD.dark, w / 2 - 1, h, 2, post)
			fill(ctx, art.INK, 0, 0, w, h)
			fill(ctx, WOOD.light, 1, 1, w - 2, h - 2)
			fill(ctx, '#f4ead0', 2, 2, w - 4, h - 4)
			art.drawText(ctx, text, 4, 3, art.INK, 1, false)
		},
	})
}

// --- 1. Piano keys ---------------------------------------------------------------

interface KeysOptions {
	id: string
	/** Each key's top left, and its note. */
	keys: { x: number; y: number; note: string }[]
	key: number
	/** Stood on this long a key shakes; this long, it gives way. */
	shake: number
	give: number
	/** A keyboard's tall keys, black ones behind; or loose keys, floating. */
	floating: boolean
}

/** It's back up this long after it went. */
const KEY_BACK = 120

function pianoKeys(world: DemoWorld, o: KeysOptions) {
	const keys = o.keys.map((k, i) => ({
		note: k.note,
		p: platform(`${o.id}-${i}`, k.x, k.y, o.key),
		press: 0,
		stood: 0,
		gone: 0,
		drop: 0,
		dropV: 0,
	}))
	for (const k of keys) world.platforms.push(k.p)
	const left = Math.min(...o.keys.map((k) => k.x)) - 4
	const top = Math.min(...o.keys.map((k) => k.y)) - 8
	const box = { x: left, y: top, w: Math.max(...o.keys.map((k) => k.x)) + o.key + 8 - left, h: 360 }
	const height = o.floating ? 12 : 44
	return piece(
		o.id,
		box,
		() => {
			for (const k of keys) {
				if (k.gone) {
					// Fallen away; then back up into place
					k.gone++
					k.dropV += 0.35
					k.drop += k.dropV
					if (k.gone >= KEY_BACK) {
						k.drop = Math.max(0, k.drop > 60 ? 24 : k.drop - 2)
						k.dropV = 0
						if (k.drop === 0) {
							k.gone = 0
							k.stood = 0
							setSolid(world, k.p, true)
							music.playNote('bell', k.note, 0.05, 0.3)
						} else k.drop -= 2
					}
					continue
				}
				const on = world.player.platform === k.p
				if (on) {
					if (k.stood === 0) {
						music.playNote('triangle', k.note, 0.22, 0.7)
						music.playNote('sine', octave(k.note, -1), 0.08, 0.8)
					}
					k.stood++
					if (k.stood >= o.give) {
						// Stood on too long: it gives way under him, with a low clunk
						k.gone = 1
						k.drop = 3
						setSolid(world, k.p, false)
						music.playNote('tom', 'C2', 0.3, 0.3)
					}
				} else k.stood = 0
				k.press += ((on ? 3 : 0) - k.press) * 0.5
			}
		},
		(ctx, ox, oy) => {
			// A keyboard's black keys, standing behind the white, where the scale has its sharps
			if (!o.floating)
				keys.forEach((k, i) => {
					if (i === keys.length - 1 || ![0, 1, 3, 4, 5].includes(i % 7)) return
					const x = k.p.x - ox + o.key - 4
					fill(ctx, art.INK, x, 2, 9, 12)
					fill(ctx, '#2e2a2e', x + 1, 3, 7, 10)
					fill(ctx, '#55505a', x + 2, 3, 1, 9)
				})
			for (const k of keys) {
				const warm = k.stood > o.shake && !k.gone
				const shake = warm ? ((k.stood >> 1) % 2 ? 1 : -1) : 0
				const x = Math.round(k.p.x - ox + shake)
				const y = Math.round(k.p.y - oy + k.press + k.drop)
				fill(ctx, art.INK, x, y, o.key, height)
				fill(ctx, warm ? '#f6dccb' : '#f8f4e6', x + 1, y + 1, o.key - 2, height - 2)
				fill(ctx, warm ? '#e2bfa9' : '#ddd6c2', x + o.key - 3, y + 1, 2, height - 2)
				fill(ctx, '#cbc2aa', x + 1, y + height - 6, o.key - 2, 5)
				fill(ctx, art.PAPER, x + 1, y + 1, o.key - 3, 1)
				// A loose key has its black key on its back
				if (o.floating) {
					fill(ctx, art.INK, x + o.key - 9, y - 3, 7, 4)
					fill(ctx, '#2e2a2e', x + o.key - 8, y - 2, 5, 2)
				}
			}
		},
	)
}

// --- 2. Beat blocks ------------------------------------------------------------------

const BEAT_COLOURS = ['#f2b632', '#4fb3c9', '#e07aa0']
const BEAT_NOTES = ['C6', 'G5', 'E5']
const BEAT_BLOCK = { w: 26, h: 12 }

interface BeatOptions {
	id: string
	/** Each block's top left, and which set it's in. */
	blocks: { x: number; y: number; set: number }[]
	sets: number
	/** How many beats each set stays. */
	every: number
	w: number
}

function beatBlocks(world: DemoWorld, o: BeatOptions) {
	const blocks = o.blocks.map((b, i) => ({ set: b.set, p: platform(`${o.id}-${i}`, b.x, b.y, o.w) }))
	const left = Math.min(...o.blocks.map((b) => b.x))
	const top = Math.min(...o.blocks.map((b) => b.y))
	const box = { x: left, y: top - 4, w: Math.max(...o.blocks.map((b) => b.x)) + o.w - left, h: Math.max(...o.blocks.map((b) => b.y)) + BEAT_BLOCK.h + 8 - top }
	let showing = -1
	return piece(
		o.id,
		box,
		() => {
			const set = music.groove(o.every).count % o.sets
			if (set !== showing) {
				showing = set
				for (const b of blocks) setSolid(world, b.p, b.set === set)
				if (near(world, box.x + box.w / 2)) music.playNote('xylophone', BEAT_NOTES[set], 0.1, 0.25)
			}
		},
		(ctx, ox, oy) => {
			// Blinking before it goes: for the last half beat or so
			const warn = music.groove(o.every).phase > 1 - 0.55 / o.every
			for (const b of blocks) {
				const x = b.p.x - ox
				const y = b.p.y - oy
				const colour = BEAT_COLOURS[b.set]
				const w = o.w
				if (b.set === showing) {
					const blink = warn && Math.floor(world.tick() / 4) % 2 === 0
					fill(ctx, art.INK, x + 1, y, w - 2, BEAT_BLOCK.h)
					fill(ctx, art.INK, x, y + 1, w, BEAT_BLOCK.h - 2)
					fill(ctx, blink ? art.PAPER : colour, x + 1, y + 1, w - 2, BEAT_BLOCK.h - 2)
					fill(ctx, 'rgba(255,255,255,0.5)', x + 2, y + 1, w - 4, 1)
					// A note on its face
					const n = Math.round(w / 2) - 3
					fill(ctx, art.INK, x + n, y + 6, 4, 3)
					fill(ctx, art.INK, x + n + 3, y + 2, 1, 5)
					fill(ctx, art.INK, x + n + 4, y + 2, 2, 1)
				} else {
					// Not there: its outline, dotted; the next set's dots solid
					const next = (showing + 1) % o.sets === b.set
					ctx.fillStyle = colour
					for (let i = 0; i < w; i += next ? 1 : 2) {
						ctx.fillRect(x + i, y, 1, 1)
						ctx.fillRect(x + i, y + BEAT_BLOCK.h - 1, 1, 1)
					}
					for (let j = 2; j < BEAT_BLOCK.h - 1; j += next ? 1 : 2) {
						ctx.fillRect(x, y + j, 1, 1)
						ctx.fillRect(x + w - 1, y + j, 1, 1)
					}
				}
			}
		},
	)
}

// --- 3. Tuba updraft -------------------------------------------------------------------

/**
 * The air over a tuba: always a gentle stream, holding him up a little over
 * the rim, and on its beat a hard puff, up high.
 */
const AIR = {
	/** Half the column's width. */
	half: 22,
	/** How high the gentle stream reaches over the rim, and how fast it lifts him at most. */
	drift: 100,
	driftRise: -1.1,
	driftLift: 0.48,
	/** How high the puff reaches, how hard it pushes, and how fast it lifts him at most. */
	high: 170,
	puffLift: 1.25,
	rise: -4.8,
}
const TUBA_NOTES = ['F2', 'C3', 'A2']

function tubas(world: DemoWorld, x0: number, w: number) {
	const bellTop = GY + 40
	const xs = [0, 1, 2].map((i) => x0 + 70 + i * 110)
	const air: { x: number; y: number; vx: number; v: number; life: number; puff: boolean }[] = []
	let lastCount = -1
	const box = { x: x0, y: GY - AIR.high - 60, w, h: 360 }
	/** Blowing hard: its beat, most of it. About to: the end of the beat before. */
	const puffing = (i: number, g: music.Groove) => g.count % 3 === i && g.phase < 0.6
	const breathing = (i: number, g: music.Groove) => (g.count + 1) % 3 === i && g.phase > 0.6
	return piece(
		'tubas',
		box,
		() => {
			const g = music.groove(1)
			if (g.count !== lastCount) {
				lastCount = g.count
				const i = g.count % 3
				if (near(world, xs[i])) music.playNote('brass', TUBA_NOTES[i], 0.14, 0.45)
				// A ring of air bursting out of the rim
				for (let k = 0; k < 10; k++) air.push({ x: xs[i] + (k - 4.5) * 4.5, y: bellTop - 3 - Math.random() * 4, vx: (k - 4.5) * 0.35, v: 1.5 + Math.random() * 2.5, life: 0, puff: true })
			}
			const pl = world.player
			xs.forEach((x, i) => {
				const puff = puffing(i, g)
				// Air going up out of it: always some, a rush when it puffs
				if (puff) for (let k = 0; k < 2; k++) air.push({ x: x + (Math.random() - 0.5) * AIR.half * 1.8, y: bellTop - 2, vx: 0, v: 4 + Math.random() * 2.5, life: 0, puff: true })
				else if (world.tick() % 5 === i) air.push({ x: x + (Math.random() - 0.5) * AIR.half * 1.4, y: bellTop - 2, vx: 0, v: 0.7 + Math.random() * 0.5, life: 0, puff: false })
				// Lifting him: gently, and hard on its beat, either weaker towards its top
				if (pl.platform || Math.abs(pl.x - x) > AIR.half || pl.y > bellTop + 120) return
				const over = bellTop - pl.y
				// (Never slowing a jump going up faster than it would)
				if (puff) {
					const fade = clamp((AIR.high + 40 - over) / 50, 0, 1)
					if (pl.vy > AIR.rise) pl.vy = Math.max(AIR.rise, pl.vy - AIR.puffLift * fade)
				} else {
					const fade = clamp((AIR.drift + 40 - over) / 40, 0, 1)
					// It catches him falling, then holds him up
					if (pl.vy > 0) pl.vy *= 1 - 0.2 * fade
					if (pl.vy > AIR.driftRise) pl.vy = Math.max(AIR.driftRise, pl.vy - AIR.driftLift * fade)
				}
				if (over < AIR.high + 40) {
					// In the air, his jump's back for getting out of it
					pl.jumps = Math.min(pl.jumps, 1)
					pl.stomping = false
				}
			})
			for (const a of air) {
				a.y -= a.v
				a.x += a.vx
				a.vx *= 0.9
				a.life++
			}
			for (let i = air.length - 1; i >= 0; i--) {
				const a = air[i]
				if (a.life > (a.puff ? 45 : 150) || bellTop - a.y > (a.puff ? AIR.high + 20 : AIR.drift + 30)) air.splice(i, 1)
			}
		},
		(ctx, ox, oy) => {
			const g = music.groove(1)
			const by = bellTop - oy
			xs.forEach((x, i) => {
				const cx = x - ox
				const puff = puffing(i, g)
				// The column of air over it: faint, and bright when it puffs, fading to its top
				const reach = puff ? AIR.high : AIR.drift
				const strength = puff ? 0.38 * (1 - g.phase / 0.6) + 0.12 : 0.1
				for (let d = 0; d < reach; d += 4) {
					ctx.globalAlpha = strength * (1 - d / reach)
					fill(ctx, AIR_COLOUR.soft, cx - AIR.half, by - d - 4, AIR.half * 2, 4)
				}
				ctx.globalAlpha = 1
				// Speed lines up its sides while it puffs
				if (puff)
					for (const side of [-1, 1]) {
						const y0 = (world.tick() * 6 + i * 13) % 40
						for (let y = y0; y < AIR.high - 10; y += 40) fill(ctx, AIR_COLOUR.mid, cx + side * (AIR.half + 1) - (side > 0 ? 0 : 1), by - y - 14, 1, 12)
					}
			})
			// The air itself, rising out of the bells
			for (const a of air) {
				const x = a.x - ox + (a.puff ? 0 : Math.round(Math.sin(a.life * 0.15 + a.x) * 2))
				const y = a.y - oy
				if (a.puff) {
					fill(ctx, AIR_COLOUR.mid, x, y, 1, a.v > 3 ? 6 : 3)
					fill(ctx, art.PAPER, x, y, 1, 2)
				} else {
					fill(ctx, AIR_COLOUR.mid, x, y, 2, 1)
					fill(ctx, AIR_COLOUR.soft, x + 1, y - 1, 2, 1)
				}
			}
			xs.forEach((x, i) => {
				const cx = x - ox
				const puff = puffing(i, g)
				const breath = breathing(i, g)
				// Squashed down taking a breath, stretched up blowing
				const lift = puff ? Math.round(3 * (1 - g.phase / 0.6)) : breath ? -2 : 0
				const flare = puff ? 2 : 0
				// The bell, flaring up to its rim
				for (let d = 0; d < 46; d++) {
					const half = Math.round(7 + (16 + flare) * Math.exp(-d / 9))
					const y = by + d - Math.round(lift * (1 - d / 46))
					fill(ctx, art.INK, cx - half - 1, y, half * 2 + 2, 1)
					fill(ctx, BRASS.base, cx - half, y, half * 2, 1)
					fill(ctx, BRASS.light, cx - half + 1, y, 2, 1)
					fill(ctx, BRASS.dark, cx + half - 3, y, 2, 1)
				}
				const rim = by - 3 - lift
				fill(ctx, art.INK, cx - 25 - flare, rim, 50 + flare * 2, 4)
				fill(ctx, puff ? art.PAPER : breath ? '#fbe8b0' : BRASS.light, cx - 24 - flare, rim + 1, 48 + flare * 2, 2)
				// Down into a coil of tubing, with its valves, pressed taking a breath and blowing
				const coil = { x: cx + 4, y: by + 78, r: 24 }
				for (let yy = -coil.r - 1; yy <= coil.r + 1; yy++)
					for (let xx = -coil.r - 1; xx <= coil.r + 1; xx++) {
						const d = Math.hypot(xx + 0.5, yy + 0.5)
						if (d > coil.r + 1 || d < coil.r - 9) continue
						const edge = d > coil.r || d < coil.r - 8
						ctx.fillStyle = edge ? art.INK : xx + yy < -6 ? BRASS.light : xx + yy > 10 ? BRASS.dark : BRASS.base
						ctx.fillRect(coil.x + xx, coil.y + yy, 1, 1)
					}
				for (let v = 0; v < 3; v++) {
					const vx = coil.x + 14 + v * 7
					const down = (puff || breath) && v !== 1 ? 3 : 0
					fill(ctx, art.INK, vx - 1, coil.y - 34, 6, 22)
					fill(ctx, BRASS.base, vx, coil.y - 33, 4, 20)
					fill(ctx, BRASS.light, vx, coil.y - 33, 1, 20)
					fill(ctx, art.INK, vx, coil.y - 38 + down, 4, 5 - down)
					fill(ctx, art.INK, vx - 1, coil.y - 38 + down, 6, 4)
					fill(ctx, STEEL.base, vx, coil.y - 37 + down, 4, 2)
				}
			})
		},
	)
}

// --- 3b. Trumpet gust ---------------------------------------------------------------

/** How hard the trumpet's air pushes him across, always and on its beat, and how fast he falls in its blast at most. */
const GUST = { drift: 0.45, blast: 2.8, glide: 0.5, band: 110 }

/** A trumpet on the ground, its bell at the edge of a pit, blowing across it. */
function trumpet(world: DemoWorld, edge: number, w: number) {
	const bell = { x: edge, y: GY - 24 }
	const box = { x: edge - 120, y: GY - GUST.band - 20, w: w + 160, h: GUST.band + 120 }
	const air: { x: number; y: number; v: number; spread: number; life: number; blast: boolean }[] = []
	let lastCount = -1
	/** Blowing: the first part of its two beats. About to: the end of them, its bell shining. */
	const BLAST = 0.62
	const blasting = (g: music.Groove) => g.phase < BLAST
	return piece(
		'trumpet',
		box,
		() => {
			const g = music.groove(2)
			const blast = blasting(g)
			if (g.count !== lastCount) {
				lastCount = g.count
				if (near(world, edge + w / 2)) {
					music.playNote('brass', 'C4', 0.12, 0.25)
					music.playNote('brass', 'G4', 0.1, 0.4, 0.12)
				}
			}
			if (blast) for (let k = 0; k < 2; k++) air.push({ x: bell.x, y: bell.y + (Math.random() - 0.5) * 20, v: 5 + Math.random() * 2, spread: (Math.random() - 0.5) * 0.9, life: 0, blast: true })
			else if (world.tick() % 4 === 0) air.push({ x: bell.x, y: bell.y + (Math.random() - 0.5) * 16, v: 1.2 + Math.random() * 0.6, spread: (Math.random() - 0.5) * 0.4, life: 0, blast: false })
			for (const a of air) {
				a.x += a.v
				a.y += a.spread
				a.life++
			}
			for (let i = air.length - 1; i >= 0; i--) if (air[i].x > edge + w + 20) air.splice(i, 1)
			// Pushing him along over the pit, and in the blast holding him up as he goes
			const pl = world.player
			if (pl.platform || pl.x < edge - 10 || pl.x > edge + w + 30 || pl.y < GY - GUST.band || pl.y > GY + 90) return
			const along = (pl.x - edge) / w
			pl.x += blast ? GUST.blast * (1 - along * 0.35) : GUST.drift
			if (blast) pl.vy = Math.min(pl.vy, GUST.glide)
		},
		(ctx, ox, oy) => {
			const g = music.groove(2)
			const blast = blasting(g)
			// The wind across the pit, a faint band, bright in the blast
			const reach = blast ? w + 20 : w * 0.7
			const half = (x: number) => 10 + x * 0.25
			for (let d = 0; d < reach; d += 4) {
				ctx.globalAlpha = (blast ? 0.32 * (1 - g.phase / BLAST) + 0.1 : 0.09) * (1 - d / reach)
				fill(ctx, AIR_COLOUR.soft, bell.x + d - ox, bell.y - half(d) - oy, 4, half(d) * 2)
			}
			ctx.globalAlpha = 1
			for (const a of air) {
				const x = a.x - ox
				const y = a.y - oy
				if (a.blast) {
					fill(ctx, AIR_COLOUR.mid, x - 7, y, 8, 1)
					fill(ctx, art.PAPER, x - 1, y, 2, 1)
				} else {
					fill(ctx, AIR_COLOUR.mid, x, y + Math.round(Math.sin(a.life * 0.2) * 1.5), 3, 1)
				}
			}
			// The trumpet: mouthpiece, lead pipe, valves and the loop under, bell flaring right
			const bx = bell.x - ox
			const cy = bell.y - oy
			const kick = blast ? Math.round(2 * (1 - g.phase / BLAST)) : 0
			const ready = g.phase > 0.8
			const tube = (x: number, y: number, w: number) => {
				fill(ctx, art.INK, x, y - 1, w, 6)
				fill(ctx, BRASS.base, x, y, w, 4)
				fill(ctx, BRASS.light, x, y, w, 1)
				fill(ctx, BRASS.dark, x, y + 3, w, 1)
			}
			// Its stand
			fill(ctx, art.INK, bx - 66, cy + 12, 2, GY - bell.y - 12)
			fill(ctx, art.INK, bx - 72, GY - oy - 1, 14, 1)
			tube(bx - 100, cy - 2, 72)
			tube(bx - 84, cy + 10, 50)
			fill(ctx, art.INK, bx - 89, cy - 3, 6, 18)
			fill(ctx, BRASS.base, bx - 88, cy - 2, 4, 16)
			fill(ctx, art.INK, bx - 37, cy - 3, 6, 18)
			fill(ctx, BRASS.dark, bx - 36, cy - 2, 4, 16)
			for (let v = 0; v < 3; v++) {
				const vx = bx - 74 + v * 11
				const down = blast && v !== 2 ? 3 : 0
				fill(ctx, art.INK, vx - 1, cy - 14, 7, 28)
				fill(ctx, BRASS.base, vx, cy - 13, 5, 26)
				fill(ctx, BRASS.light, vx, cy - 13, 1, 26)
				fill(ctx, art.INK, vx, cy - 19 + down, 5, 6 - down)
				fill(ctx, art.INK, vx - 1, cy - 20 + down, 7, 3)
				fill(ctx, '#f4ead0', vx, cy - 19 + down, 5, 1)
			}
			fill(ctx, art.INK, bx - 108, cy - 1, 9, 4)
			fill(ctx, STEEL.base, bx - 107, cy, 7, 2)
			fill(ctx, art.INK, bx - 110, cy - 3, 3, 8)
			for (let d = 0; d < 30; d++) {
				const h = Math.round(2 + (14 + kick) * Math.exp(-(29 - d) / 6))
				const x = bx - 30 + d + (d > 24 ? kick : 0)
				fill(ctx, art.INK, x, cy - h - 1, 1, h * 2 + 4)
				fill(ctx, BRASS.base, x, cy - h, 1, h * 2 + 2)
				fill(ctx, BRASS.light, x, cy - h, 1, 1)
				fill(ctx, BRASS.dark, x, cy + h, 1, 1)
			}
			const rimH = 16 + kick
			fill(ctx, art.INK, bx + kick, cy - rimH - 1, 3, rimH * 2 + 4)
			fill(ctx, blast ? art.PAPER : ready && Math.floor(world.tick() / 4) % 2 ? '#fbe8b0' : BRASS.light, bx + 1 + kick, cy - rimH, 1, rimH * 2 + 2)
		},
	)
}

// --- 4. Trombone slide ---------------------------------------------------------------

const SLIDE_W = 50
const SLIDE_OUT = 210
/** The trombone lies on its side just over the ground: the slide's top, a hop up, is what he stands on. */
const SLIDE_TOP = GY - 12

/** How far out a slide is, 0 to 1, in a bar: in, out, held, back in. */
function slideOut(phase: number) {
	const ease = (t: number) => (1 - Math.cos(Math.PI * clamp(t, 0, 1))) / 2
	if (phase < 0.15) return 0
	if (phase < 0.45) return ease((phase - 0.15) / 0.3)
	if (phase < 0.65) return 1
	return 1 - ease((phase - 0.65) / 0.3)
}
/** Which way the slide's going: still, out, back in. A brass blast as it sets off each way. */
function slideBlast(world: DemoWorld, at: number, was: number, phase: number) {
	const now = phase < 0.15 ? 0 : phase < 0.45 ? 1 : phase < 0.65 ? 0 : phase < 0.95 ? 2 : 0
	if (now && now !== was && near(world, at)) music.playNote('brass', now === 1 ? 'F2' : 'A#1', 0.13, 0.6)
	return now
}

function trombone(world: DemoWorld, ledge: number, base: number) {
	const p = platform('trombone', base - 20, SLIDE_TOP, SLIDE_W)
	world.platforms.push(p)
	const box = { x: ledge + 40, y: GY - 50, w: base + 230 - ledge - 40, h: 70 }
	let moving = 0
	return piece(
		'trombone',
		box,
		() => {
			const g = music.groove(4)
			moving = slideBlast(world, base, moving, g.phase)
			moveTo(world, p, base - 20 + SLIDE_OUT * slideOut(g.phase), SLIDE_TOP)
		},
		(ctx, ox, oy) => {
			const tube = (x: number, y: number, w: number) => {
				fill(ctx, art.INK, x, y - 1, w, 5)
				fill(ctx, BRASS.base, x, y, w, 3)
				fill(ctx, BRASS.light, x, y, w, 1)
			}
			const top = SLIDE_TOP - oy
			const sx = p.x - ox
			const bodyX = base - 150 - ox
			// Little stands it lies on
			for (const lx of [bodyX + 30, base - 40 - ox]) {
				fill(ctx, art.INK, lx, top + 10, 2, GY - SLIDE_TOP - 10)
				fill(ctx, art.INK, lx - 4, GY - oy - 1, 10, 1)
			}
			// The inner slide, from the body out to the outer slide
			tube(bodyX + 60, top + 1, sx - bodyX - 56)
			tube(bodyX + 60, top + 8, sx - bodyX - 56)
			// The body: a loop of tubing back to the bell, the bell flaring left
			tube(bodyX + 14, top - 14, 70)
			fill(ctx, art.INK, bodyX + 80, top - 15, 6, 25)
			fill(ctx, BRASS.dark, bodyX + 81, top - 14, 4, 23)
			fill(ctx, art.INK, bodyX + 56, top - 15, 6, 25)
			fill(ctx, BRASS.base, bodyX + 57, top - 14, 4, 23)
			for (let d = 0; d < 18; d++) {
				const half = Math.round(3 + 12 * Math.exp(-d / 4.5))
				const x = bodyX + 14 - d
				fill(ctx, art.INK, x, top - 13 - half - 1, 1, half * 2 + 3)
				fill(ctx, BRASS.base, x, top - 13 - half, 1, half * 2 + 1)
				fill(ctx, BRASS.light, x, top - 13 - half, 1, 1)
				fill(ctx, BRASS.dark, x, top - 13 + half - 1, 1, 1)
			}
			// The mouthpiece
			fill(ctx, art.INK, bodyX + 86, top + 2, 8, 4)
			fill(ctx, STEEL.base, bodyX + 87, top + 3, 6, 2)
			// The outer slide he stands on, its bend at the far end, its grip
			fill(ctx, art.INK, sx, top - 1, SLIDE_W, 13)
			fill(ctx, BRASS.base, sx + 1, top, SLIDE_W - 2, 11)
			fill(ctx, BRASS.light, sx + 1, top, SLIDE_W - 2, 1)
			fill(ctx, BRASS.dark, sx + 1, top + 4, SLIDE_W - 2, 3)
			disc(ctx, art.INK, sx + SLIDE_W, top + 5.5, 7)
			disc(ctx, BRASS.base, sx + SLIDE_W, top + 5.5, 6)
			disc(ctx, BRASS.dark, sx + SLIDE_W, top + 5.5, 2)
			fill(ctx, art.INK, sx + 14, top + 1, 4, 9)
			fill(ctx, STEEL.base, sx + 15, top + 2, 2, 7)
		},
	)
}

// --- 4b. Trombone lift ------------------------------------------------------------------

const LIFT = { w: 30, low: GY - 30, high: GY - 164 }

/** A trombone standing on its bell end, its slide pushing up to a ledge and back down, in a bar. */
function tromboneLift(world: DemoWorld, sx: number) {
	const p = platform('lift', sx - LIFT.w / 2, LIFT.low, LIFT.w)
	world.platforms.push(p)
	const box = { x: sx - 60, y: LIFT.high - 10, w: 90, h: GY - LIFT.high + 12 }
	let moving = 0
	return piece(
		'lift',
		box,
		() => {
			const g = music.groove(4)
			moving = slideBlast(world, sx, moving, g.phase)
			moveTo(world, p, p.x, LIFT.low + (LIFT.high - LIFT.low) * slideOut(g.phase))
		},
		(ctx, ox, oy) => {
			const cx = sx - ox
			const top = p.y - oy
			const ground = GY - oy
			const upright = (x: number, y: number, h: number, w = 3) => {
				fill(ctx, art.INK, x - 1, y, w + 2, h)
				fill(ctx, BRASS.base, x, y, w, h)
				fill(ctx, BRASS.light, x, y, 1, h)
			}
			// The inner slide, up from the body
			upright(cx - 9, top + 8, ground - 10 - top - 8)
			upright(cx + 6, top + 8, ground - 10 - top - 8)
			// The body down at the bottom: a brace across, the mouthpiece, the bell going up the left
			fill(ctx, art.INK, cx - 40, ground - 13, 52, 6)
			fill(ctx, BRASS.base, cx - 39, ground - 12, 50, 4)
			fill(ctx, BRASS.light, cx - 39, ground - 12, 50, 1)
			fill(ctx, art.INK, cx + 11, ground - 17, 4, 8)
			fill(ctx, STEEL.base, cx + 12, ground - 16, 2, 6)
			upright(cx - 38, ground - 78, 66, 4)
			for (let d = 0; d < 20; d++) {
				const half = Math.round(3 + 12 * Math.exp(-d / 4.5))
				const y = ground - 78 - d
				fill(ctx, art.INK, cx - 36 - half - 1, y, half * 2 + 3, 1)
				fill(ctx, BRASS.base, cx - 36 - half, y, half * 2 + 1, 1)
				fill(ctx, BRASS.light, cx - 36 - half, y, 1, 1)
				fill(ctx, BRASS.dark, cx - 36 + half - 1, y, 1, 1)
			}
			fill(ctx, art.INK, cx - 52, ground - 100, 33, 3)
			fill(ctx, BRASS.light, cx - 51, ground - 99, 31, 1)
			// Its foot
			fill(ctx, art.INK, cx - 44, ground - 2, 60, 2)
			// The outer slide, its bend the top he stands on, its grip across
			upright(cx - 11, top + 6, 34, 5)
			upright(cx + 5, top + 6, 34, 5)
			fill(ctx, art.INK, cx - 15, top - 1, LIFT.w, 9)
			fill(ctx, BRASS.base, cx - 14, top, LIFT.w - 2, 7)
			fill(ctx, BRASS.light, cx - 14, top, LIFT.w - 2, 1)
			fill(ctx, BRASS.dark, cx - 14, top + 5, LIFT.w - 2, 2)
			fill(ctx, art.INK, cx - 8, top + 20, 16, 4)
			fill(ctx, STEEL.base, cx - 7, top + 21, 14, 2)
		},
	)
}

// --- 5. Metronome -------------------------------------------------------------------

const ARM = { r: 96, tip: 132, swing: 0.62 }
const WEIGHT = { w: 36, h: 16 }

/** A metronome swinging its weight over a pit; `flip`ped, it swings the other way. */
function metronome(world: DemoWorld, id: string, cx: number, flip = false) {
	const pivot = { x: cx, y: GY + 70 }
	const p = platform(id, cx - WEIGHT.w / 2, pivot.y - ARM.r - WEIGHT.h / 2, WEIGHT.w)
	world.platforms.push(p)
	const box = { x: cx - 130, y: GY - 80, w: 260, h: 320 }
	let lastCount = -1
	/** The arm's angle: right over at every other beat, left on those between. */
	const angle = () => (flip ? -1 : 1) * ARM.swing * Math.cos((Math.PI * music.groove(1).beats) / 2)
	return piece(
		id,
		box,
		() => {
			const g = music.groove(2)
			if (g.count !== lastCount) {
				lastCount = g.count
				if (near(world, cx)) music.playNote('xylophone', (g.count % 2 ? 1 : 0) !== (flip ? 1 : 0) ? 'E6' : 'B5', flip ? 0.07 : 0.12, 0.12)
			}
			const a = angle()
			moveTo(world, p, pivot.x + Math.sin(a) * ARM.r - WEIGHT.w / 2, pivot.y - Math.cos(a) * ARM.r - WEIGHT.h / 2)
		},
		(ctx, ox, oy) => {
			const px = pivot.x - ox
			const py = pivot.y - oy
			// Its body: a wooden pyramid, a scale up its front
			const bodyTop = py - 52
			for (let y = bodyTop; y < box.h; y++) {
				const half = Math.round(16 + (y - bodyTop) * 0.32)
				fill(ctx, art.INK, px - half - 1, y, half * 2 + 2, 1)
				fill(ctx, WOOD.base, px - half, y, half * 2, 1)
				fill(ctx, WOOD.light, px - half, y, 3, 1)
				fill(ctx, WOOD.dark, px + half - 4, y, 4, 1)
			}
			fill(ctx, art.INK, px - 18, bodyTop - 2, 36, 3)
			fill(ctx, '#f1e4c2', px - 6, bodyTop + 6, 12, 64)
			for (let i = 0; i < 9; i++) fill(ctx, WOOD.dark, px - (i % 2 ? 2 : 4), bodyTop + 10 + i * 7, i % 2 ? 4 : 8, 1)
			// The arm, swinging, and its weight
			const a = angle()
			const tip = { x: px + Math.sin(a) * ARM.tip, y: py - Math.cos(a) * ARM.tip }
			ctx.fillStyle = art.INK
			art.drawLine(ctx, Math.round(px), Math.round(py), Math.round(tip.x), Math.round(tip.y), 3)
			ctx.fillStyle = STEEL.base
			art.drawLine(ctx, Math.round(px), Math.round(py), Math.round(tip.x), Math.round(tip.y), 1)
			disc(ctx, art.INK, px, py, 5)
			disc(ctx, STEEL.base, px, py, 3.5)
			const wx = p.x - ox
			const wy = p.y - oy
			fill(ctx, art.INK, wx, wy, WEIGHT.w, WEIGHT.h)
			fill(ctx, BRASS.base, wx + 1, wy + 1, WEIGHT.w - 2, WEIGHT.h - 2)
			fill(ctx, BRASS.light, wx + 1, wy + 1, WEIGHT.w - 2, 2)
			fill(ctx, BRASS.dark, wx + 1, wy + WEIGHT.h - 4, WEIGHT.w - 2, 3)
			fill(ctx, BRASS.dark, wx + WEIGHT.w / 2 - 1, wy + 4, 2, 6)
		},
	)
}

// --- 6. Drumsticks ---------------------------------------------------------------

const STICK = { up: GY - 124, down: GY - 1, half: 4 }

interface SticksOptions {
	id: string
	/** Each stick's x, and how many beats late it comes down. */
	sticks: { x: number; offset: number }[]
	/** How many beats between its hits. */
	every: number
	voice: 'snare' | 'tom'
	note: string
}

function drumsticks(world: DemoWorld, o: SticksOptions) {
	const sticks = o.sticks.map((s) => ({ ...s, last: -1 }))
	const left = Math.min(...o.sticks.map((s) => s.x)) - 10
	const box = { x: left, y: GY - 420, w: Math.max(...o.sticks.map((s) => s.x)) + 10 - left, h: 424 }
	/** Where a stick's tip is, in its hit: slammed down, resting, back up, waiting, twitching. */
	const tipAt = (phase: number) => {
		if (phase < 0.08) return STICK.up + (STICK.down - STICK.up) * (phase / 0.08) ** 2
		if (phase < 0.25) return STICK.down - Math.round(Math.sin(((phase - 0.08) / 0.17) * Math.PI) * 4)
		if (phase < 0.6) return STICK.down + (STICK.up - STICK.down) * ((1 - Math.cos(((phase - 0.25) / 0.35) * Math.PI)) / 2)
		return STICK.up - (phase > 0.86 ? (Math.floor(phase * 80) % 2) * 2 : 0)
	}
	return piece(
		o.id,
		box,
		() => {
			const pl = world.player
			for (const s of sticks) {
				const g = music.groove(o.every, s.offset)
				if (g.count !== s.last && s.last !== -1 && near(world, s.x)) {
					music.playNote(o.voice, o.note, 0.35, 0.3, 0.04)
					world.dust(s.x, GY)
					world.shake(o.every > 1 ? 3 : 2)
				}
				s.last = g.count
				// Under it as it comes down, or while it's down: hurt
				const tip = tipAt(g.phase)
				if (g.phase < 0.25 && pl.hurt === 0 && Math.abs(pl.x - s.x) < STICK.half + 10 && pl.y - 32 < tip && pl.y - 2 > tip - 400) world.hurt(s.x)
			}
		},
		(ctx, ox, oy) => {
			for (const s of sticks) {
				const tip = tipAt(music.groove(o.every, s.offset).phase) - oy
				const x = s.x - ox
				// The stick, tapering to its tip, then its bead
				for (let y = 0; y < tip - 5; y++) {
					const half = tip - y < 26 ? 2 : 3
					fill(ctx, art.INK, x - half - 1, y, half * 2 + 3, 1)
					fill(ctx, '#ecca90', x - half, y, half * 2 + 1, 1)
					fill(ctx, '#c9a46a', x + half - 1, y, 2, 1)
				}
				disc(ctx, art.INK, x + 0.5, tip - 4, 5)
				disc(ctx, '#ecca90', x + 0.5, tip - 4, 3.6)
				fill(ctx, art.PAPER, x - 2, tip - 7, 1, 2)
			}
		},
	)
}

// --- 7. Guitar strings -----------------------------------------------------------

interface StringsOptions {
	id: string
	strings: { x: number; y: number; note: string; thick: number }[]
	w: number
	/** How fast it throws him up, and off a stomp. */
	bounce: number
	stomp: number
	/** Bass strings: a deep note under the twang. */
	deep: boolean
}

function guitarStrings(world: DemoWorld, o: StringsOptions) {
	const strings = o.strings.map((s, i) => ({ ...s, p: platform(`${o.id}-${i}`, s.x, s.y, o.w), wobble: 0, age: 0 }))
	for (const s of strings) world.platforms.push(s.p)
	const left = Math.min(...o.strings.map((s) => s.x)) - 14
	const top = Math.min(...o.strings.map((s) => s.y)) - 16
	const box = { x: left, y: top, w: Math.max(...o.strings.map((s) => s.x)) + o.w + 10 - left, h: Math.max(...o.strings.map((s) => s.y)) + 24 - top }
	let wasStomping = false
	return piece(
		o.id,
		box,
		() => {
			const pl = world.player
			for (const s of strings) {
				s.age++
				s.wobble *= 0.93
				if (pl.platform !== s.p) continue
				// Landed on it: twang, and off he springs, higher off a stomp
				pl.vy = wasStomping ? o.stomp : o.bounce
				pl.platform = null
				pl.jumps = 1
				s.wobble = wasStomping ? 7 : 4
				s.age = 0
				if (o.deep) {
					music.playNote('bass', s.note, wasStomping ? 0.45 : 0.35, 1.4)
					music.playNote('pluck', octave(s.note, 2), 0.12, 0.9)
				} else {
					music.playNote('pluck', s.note, wasStomping ? 0.35 : 0.25, 1.2)
					music.playNote('pluck', octave(s.note, 1), 0.08, 0.8)
				}
				if (wasStomping) world.shake(4)
			}
			wasStomping = pl.stomping
		},
		(ctx, ox, oy) => {
			for (const s of strings) {
				const x = s.p.x - ox
				const y = s.p.y - oy
				// The nut and the bridge it's stretched between
				for (const px of [x - 6, x + o.w]) {
					fill(ctx, art.INK, px, y - 3, 6, 14)
					fill(ctx, '#3d2a1c', px + 1, y - 2, 4, 12)
					fill(ctx, '#f1e8d4', px + 1, y - 2, 4, 2)
				}
				disc(ctx, art.INK, x - 9, y + 2, 3.5)
				disc(ctx, STEEL.base, x - 9, y + 2, 2)
				// The string, wobbling after it's twanged; a bass string wound, copper
				for (let i = 0; i < o.w; i++) {
					const u = i / o.w
					const dy = Math.round(s.wobble * Math.sin(Math.PI * u) * Math.sin(s.age * (o.deep ? 0.8 : 1.3)))
					const wound = s.thick > 2 ? (i % 2 ? '#c98a4b' : '#9c6332') : i % 3 === 0 && s.thick > 1 ? STEEL.dark : STEEL.base
					fill(ctx, art.INK, x + i, y + dy + s.thick, 1, 1)
					fill(ctx, wound, x + i, y + dy, 1, s.thick)
				}
			}
		},
	)
}

// --- 8. Harp ---------------------------------------------------------------------------

const HARP_NOTES = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5']
/** How fast a string throws him up as he brushes past it in the air. */
const HARP_LIFT = -5.4
const HARP_RED = '#d2453a'
const HARP_BLUE = '#3f6fd0'

/** A harp in a pit: brush a string in the air and it plucks, lifting him on to the next, up a scale. */
function harp(world: DemoWorld, x0: number, w: number) {
	const strings = HARP_NOTES.map((note, i) => {
		const t = i / (HARP_NOTES.length - 1)
		return { note, x: x0 + 40 + i * 32, top: Math.round(GY - 10 - t * 160), bottom: Math.round(GY + 90 - t * 60), armed: true, wobble: 0, age: 0 }
	})
	const column = x0 + w - 26
	const box = { x: x0, y: GY - 210, w, h: 340 }
	/** Where the neck runs, over the tops of the strings, curling. */
	const neckAt = (x: number) => {
		const t = clamp((x - x0 - 40) / (column - x0 - 40), 0, 1)
		return GY - 18 - t * 168 + Math.sin(t * Math.PI * 2) * 7
	}
	return piece(
		'harp',
		box,
		() => {
			const pl = world.player
			for (const s of strings) {
				s.age++
				s.wobble *= 0.94
				const touching = Math.abs(pl.x - s.x) < 7 && pl.y > s.top && pl.y - 40 < s.bottom
				if (!touching) {
					if (Math.abs(pl.x - s.x) > 9) s.armed = true
					continue
				}
				if (!s.armed || pl.platform) continue
				// Brushed in the air: it plucks, and lifts him
				s.armed = false
				s.wobble = 3
				s.age = 0
				pl.vy = Math.min(pl.vy, HARP_LIFT)
				pl.jumps = 1
				pl.stomping = false
				music.playNote('pluck', s.note, 0.22, 1.4)
				music.playNote('bell', octave(s.note, 1), 0.05, 1)
			}
		},
		(ctx, ox, oy) => {
			// The soundboard, along the strings' feet, a little wider than them
			for (let x = x0 + 24; x < column; x++) {
				const t = (x - x0 - 40) / (strings[strings.length - 1].x - x0 - 40)
				const y = GY + 90 - t * 60 - oy
				fill(ctx, art.INK, x - ox, y - 1, 1, 12)
				fill(ctx, WOOD.base, x - ox, y, 1, 10)
				fill(ctx, WOOD.light, x - ox, y, 1, 2)
				fill(ctx, WOOD.dark, x - ox, y + 8, 1, 2)
			}
			// The strings: every C red and every F blue, as on a real harp
			for (const s of strings) {
				const colour = s.note[0] === 'C' ? HARP_RED : s.note[0] === 'F' ? HARP_BLUE : '#f4ecd8'
				const len = s.bottom - s.top
				for (let y = 0; y < len; y++) {
					const dx = Math.round(s.wobble * Math.sin(Math.PI * (y / len)) * Math.sin(s.age * 1.1))
					fill(ctx, art.INK, s.x - ox + dx + 1, s.top - oy + y, 1, 1)
					fill(ctx, colour, s.x - ox + dx, s.top - oy + y, 1, 1)
				}
				// A peg where it meets the neck
				fill(ctx, art.INK, s.x - ox - 1, s.top - oy - 2, 3, 3)
				fill(ctx, BRASS.light, s.x - ox, s.top - oy - 1, 1, 1)
			}
			// The neck, curling over the top
			for (let x = x0 + 30; x < column + 6; x++) {
				const y = Math.round(neckAt(x) - oy)
				fill(ctx, art.INK, x - ox, y - 5, 1, 11)
				fill(ctx, WOOD.base, x - ox, y - 4, 1, 9)
				fill(ctx, WOOD.light, x - ox, y - 4, 1, 2)
				fill(ctx, WOOD.dark, x - ox, y + 3, 1, 2)
			}
			disc(ctx, art.INK, x0 + 30 - ox, neckAt(x0 + 30) - oy, 6)
			disc(ctx, WOOD.light, x0 + 30 - ox, neckAt(x0 + 30) - oy, 4.5)
			disc(ctx, WOOD.dark, x0 + 30 - ox, neckAt(x0 + 30) - oy, 2)
			// The column, gold, from the floor of the pit up to the neck, a crown on it
			const top = Math.round(neckAt(column) - oy) - 8
			fill(ctx, art.INK, column - ox - 5, top, 10, box.h - top)
			fill(ctx, BRASS.base, column - ox - 4, top + 1, 8, box.h - top)
			fill(ctx, BRASS.light, column - ox - 3, top + 1, 2, box.h - top)
			fill(ctx, BRASS.dark, column - ox + 2, top + 1, 2, box.h - top)
			for (let y = top + 24; y < box.h; y += 22) fill(ctx, BRASS.dark, column - ox - 4, y, 8, 2)
			fill(ctx, art.INK, column - ox - 8, top - 6, 16, 7)
			fill(ctx, BRASS.light, column - ox - 7, top - 5, 14, 5)
			for (const cx of [-6, -1, 4]) fill(ctx, BRASS.base, column - ox + cx, top - 9, 3, 4)
		},
	)
}

// --- 9. Hurdy-gurdy ----------------------------------------------------------------------

/** Its wheel: how big, how many seats on its rim, how wide each, and how many beats it takes to go round. */
const WHEEL = { r: 105, seats: 4, seat: 36, turn: 12 }

/** A hurdy-gurdy's wheel turning over a pit, droning, its seats carrying him up and over. */
function hurdyGurdy(world: DemoWorld, x0: number) {
	const c = { x: x0 + 150, y: GY - 30 }
	const seats = Array.from({ length: WHEEL.seats }, (_, i) => platform(`hurdy-${i}`, c.x, c.y, WHEEL.seat))
	for (const p of seats) world.platforms.push(p)
	const box = { x: c.x - WHEEL.r - 40, y: c.y - WHEEL.r - 20, w: WHEEL.r * 2 + 80, h: WHEEL.r * 2 + 120 }
	const turned = () => (music.groove(1).beats / WHEEL.turn) * Math.PI * 2
	let lastCount = -1
	return piece(
		'hurdy',
		box,
		() => {
			const g = music.groove(4)
			if (g.count !== lastCount) {
				lastCount = g.count
				// Its drone, a bar long, and a tune note over it
				if (near(world, c.x, 500)) {
					music.playNote('strings', 'D3', 0.07, 2.2)
					music.playNote('strings', 'A3', 0.05, 2.2)
					music.playNote('sax', ['D4', 'F4', 'A4', 'G4'][g.count % 4], 0.05, 0.9)
				}
			}
			const a = turned()
			seats.forEach((p, i) => {
				const ai = a + (i * Math.PI * 2) / WHEEL.seats
				moveTo(world, p, Math.round(c.x + Math.sin(ai) * WHEEL.r - WHEEL.seat / 2), Math.round(c.y - Math.cos(ai) * WHEEL.r))
			})
		},
		(ctx, ox, oy) => {
			const cx = c.x - ox
			const cy = c.y - oy
			const a = turned()
			// Its body, behind the wheel: a big wooden pear, a rose in it
			for (let y = -40; y < 150; y++) {
				const half = Math.round(Math.sqrt(Math.max(0, 1 - ((y - 55) / 95) ** 2)) * (y < 55 ? 90 : 130))
				if (!half) continue
				fill(ctx, art.INK, cx - half - 1, cy + y, half * 2 + 2, 1)
				fill(ctx, WOOD.dark, cx - half, cy + y, half * 2, 1)
				fill(ctx, WOOD.base, cx - half + 3, cy + y, half * 2 - 6, 1)
			}
			// The keybox across it, its keys going up and down with the tune
			fill(ctx, art.INK, cx - 100, cy + 40, 200, 18)
			fill(ctx, WOOD.light, cx - 99, cy + 41, 198, 16)
			for (let k = 0; k < 12; k++) {
				const down = Math.floor(music.groove(1).beats * 2 + k * 5) % 7 === 0 ? 2 : 0
				fill(ctx, art.INK, cx - 94 + k * 16, cy + 44 + down, 10, 10)
				fill(ctx, '#f4ead0', cx - 93 + k * 16, cy + 45 + down, 8, 8)
			}
			// The wheel: its rim, its spokes, turning
			for (let yy = -WHEEL.r - 6; yy <= WHEEL.r + 6; yy++)
				for (let xx = -WHEEL.r - 6; xx <= WHEEL.r + 6; xx++) {
					const d = Math.hypot(xx, yy)
					if (d > WHEEL.r + 5 || d < WHEEL.r - 5) continue
					ctx.fillStyle = d > WHEEL.r + 4 || d < WHEEL.r - 4 ? art.INK : xx + yy < 0 ? WOOD.light : WOOD.base
					ctx.fillRect(cx + xx, cy + yy, 1, 1)
				}
			for (let k = 0; k < 8; k++) {
				const ak = a + (k * Math.PI) / 4
				const ex = Math.round(cx + Math.sin(ak) * (WHEEL.r - 4))
				const ey = Math.round(cy - Math.cos(ak) * (WHEEL.r - 4))
				ctx.fillStyle = art.INK
				art.drawLine(ctx, cx, cy, ex, ey, 4)
				ctx.fillStyle = WOOD.light
				art.drawLine(ctx, cx, cy, ex, ey, 2)
			}
			// The crank on its hub, going round with it
			const crank = { x: Math.round(cx + Math.sin(a * 2) * 22), y: Math.round(cy - Math.cos(a * 2) * 22) }
			ctx.fillStyle = art.INK
			art.drawLine(ctx, cx, cy, crank.x, crank.y, 5)
			ctx.fillStyle = STEEL.base
			art.drawLine(ctx, cx, cy, crank.x, crank.y, 3)
			disc(ctx, art.INK, cx, cy, 9)
			disc(ctx, BRASS.base, cx, cy, 7.5)
			disc(ctx, BRASS.light, cx - 2, cy - 2, 2.5)
			fill(ctx, art.INK, crank.x - 3, crank.y - 6, 7, 12)
			fill(ctx, WOOD.dark, crank.x - 2, crank.y - 5, 5, 10)
			// The seats, hanging level on the rim: little wooden keys
			for (const p of seats) {
				const sx = p.x - ox
				const sy = p.y - oy
				fill(ctx, art.INK, sx + WHEEL.seat / 2 - 1, sy - 4, 3, 6)
				fill(ctx, art.INK, sx, sy, WHEEL.seat, 10)
				fill(ctx, '#f4ead0', sx + 1, sy + 1, WHEEL.seat - 2, 8)
				fill(ctx, art.PAPER, sx + 1, sy + 1, WHEEL.seat - 2, 1)
				fill(ctx, '#d9cba6', sx + 1, sy + 7, WHEEL.seat - 2, 2)
			}
		},
	)
}

// --- 10. Didgeridoo -----------------------------------------------------------------------

/** Its drones roll along the floor this fast, this high and wide, one every this many beats. */
const DRONE = { speed: 3.2, h: 18, half: 9, every: 2 }

/** A didgeridoo lying on a long floor, droning: each drone a wave rolling along it, to jump. */
function didgeridoo(world: DemoWorld, x0: number, w: number) {
	const mouth = x0 + 150
	const waves: { x: number; age: number }[] = []
	let lastCount = -1
	const box = { x: x0, y: GY - 50, w, h: 54 }
	return piece(
		'didgeridoo',
		box,
		() => {
			const g = music.groove(DRONE.every)
			if (g.count !== lastCount) {
				lastCount = g.count
				waves.push({ x: mouth, age: 0 })
				if (near(world, x0 + w / 2, 520)) {
					music.playNote('bass', 'D1', 0.2, 1.1)
					music.playNote('sub', 'D2', 0.25, 1)
				}
			}
			for (const v of waves) {
				v.x += DRONE.speed
				v.age++
			}
			while (waves.length && waves[0].x > x0 + w - 4) waves.shift()
			// Caught by one low down: hurt
			const pl = world.player
			if (pl.hurt === 0)
				for (const v of waves)
					if (Math.abs(pl.x - v.x) < DRONE.half + 6 && pl.y > GY - DRONE.h) {
						world.hurt(v.x - 10)
						break
					}
		},
		(ctx, ox, oy) => {
			const ground = GY - oy
			// The waves: the floor humping up, sound rings over it
			for (const v of waves) {
				const x = Math.round(v.x - ox)
				const grow = Math.min(1, v.age / 12)
				for (let k = 0; k < 3; k++) {
					const r = (6 + k * 6) * grow
					ctx.fillStyle = k === 2 ? '#d58a4a' : '#b8622e'
					for (let s = 0; s <= 10; s++) {
						const an = -Math.PI / 2 + (s / 10) * Math.PI
						const px = Math.round(x - 8 + Math.cos(an) * r * 0.8)
						const py = Math.round(ground - Math.max(0, Math.sin(an + Math.PI / 2) * r * 0.9))
						if (py < ground) ctx.fillRect(px, py, 2, 2)
					}
				}
				fill(ctx, art.INK, x - 12, ground - 4, 24, 4)
				fill(ctx, '#8a6a4c', x - 11, ground - 3, 22, 3)
				fill(ctx, '#a8865f', x - 8, ground - 3, 16, 1)
			}
			// The didgeridoo, lying on two rests, its far end flared, rings painted round it
			for (const rx of [mouth - 120, mouth - 30]) {
				fill(ctx, art.INK, rx - 5, ground - 10, 10, 10)
				fill(ctx, WOOD.dark, rx - 4, ground - 9, 8, 9)
			}
			for (let d = 0; d < 140; d++) {
				const x = mouth - 140 + d
				const half = Math.round(4 + d * 0.025 + (d > 128 ? (d - 128) * 0.5 : 0))
				const cy = ground - 16
				const ring = d % 22 < 3 && d > 10 && d < 130
				fill(ctx, art.INK, x - ox, cy - half - 1, 1, half * 2 + 2)
				fill(ctx, ring ? '#e9c27a' : '#9a5a2c', x - ox, cy - half, 1, half * 2)
				fill(ctx, ring ? '#f4dca0' : '#b97540', x - ox, cy - half, 1, 2)
				if (!ring && d % 22 === 11 && d > 10 && d < 130) {
					fill(ctx, '#f4ead0', x - ox, cy - 2, 1, 1)
					fill(ctx, '#f4ead0', x - ox, cy + 1, 1, 1)
				}
			}
			// Its mouthpiece, of beeswax
			fill(ctx, art.INK, mouth - 144, ground - 21, 5, 10)
			fill(ctx, '#3b2716', mouth - 143, ground - 20, 3, 8)
		},
	)
}

// --- 11. Theremin -----------------------------------------------------------------------------

/** Its pad: how wide, how low and high it goes. */
const THEREMIN = { pad: 280, low: GY - 10, high: GY - 170 }
const THEREMIN_SCALE = ['C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5', 'G5', 'A5', 'C6']

/**
 * A theremin on a ledge, and a long pad over the pit before it: the
 * nearer he comes to its antenna, the higher the pad, and the note.
 */
function theremin(world: DemoWorld, x0: number, ledge: number) {
	const p = platform('theremin', x0 + 20, THEREMIN.low, THEREMIN.pad)
	world.platforms.push(p)
	const antenna = { x: ledge + 58, top: THEREMIN.high - 150 }
	const box = { x: x0, y: antenna.top - 6, w: ledge + 90 - x0, h: GY + 20 - antenna.top }
	let step = -1
	/** How close he is, 0 far off to 1 at the pad's end by the antenna. */
	const near01 = () => {
		const pl = world.player
		if (pl.x < x0 - 60 || pl.x > ledge + 20) return pl.x > ledge ? 1 : 0
		// All the way up a little before its end, so he steps off level onto the ledge
		return clamp((pl.x - p.x) / (THEREMIN.pad - 40), 0, 1)
	}
	return piece(
		'theremin',
		box,
		() => {
			const n = near01()
			const target = THEREMIN.low + (THEREMIN.high - THEREMIN.low) * n
			moveTo(world, p, p.x, Math.abs(target - p.y) < 0.5 ? target : p.y + (target - p.y) * 0.12)
			// Its note, up the scale as the pad goes up
			const now = Math.round(((THEREMIN.low - p.y) / (THEREMIN.low - THEREMIN.high)) * (THEREMIN_SCALE.length - 1))
			if (now !== step) {
				if (step >= 0 && near(world, p.x + THEREMIN.pad / 2, 360)) music.playNote('whistle', THEREMIN_SCALE[clamp(now, 0, THEREMIN_SCALE.length - 1)], 0.12, 0.5)
				step = now
			}
		},
		(ctx, ox, oy) => {
			const t = world.tick()
			const level = clamp((THEREMIN.low - p.y) / (THEREMIN.low - THEREMIN.high), 0, 1)
			// Waves from the antenna, quicker the higher the note
			ctx.globalAlpha = 0.5
			for (let k = 0; k < 3; k++) {
				const r = ((t * (1 + level * 2) + k * 20) % 60) + 6
				ctx.fillStyle = '#b79be0'
				for (let s = 0; s < 14; s++) {
					const an = Math.PI * 0.6 + (s / 13) * Math.PI * 0.8
					ctx.fillRect(Math.round(antenna.x - ox + Math.cos(an) * r), Math.round(antenna.top + 40 - oy + Math.sin(an) * r * 0.6), 1, 1)
				}
			}
			ctx.globalAlpha = 1
			// The pad: a dark plank, a wave of light along it, finer the higher it is
			const px = p.x - ox
			const py = p.y - oy
			fill(ctx, art.INK, px, py, THEREMIN.pad, 9)
			fill(ctx, '#4a3c66', px + 1, py + 1, THEREMIN.pad - 2, 7)
			for (let i = 2; i < THEREMIN.pad - 2; i++) {
				const wy = Math.round(Math.sin(i * (0.08 + level * 0.25) - t * 0.2) * 2)
				fill(ctx, '#c9b6f2', px + i, py + 4 + wy, 1, 1)
			}
			// The cabinet, on legs, its pitch antenna up the right, its volume loop out the left
			const cx = ledge + 6 - ox
			const cy = THEREMIN.high - 46 - oy
			for (const lx of [cx + 6, cx + 50]) fill(ctx, art.INK, lx, cy + 26, 3, 20)
			fill(ctx, art.INK, cx, cy, 60, 28)
			fill(ctx, WOOD.base, cx + 1, cy + 1, 58, 26)
			fill(ctx, WOOD.light, cx + 1, cy + 1, 58, 2)
			fill(ctx, '#2e2a2e', cx + 8, cy + 9, 44, 12)
			for (let k = 0; k < 3; k++) {
				disc(ctx, art.INK, cx + 16 + k * 14, cy + 15, 4)
				disc(ctx, STEEL.base, cx + 16 + k * 14, cy + 15, 2.5)
			}
			fill(ctx, art.INK, antenna.x - ox - 1, antenna.top - oy, 4, cy - (antenna.top - oy))
			fill(ctx, STEEL.base, antenna.x - ox, antenna.top - oy, 2, cy - (antenna.top - oy))
			disc(ctx, art.INK, antenna.x - ox + 1, antenna.top - oy, 3)
			disc(ctx, STEEL.base, antenna.x - ox + 1, antenna.top - oy, 2)
			for (let k = 0; k < 9; k++) {
				const an = (k / 8) * Math.PI
				fill(ctx, art.INK, cx - 6 - Math.round(Math.sin(an) * 10), cy + 12 - Math.round(Math.cos(an) * 8), 2, 2)
			}
		},
	)
}

// --- 12. Drum kit ---------------------------------------------------------------------------

type DrumPiece = 'kick' | 'hihat' | 'floor' | 'snare' | 'tom' | 'crash'
/** Each drum's left end, top, width, and what it is: drums bounce him, cymbals just ring. */
interface Drum {
	kind: DrumPiece
	x: number
	y: number
	w: number
	note: string
}
const DRUM_WRAP = { base: '#c23b3b', light: '#e8706a', dark: '#8a2323' }
const DRUM_BOUNCE = -7.8
const KICK_BOUNCE = -8.6
const DRUM_STOMP = -9.8

/** A whole drum kit over a pit, to bounce up, drum to drum, to the crash cymbal at the top. */
function drumKit(world: DemoWorld, x0: number) {
	const drums: Drum[] = [
		{ kind: 'kick', x: x0 + 20, y: GY - 40, w: 76, note: 'C2' },
		{ kind: 'hihat', x: x0 + 118, y: GY - 70, w: 44, note: 'C4' },
		{ kind: 'floor', x: x0 + 184, y: GY - 80, w: 52, note: 'G2' },
		{ kind: 'snare', x: x0 + 262, y: GY - 110, w: 46, note: 'C4' },
		{ kind: 'tom', x: x0 + 336, y: GY - 140, w: 40, note: 'C3' },
		{ kind: 'tom', x: x0 + 404, y: GY - 166, w: 40, note: 'E3' },
		{ kind: 'crash', x: x0 + 478, y: GY - 196, w: 66, note: 'C4' },
	]
	const pads = drums.map((d, i) => ({ ...d, p: platform(`drum-${i}`, d.x, d.y, d.w), hit: 99, on: false }))
	for (const d of pads) world.platforms.push(d.p)
	const box = { x: x0, y: GY - 230, w: 600, h: 360 }
	let wasStomping = false
	let lastBeat = -1
	const hatOpen = () => {
		const g = music.groove(1)
		return g.phase > 0.5 ? 1 : 0
	}
	return piece(
		'drums',
		box,
		() => {
			const pl = world.player
			// The hi-hat opens on the offbeat and snaps shut on the beat
			const g = music.groove(1)
			if (g.count !== lastBeat) {
				lastBeat = g.count
				if (near(world, x0 + 300, 420)) music.playNote('hat', 'C4', 0.12, 0.08)
			}
			for (const d of pads) {
				d.hit++
				if (d.kind === 'hihat') moveTo(world, d.p, d.p.x, d.y - hatOpen() * 14)
				const on = pl.platform === d.p
				const landed = on && !d.on
				d.on = on
				if (landed) {
					d.hit = 0
					const voice = d.kind === 'floor' || d.kind === 'tom' ? 'tom' : d.kind === 'hihat' ? 'openHat' : d.kind
					music.playNote(voice, d.note, wasStomping ? 0.45 : 0.32, d.kind === 'crash' ? 1.6 : 0.5)
					if (d.kind === 'kick' || d.kind === 'snare' || d.kind === 'floor' || d.kind === 'tom') {
						pl.vy = wasStomping ? DRUM_STOMP : d.kind === 'kick' ? KICK_BOUNCE : DRUM_BOUNCE
						pl.platform = null
						pl.jumps = 1
						if (wasStomping || d.kind === 'kick') world.shake(4)
					}
				}
			}
			wasStomping = pl.stomping
		},
		(ctx, ox, oy) => {
			const floorY = box.h
			const stand = (x: number, from: number) => {
				fill(ctx, art.INK, x - 1, from, 3, floorY - from)
				fill(ctx, STEEL.base, x, from, 1, floorY - from)
			}
			for (const d of pads) {
				const x = d.p.x - ox
				const y = d.p.y - oy
				const sink = d.hit < 8 ? 2 - Math.abs(d.hit - 2) * 0.5 : 0
				if (d.kind === 'kick') {
					// On its side, its front head facing out: a big circle, a note on it
					const r = d.w / 2
					const cx = x + r
					const cy = y + r + sink
					disc(ctx, art.INK, cx, cy, r + 1)
					disc(ctx, DRUM_WRAP.base, cx, cy, r)
					disc(ctx, STEEL.base, cx, cy, r - 3)
					disc(ctx, '#f4efe2', cx, cy, r - 6)
					disc(ctx, art.INK, cx - 4, cy + 6, 6)
					fill(ctx, art.INK, cx + 1, cy - 14, 2, 20)
					fill(ctx, art.INK, cx + 2, cy - 14, 6, 2)
					fill(ctx, art.INK, cx + 7, cy - 13, 2, 4)
					for (const s of [-1, 1]) {
						fill(ctx, art.INK, cx + s * (r - 4) - 1, cy + r - 6, 3, floorY - (cy + r - 6))
					}
					continue
				}
				if (d.kind === 'hihat' || d.kind === 'crash') {
					// Cymbals: flat brass discs on a stand, the crash tipping when it's hit
					const mid = x + d.w / 2
					stand(mid, y + 3)
					const tilt = d.kind === 'crash' ? Math.sin(d.hit * 0.5) * Math.exp(-d.hit * 0.08) * 6 : 0
					const plate = (py: number) => {
						for (let i = 0; i < d.w; i++) {
							const dy = Math.round(((i - d.w / 2) / d.w) * tilt)
							fill(ctx, art.INK, x + i, py + dy - 1, 1, 5)
							fill(ctx, BRASS.base, x + i, py + dy, 1, 3)
							fill(ctx, BRASS.light, x + i, py + dy, 1, 1)
						}
						fill(ctx, art.INK, mid - 4, py - 3, 8, 3)
						fill(ctx, BRASS.dark, mid - 3, py - 2, 6, 2)
					}
					plate(y)
					if (d.kind === 'hihat') plate(d.y + 6)
					continue
				}
				// A drum: its shell wrapped red, chrome hoops, a white head on top, on a stand
				const h = d.kind === 'floor' ? 34 : d.kind === 'snare' ? 16 : 24
				stand(x + d.w / 2, y + h)
				if (d.kind === 'floor') {
					stand(x + 5, y + h)
					stand(x + d.w - 5, y + h)
				}
				fill(ctx, art.INK, x - 1, y + sink - 1, d.w + 2, h + 2)
				fill(ctx, DRUM_WRAP.base, x, y + sink, d.w, h)
				fill(ctx, DRUM_WRAP.light, x + 2, y + sink, 3, h)
				fill(ctx, DRUM_WRAP.dark, x + d.w - 5, y + sink, 3, h)
				for (let lx = x + 6; lx < x + d.w - 4; lx += 10) fill(ctx, STEEL.dark, lx, y + sink + 4, 2, h - 8)
				fill(ctx, STEEL.base, x - 1, y + sink, d.w + 2, 2)
				fill(ctx, STEEL.base, x - 1, y + sink + h - 2, d.w + 2, 2)
				fill(ctx, '#f4efe2', x, y + sink - 1, d.w, 1)
			}
		},
	)
}

// --- 13. Accordions ---------------------------------------------------------------------------

/** How far their bellows close and open, how wide they are, and how many beats a squeeze takes. */
const SQUEEZE = { low: 30, high: 120, w: 52, every: 4 }
const ACCORDION_CHORDS = [
	['C4', 'E4', 'G4'],
	['F4', 'A4', 'C5'],
	['G4', 'B4', 'D5'],
]

/** Three accordions standing in a pit, opening and shutting in turn: lifts, one after another. */
function accordions(world: DemoWorld, x0: number) {
	const base = GY + 40
	const boxes = [0, 1, 2].map((i) => ({
		x: x0 + 50 + i * 130,
		offset: (i * SQUEEZE.every) / 3,
		p: platform(`accordion-${i}`, x0 + 50 + i * 130, base - SQUEEZE.low, SQUEEZE.w),
		last: -1,
	}))
	for (const b of boxes) world.platforms.push(b.p)
	const box = { x: x0, y: base - SQUEEZE.high - 20, w: 430, h: SQUEEZE.high + 80 }
	const height = (offset: number) => {
		const ph = music.groove(SQUEEZE.every, offset).phase
		return SQUEEZE.low + ((SQUEEZE.high - SQUEEZE.low) * (1 - Math.cos(ph * Math.PI * 2))) / 2
	}
	return piece(
		'accordions',
		box,
		() => {
			boxes.forEach((b, i) => {
				const g = music.groove(SQUEEZE.every, b.offset)
				if (g.count !== b.last) {
					// Opening out: its chord
					if (b.last !== -1 && near(world, b.p.x, 360))
						for (const n of ACCORDION_CHORDS[i]) {
							music.playNote('square', n, 0.035, 1.4)
							music.playNote('sawtooth', octave(n, -1), 0.02, 1.4)
						}
					b.last = g.count
				}
				moveTo(world, b.p, b.p.x, Math.round(base - height(b.offset)))
			})
		},
		(ctx, ox, oy) => {
			for (const b of boxes) {
				const x = b.p.x - ox
				const top = b.p.y - oy
				const bottom = base - oy
				const w = SQUEEZE.w
				// The bellows between its two ends: pleats, opening out and squashing up
				const span = bottom - 14 - (top + 14)
				const pleats = 8
				for (let k = 0; k < pleats; k++) {
					const y0 = top + 14 + (span * k) / pleats
					const y1 = top + 14 + (span * (k + 1)) / pleats
					fill(ctx, art.INK, x + 1, y0, w - 2, y1 - y0 + 1)
					fill(ctx, k % 2 ? '#a3262e' : '#d0454a', x + 2, y0 + 1, w - 4, y1 - y0 - 1)
					fill(ctx, '#f4ead0', x + 2, y0 + 1, 3, 1)
					fill(ctx, '#f4ead0', x + w - 5, y0 + 1, 3, 1)
				}
				// Its top, the end he stands on, a keyboard along its face
				fill(ctx, art.INK, x, top, w, 15)
				fill(ctx, '#2e2a2e', x + 1, top + 1, w - 2, 13)
				fill(ctx, BRASS.base, x + 1, top + 1, w - 2, 2)
				for (let k = 0; k < 8; k++) {
					fill(ctx, '#f8f4e6', x + 3 + k * 6, top + 4, 5, 9)
					if (k % 7 !== 2 && k % 7 !== 6 && k < 7) fill(ctx, art.INK, x + 7 + k * 6, top + 4, 3, 5)
				}
				// Its bottom, its buttons
				fill(ctx, art.INK, x, bottom - 15, w, 15)
				fill(ctx, '#2e2a2e', x + 1, bottom - 14, w - 2, 13)
				for (let k = 0; k < 6; k++) disc(ctx, '#f4ead0', x + 8 + k * 7, bottom - 7, 1.5)
			}
		},
	)
}

// --- The otamatone, a friend who cheers him on -----------------------------------------------------

const CHEERS = ['YAY!', 'WOO!', 'NICE ONE!', 'GO BLIP!', 'AMAZING!', 'YOU ROCK!', 'SO COOL!']
const OTAMA = { head: '#f29bbd', light: '#fbd0e0', dark: '#cc6f93' }
/** It hops to the next spot this soon before he gets there, and takes this long over it. */
const HOP = { ahead: 230, ticks: 42, high: 70 }

/** A spot it waits at, and what it says when it gets there (a cheer, if nothing). */
interface Perch {
	x: number
	y: number
	say?: string
}

/**
 * An otamatone, a little friend: it waits ahead at each new instrument,
 * hops on to the next as he gets close, cheering, and squeaks as he jumps.
 */
function otamatone(world: DemoWorld, perches: Perch[]) {
	const at = { x: perches[0].x, y: perches[0].y }
	let perch = 0
	let hop: { from: { x: number; y: number }; to: Perch; age: number } | null = null
	let speech: { text: string; age: number } | null = null
	let mouth = 0
	let squash = 0
	let met = false
	let wasHurt = 0
	let wasRising = false
	let cheer = 0
	/** Sings: a run of notes, each scooped into, the way you slide up its stem. */
	const sing = (notes: string[], gap = 0.11) => {
		notes.forEach((n, i) => music.playNote('sax', n, 0.09, gap * 1.6, i * gap))
		mouth = 1
	}
	const say = (text: string) => {
		speech = { text, age: 0 }
	}
	const body = createController({
		init: () => ({
			id: 'demo-otamatone',
			type: 'npc',
			x: () => Math.round(at.x) - 16,
			y: () => Math.round(at.y) - 72,
			width: () => 32,
			height: () => 74,
		}),
		onEnterFrame: () => {
			const pl = world.player
			const close = Math.abs(pl.x - at.x) < 420
			if (!met && Math.abs(pl.x - at.x) < 160) {
				met = true
				say(perches[0].say ?? 'HI!')
				sing(['G4', 'C5', 'E5'])
			}
			// On to the next spot as he gets near it
			let want = perch
			while (want + 1 < perches.length && pl.x > perches[want + 1].x - HOP.ahead) want++
			if (want !== perch && !hop && met) {
				hop = { from: { x: at.x, y: at.y }, to: perches[want], age: 0 }
				perch = want
				squash = 4
				sing(['C5', 'G5'], 0.08)
			}
			if (hop) {
				hop.age++
				const t = Math.min(1, hop.age / HOP.ticks)
				at.x = hop.from.x + (hop.to.x - hop.from.x) * t
				at.y = hop.from.y + (hop.to.y - hop.from.y) * t - Math.sin(Math.PI * t) * (HOP.high + Math.abs(hop.to.y - hop.from.y) * 0.4)
				if (t >= 1) {
					at.x = hop.to.x
					at.y = hop.to.y
					squash = 5
					say(hop.to.say ?? CHEERS[cheer++ % CHEERS.length])
					sing(hop.to.say ? ['C5', 'E5', 'G5', 'C6', 'G5', 'C6'] : ['E5', 'G5', 'C6'])
					hop = null
				}
			}
			// Ouch for him
			if (pl.hurt > 0 && wasHurt === 0 && close) {
				say('OOF!')
				sing(['E5', 'C5', 'G4'], 0.13)
			}
			wasHurt = pl.hurt
			// A squeak when he jumps nearby, higher the higher he is
			const rising = pl.vy < -3 && !pl.platform
			if (rising && !wasRising && close && !speech) {
				const n = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6'][clamp(Math.round((GY - pl.y) / 40), 0, 5)]
				music.playNote('sax', n, 0.05, 0.18)
				mouth = Math.max(mouth, 0.6)
			}
			wasRising = rising
			if (speech && ++speech.age > 100) speech = null
			mouth *= 0.9
			squash *= 0.8
		},
		draw: ({ ctx }) => {
			const pl = world.player
			// Feet at (16, 72): its head down on the ground, its stem up, a note's flag on top
			const t = world.tick()
			const sway = hop ? 0 : Math.sin(music.groove(1).beats * Math.PI) * 2
			const sq = Math.round(squash)
			const cx = 16
			const cy = 72 - 11 + sq
			const rx = 11 + Math.round(sq / 2)
			const ry = 11 - Math.round(sq / 2)
			// The stem, bending with the sway
			for (let y = 0; y < 44 - sq; y++) {
				const sx = Math.round(cx + (sway * y) / 44)
				fill(ctx, art.INK, sx - 2, cy - ry - y, 4, 1)
				fill(ctx, '#3a3438', sx - 1, cy - ry - y, 1, 1)
			}
			const tip = { x: Math.round(cx + sway), y: cy - ry - 44 + sq }
			fill(ctx, art.INK, tip.x - 2, tip.y - 2, 4, 4)
			fill(ctx, art.INK, tip.x + 1, tip.y - 1, 4, 2)
			fill(ctx, art.INK, tip.x + 4, tip.y + 1, 3, 2)
			fill(ctx, art.INK, tip.x + 6, tip.y + 3, 2, 4)
			// The head
			for (let yy = -ry - 1; yy <= ry + 1; yy++)
				for (let xx = -rx - 1; xx <= rx + 1; xx++) {
					const d = (xx / (rx + 0.5)) ** 2 + (yy / (ry + 0.5)) ** 2
					if (d > 1.18) continue
					ctx.fillStyle = d > 0.95 ? art.INK : xx + yy < -6 ? OTAMA.light : yy > ry - 3 ? OTAMA.dark : OTAMA.head
					ctx.fillRect(cx + xx, cy + yy, 1, 1)
				}
			// Its eyes, on him; its mouth, open as it sings
			const look = clamp(Math.round((pl.x - at.x) / 60), -1, 1)
			const blink = t % 180 < 6
			for (const ex of [-4, 3]) {
				fill(ctx, art.INK, cx + ex + look, cy - 5, 2, blink ? 1 : 3)
			}
			const open = Math.round(mouth * 6)
			fill(ctx, art.INK, cx - 3, cy + 1, 7, 2 + open)
			if (open > 1) fill(ctx, '#b02a3a', cx - 2, cy + 2, 5, open)
			fill(ctx, '#e86f96', cx - 9, cy - 1, 3, 2)
			fill(ctx, '#e86f96', cx + 7, cy - 1, 3, 2)
		},
	})
	const bubble = createController({
		init: () => ({
			id: 'demo-otamatone-speech',
			type: 'speech',
			x: () => Math.round(at.x) - 40,
			y: () => Math.round(at.y) - 100,
			width: () => 80,
			height: () => 24,
		}),
		draw: ({ ctx }) => {
			if (!speech) return
			const w = art.textWidth(speech.text) + 10
			const x = 40 - Math.round(w / 2)
			const pop = speech.age < 4 ? 1 : 0
			fill(ctx, art.INK, x + 1 - pop, 0 - pop, w - 2 + pop * 2, 15 + pop * 2)
			fill(ctx, art.INK, x - pop, 1 - pop, w + pop * 2, 13 + pop * 2)
			fill(ctx, art.PAPER, x + 1, 1, w - 2, 13)
			fill(ctx, art.INK, 37, 15, 6, 2)
			fill(ctx, art.INK, 38, 17, 4, 2)
			fill(ctx, art.PAPER, 38, 14, 4, 2)
			fill(ctx, art.PAPER, 39, 16, 2, 1)
			art.drawText(ctx, speech.text, x + 5, 4, art.INK, 1, false)
		},
	})
	return [body, bubble]
}

// --- The strip, laid out left to right -------------------------------------------------

interface Stage {
	x: number
	w: number
	y: number
}
const stages: Stage[] = []
const signs: { id: string; text: string; x: number; y?: number }[] = []
const pieces: ((world: DemoWorld) => Controller)[] = []
/** They start where the level's floor ends, under the riser, and carry it on. */
const LEVEL_FLOOR = STAGES[STAGES.length - 1]
let at = Math.round(wx(LEVEL_FLOOR.x + LEVEL_FLOOR.w / 2))

/** Ground, or a ledge, from here on; where it starts. */
function ground(w: number, y = GY) {
	stages.push({ x: at, w, y })
	at += w
	return at - w
}
/** A pit, and what's over it, its plaque on the ground just before it. */
function pit(w: number, id: string, text: string, make: (world: DemoWorld, x: number) => Controller, signAt = -55) {
	const x = at
	signs.push({ id, text, x: x + signAt })
	pieces.push((world) => make(world, x))
	at += w
}

const DEMO_SIGN = ground(260) + 110

// 1. Piano keys, then scale stairs
const SCALE = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5']
pit(196, 'piano', 'PIANO KEYS', (world, x) =>
	pianoKeys(world, { id: 'piano', keys: SCALE.map((note, i) => ({ x: x + i * 14, y: GY, note })), key: 14, shake: 22, give: 42, floating: false }),
)
ground(150)
pit(170, 'stairs', 'SCALE STAIRS', (world, x) =>
	pianoKeys(world, { id: 'stairs', keys: SCALE.slice(7).concat('C6').map((note, i) => ({ x: x + 4 + i * 20, y: GY - 10 - i * 10, note })), key: 18, shake: 8, give: 20, floating: true }),
)
ground(120, GY - 90)
ground(150)

// 2. Beat blocks, then tricky ones
pit(300, 'beat', 'BEAT BLOCKS', (world, x) =>
	beatBlocks(world, { id: 'beat', blocks: Array.from({ length: 6 }, (_, i) => ({ x: x + 24 + i * 46, y: GY - 6 - (i % 3) * 8, set: i % 2 })), sets: 2, every: 2, w: BEAT_BLOCK.w }),
)
ground(150)
const TRICKY = [0, -16, -32, -16, 0, -20, -40, -20, -4]
/** How many beats each tricky set stays: a beat and a half, so the swaps fall on and off the beat. */
const TRICKY_EVERY = 1.5
pit(560, 'tricky', 'TRICKY BEATS', (world, x) =>
	beatBlocks(world, { id: 'tricky', blocks: TRICKY.map((dy, i) => ({ x: x + 20 + i * 58, y: GY - 6 + dy, set: i % 3 })), sets: 3, every: TRICKY_EVERY, w: 22 }),
)
ground(150)

// 3. Tubas, then a trumpet blowing across
pit(360, 'tuba', 'TUBA UPDRAFT', (world, x) => tubas(world, x, 360))
ground(240)
pit(300, 'gust', 'TRUMPET GUST', (world, x) => trumpet(world, x, 300), -160)
ground(230)

// 4. The trombone on its side, then one standing up as a lift
pit(230, 'trombone', 'TROMBONE SLIDE', (world, x) => trombone(world, x - 230, x), -192)
ground(150)
{
	const x = ground(140)
	signs.push({ id: 'lift', text: 'TROMBONE LIFT', x: x - 60 })
	pieces.push((world) => tromboneLift(world, x + 118))
}
ground(140, LIFT.high)
ground(150)

// 5. A metronome, then twins
pit(220, 'metronome', 'METRONOME', (world, x) => metronome(world, 'metronome', x + 110))
ground(150)
pit(400, 'twins', 'TWIN METRONOMES', (world, x) => {
	const a = metronome(world, 'twin-a', x + 110)
	world.addController(a)
	return metronome(world, 'twin-b', x + 290, true)
}, -70)
ground(150)

// 6. Drumsticks, then a drum roll
{
	const x = ground(560)
	signs.push({ id: 'sticks', text: 'DRUMSTICKS', x: x + 100 })
	pieces.push((world) => drumsticks(world, { id: 'sticks', sticks: [0, 1, 2].map((i) => ({ x: x + 190 + i * 110, offset: (i * 2) / 3 })), every: 2, voice: 'snare', note: 'C4' }))
	const y = ground(460)
	signs.push({ id: 'roll', text: 'DRUM ROLL', x: y + 60 })
	pieces.push((world) => drumsticks(world, { id: 'roll', sticks: [0, 1, 2, 3].map((i) => ({ x: y + 150 + i * 70, offset: (i % 2) / 2 })), every: 1, voice: 'tom', note: 'G2' }))
}

// 7. Guitar strings, then bass strings
pit(430, 'strings', 'GUITAR STRINGS', (world, x) =>
	guitarStrings(world, {
		id: 'strings',
		strings: ['E3', 'A3', 'D4', 'G4'].map((note, i) => ({ x: x + 18 + i * 104, y: GY - 4 - i * 40, note, thick: i < 2 ? 2 : 1 })),
		w: 74,
		bounce: -7.6,
		stomp: -9.6,
		deep: false,
	}),
)
ground(200, GY - 164)
ground(150)
pit(420, 'bass', 'BASS STRINGS', (world, x) =>
	guitarStrings(world, {
		id: 'bass',
		strings: [
			{ x: x + 20, y: GY - 4, note: 'E1', thick: 3 },
			{ x: x + 190, y: GY - 44, note: 'A1', thick: 3 },
		],
		w: 110,
		bounce: -9,
		stomp: -12.5,
		deep: true,
	}),
)
ground(220, GY - 210)
ground(150)

// The band at the end, and a friend cheering him on through it
const perches: Perch[] = []
/** Ground, the friend waiting at its start. */
function stop(w: number, say?: string) {
	const x = ground(w)
	perches.push({ x: x + 30, y: GY, say })
	return x
}
stop(260, 'HI BLIP!')
pit(380, 'harp', 'HARP', (world, x) => harp(world, x, 380))
ground(120, GY - 170)
stop(150)
pit(300, 'hurdy', 'HURDY GURDY', (world, x) => hurdyGurdy(world, x))
stop(150)
{
	const x = ground(560)
	signs.push({ id: 'didgeridoo', text: 'DIDGERIDOO', x: x - 55 })
	pieces.push((world) => didgeridoo(world, x, 560))
}
stop(150)
pit(310, 'theremin', 'THEREMIN', (world, x) => theremin(world, x, x + 310))
ground(170, THEREMIN.high)
stop(150)
pit(600, 'drums', 'DRUM KIT', (world, x) => drumKit(world, x))
ground(140, GY - 200)
stop(150)
pit(430, 'accordions', 'ACCORDIONS', (world, x) => accordions(world, x))

// Up on the last ledge, the end, the friend, and the slingshot home
const FINAL = { x: ground(300, GY - 60), y: GY - 60 }
perches.push({ x: FINAL.x + 110, y: FINAL.y, say: 'YOU DID IT!' })
signs.push({ id: 'end', text: 'END OF DEMOS', x: FINAL.x + 50, y: FINAL.y })
/** Where the slingshot stands, its middle: at the end of everything. */
export const SLINGSHOT_X = FINAL.x + 200

/** Where Blip starts, with `?demo`: just short of the sign. */
export const START_AT = { x: DEMO_SIGN - 60, y: GY }
/** How far the world goes, with the demos. */
export const END = at + 120

export function startAt(player: DemoPlayer) {
	player.x = START_AT.x
	player.y = START_AT.y - 40
	player.safe = { x: START_AT.x, y: START_AT.y }
}

export function build(world: DemoWorld) {
	stages.forEach((s, i) => {
		world.addStage(s.x, s.w, s.y)
		// A ledge over the ground beside it has sides he can't walk through
		const before = stages[i - 1]
		const after = stages[i + 1]
		if (before && s.y < before.y && before.x + before.w === s.x) world.addWall(s.x, s.y, GY + 400, 'right')
		if (after && s.y < after.y && after.x === s.x + s.w) world.addWall(s.x + s.w, s.y, GY + 400, 'left')
		if (before && before.x + before.w < s.x && s.y < GY) world.addWall(s.x, s.y, GY + 400, 'right')
	})
	world.addController(demoZoneSign(DEMO_SIGN), ...pieces.map((make) => make(world)), ...signs.map((s) => plaque(s.id, s.text, s.x, s.y)), ...otamatone(world, perches))
}

/** A big sign over the way in: DEMO ZONE, a note either side. */
function demoZoneSign(x: number) {
	const SIZE = 2
	const text = 'DEMO ZONE'
	const W = art.textWidth(text, SIZE) + 36
	const BOARD = 26
	const POST = 30
	const H = BOARD + POST
	return createController({
		init: () => ({
			id: 'demo-zone-sign',
			type: 'sign',
			x: () => x - Math.round(W / 2),
			y: () => GY - H,
			width: () => W,
			height: () => H,
		}),
		draw: ({ ctx }) => {
			// Two posts into the ground
			for (const px of [10, W - 14]) {
				fill(ctx, art.INK, px, BOARD - 2, 4, POST + 2)
				fill(ctx, WOOD.dark, px + 1, BOARD - 2, 2, POST + 2)
			}
			// The board: ink, wood with a light top edge, a cream panel
			fill(ctx, art.INK, 1, 0, W - 2, BOARD)
			fill(ctx, art.INK, 0, 1, W, BOARD - 2)
			fill(ctx, WOOD.base, 1, 1, W - 2, BOARD - 2)
			fill(ctx, WOOD.light, 1, 1, W - 2, 1)
			fill(ctx, WOOD.dark, 1, BOARD - 2, W - 2, 1)
			fill(ctx, art.INK, 3, 3, W - 6, BOARD - 6)
			fill(ctx, '#f4ead0', 4, 4, W - 8, BOARD - 8)
			// Gold stripes top and bottom of the panel
			for (let i = 6; i < W - 6; i += 6) {
				fill(ctx, BRASS.base, i, 5, 3, 2)
				fill(ctx, BRASS.base, i, BOARD - 7, 3, 2)
			}
			art.drawText(ctx, text, 18, 9, art.INK, SIZE, false)
			// A note each side
			for (const nx of [7, W - 13]) {
				fill(ctx, art.RED, nx, 15, 4, 3)
				fill(ctx, art.RED, nx + 3, 8, 1, 8)
				fill(ctx, art.RED, nx + 4, 8, 2, 1)
				fill(ctx, art.RED, nx + 5, 9, 1, 2)
			}
		},
	})
}
