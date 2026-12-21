// The DJ set's gear to play on: turntables, the mixer's faders and
// crossfader, subwoofers, a step sequencer and a crate flinging records.
import * as art from '../art'
import type { Platform } from '../game'
import * as music from '../music/music'
import { clamp, disc, fill, GEAR, GY, launch, moveTo, near, NEON, NEONS, pedestal, piece, platform, setSolid, smooth, STEEL, type DjWorld } from './kit'
import { scratch } from './scratch'

const TAU = Math.PI * 2

// --- Turntables --------------------------------------------------------------------------

/**
 * The decks: how wide each is, its top, the lip before its record, and the
 * record's width; how fast the first one's record turns (carrying him
 * along), and how hard the second one's is scratched, back and forth on
 * every beat.
 */
const DECK = { w: 190, top: GY - 24, lip: 12, record: 130, spin: 1.3, scratch: 3.4 }
export const TURNTABLES_W = 460

/**
 * Two turntables standing in a pit, their records platforms that carry him
 * round: the first turning steady, the second being scratched back and
 * forth. Run on a record and you scratch it.
 */
export function turntables(world: DjWorld, x0: number) {
	const decks = [
		{ x: x0 + 40, scratched: false },
		{ x: x0 + 270, scratched: true },
	].map((d, i) => {
		const lip = platform(`deck-${i}-lip`, d.x, DECK.top, DECK.lip)
		const record = platform(`deck-${i}-record`, d.x + DECK.lip, DECK.top, DECK.record)
		const rest = platform(`deck-${i}-arm`, d.x + DECK.lip + DECK.record, DECK.top, DECK.w - DECK.lip - DECK.record)
		world.platforms.push(lip, record, rest)
		world.addWall(d.x, DECK.top, GY + 400, 'right')
		world.addWall(d.x + DECK.w, DECK.top, GY + 400, 'left')
		return { ...d, record, speed: 0, turned: 0, on: false }
	})
	const box = { x: x0, y: DECK.top - 30, w: TURNTABLES_W, h: GY + 70 - (DECK.top - 30) }
	const pl = world.player
	let lastWay = 1
	return piece(
		'turntables',
		box,
		() => {
			const beats = music.groove(1).beats
			const hear = near(world, x0 + TURNTABLES_W / 2, 360)
			for (const d of decks) {
				d.speed = d.scratched ? DECK.scratch * Math.sin(TAU * beats) : DECK.spin
				d.turned += d.speed
				const on = pl.platform === d.record
				if (on) pl.x += d.speed
				// The needle dropped: a crackle
				if (on && !d.on) scratch(1.5, 0.35, 0.12)
				d.on = on
				// Running on it scratches it, the faster the higher
				if (on && Math.abs(pl.vx) > 0.4 && world.tick() % 5 === 0) scratch(pl.vx * 1.2, 0.6)
				// The scratched one: wicka, each way
				if (d.scratched && hear) {
					const way = Math.sign(d.speed)
					if (Math.abs(d.speed) > DECK.scratch * 0.5 && way !== lastWay) {
						lastWay = way
						scratch(d.speed, 0.4, 0.11)
					}
				}
			}
		},
		(ctx, ox, oy) => {
			for (const d of decks) {
				const x = d.x - ox
				const y = DECK.top - oy
				const h = box.h - y
				// The deck: a black slab, a lighter top edge
				fill(ctx, art.INK, x, y - 1, DECK.w, h + 1)
				fill(ctx, GEAR.body, x + 1, y, DECK.w - 2, h)
				fill(ctx, GEAR.edge, x + 1, y + 5, DECK.w - 2, 1)
				fill(ctx, GEAR.dark, x + 1, y + 6, DECK.w - 2, 2)
				// The record, seen edge on, its grooves running round with it
				const rx = x + DECK.lip
				fill(ctx, art.INK, rx, y - 1, DECK.record, 6)
				ctx.fillStyle = '#4a4a55'
				const shift = ((Math.round(d.turned) % 9) + 9) % 9
				for (let i = shift - 9; i < DECK.record; i += 9) {
					if (i >= 0 && i + 4 <= DECK.record) ctx.fillRect(rx + i, y + 1, 4, 1)
					const j = i + 4
					if (j >= 0 && j + 3 <= DECK.record) ctx.fillRect(rx + j, y + 3, 3, 1)
				}
				// Its label, and the spindle
				const mid = rx + DECK.record / 2
				fill(ctx, d.scratched ? NEON.pink : NEON.amber, mid - 10, y, 20, 4)
				fill(ctx, STEEL.light, mid - 1, y - 4, 2, 4)
				// The platter's silver rim under it
				fill(ctx, STEEL.dark, rx, y + 5, DECK.record, 1)
				// The tone arm, from its pivot, its head down on the record
				const px = x + DECK.lip + DECK.record + 26
				disc(ctx, art.INK, px, y - 4, 6)
				disc(ctx, STEEL.base, px, y - 4, 5)
				disc(ctx, GEAR.light, px, y - 4, 2)
				const bob = d.scratched ? Math.round(Math.sin(d.turned * 0.05)) : 0
				ctx.fillStyle = art.INK
				art.drawLine(ctx, px, y - 9, px - 22, y - 17 + bob, 3)
				art.drawLine(ctx, px - 22, y - 17 + bob, px - 34, y - 5, 3)
				ctx.fillStyle = STEEL.light
				art.drawLine(ctx, px, y - 9, px - 22, y - 17 + bob, 1)
				art.drawLine(ctx, px - 22, y - 17 + bob, px - 33, y - 6, 1)
				fill(ctx, art.INK, px - 38, y - 6, 8, 4)
				fill(ctx, STEEL.base, px - 37, y - 5, 6, 2)
				// On the front: start button, lit while it turns, and the pitch slider
				fill(ctx, art.INK, x + 10, y + 14, 16, 10)
				fill(ctx, Math.abs(d.speed) > 0.3 ? NEON.lime : GEAR.light, x + 11, y + 15, 14, 8)
				fill(ctx, art.INK, x + DECK.w - 18, y + 12, 6, 34)
				fill(ctx, GEAR.dark, x + DECK.w - 17, y + 13, 4, 32)
				const pitch = d.scratched ? 13 + Math.round(Math.sin(d.turned * 0.02) * 8) : 22
				fill(ctx, art.INK, x + DECK.w - 21, y + pitch, 12, 6)
				fill(ctx, STEEL.base, x + DECK.w - 20, y + pitch + 1, 10, 4)
				art.drawText(ctx, d.scratched ? '45' : '33', x + 34, y + 16, NEON.amber, 1, false)
			}
		},
	)
}

// --- The mixer's faders ------------------------------------------------------------------

/**
 * The faders: how many, how far apart, how wide a cap; how low and high a
 * cap goes; how many beats a wave of them up and down takes; and how far one
 * sinks under him, and how fast it sinks and comes back up.
 */
const FADERS = { n: 6, gap: 48, cap: 26, low: GY - 16, high: GY - 118, beats: 4, sink: 40, sinking: 0.7, rising: 1.5 }
export const FADERS_W = FADERS.n * FADERS.gap + 40
const FADER_NOTES = ['C4', 'E4', 'G4', 'B4', 'D5', 'G5']

/**
 * A mixer standing in a pit, its channel faders' caps platforms going up and
 * down in a wave, as if someone's mixing. Stand on one and it sinks under
 * you.
 */
export function faders(world: DjWorld, x0: number) {
	const caps = Array.from({ length: FADERS.n }, (_, i) => {
		const x = x0 + 20 + i * FADERS.gap + (FADERS.gap - FADERS.cap) / 2
		const p = platform(`fader-${i}`, x, FADERS.low, FADERS.cap)
		world.platforms.push(p)
		return { p, push: 0, on: false, level: 0 }
	})
	const box = { x: x0, y: FADERS.high - 30, w: FADERS_W, h: GY + 70 - (FADERS.high - 30) }
	const pl = world.player
	return piece(
		'faders',
		box,
		() => {
			const beats = music.groove(1).beats
			caps.forEach((c, i) => {
				c.level = 0.5 + 0.5 * Math.sin((TAU * beats) / FADERS.beats - i * 0.8)
				const on = pl.platform === c.p
				c.push = on ? Math.min(FADERS.sink, c.push + FADERS.sinking) : Math.max(0, c.push - FADERS.rising)
				if (on && !c.on) music.playNote('bell', FADER_NOTES[i], 0.12, 0.5)
				c.on = on
				const y = clamp(FADERS.low - (FADERS.low - FADERS.high) * c.level + c.push, FADERS.high, FADERS.low)
				moveTo(world, c.p, c.p.x, Math.round(y))
			})
		},
		(ctx, ox, oy) => {
			// The mixer's face, standing in the pit
			const top = FADERS.high - 22 - oy
			fill(ctx, art.INK, 4, top, FADERS_W - 8, box.h - top)
			fill(ctx, GEAR.body, 5, top + 1, FADERS_W - 10, box.h - top)
			fill(ctx, GEAR.edge, 5, top + 1, FADERS_W - 10, 1)
			caps.forEach((c, i) => {
				const cx = c.p.x - ox + FADERS.cap / 2
				// Its knobs up top
				for (let k = 0; k < 2; k++) {
					disc(ctx, art.INK, cx - 7 + k * 14, top + 9, 5)
					disc(ctx, GEAR.light, cx - 7 + k * 14, top + 9, 4)
					fill(ctx, NEONS[i % NEONS.length], cx - 7 + k * 14, top + 6, 1, 3)
				}
				// Its slot, with marks along it
				const slotTop = FADERS.high - oy
				const slotBottom = FADERS.low - oy + 10
				fill(ctx, art.INK, cx - 2, slotTop, 4, slotBottom - slotTop)
				for (let m = slotTop + 4; m < slotBottom; m += 10) fill(ctx, GEAR.edge, cx - 8, m, 3, 1)
				// Its level meter, lit up to its level
				const lit = Math.round(c.level * 10)
				for (let m = 0; m < 10; m++) {
					const colour = m >= lit ? GEAR.dark : m > 7 ? NEON.red : m > 5 ? NEON.amber : NEON.lime
					fill(ctx, colour, cx + 6, slotBottom - 8 - m * 9, 3, 6)
				}
				// The cap
				const y = c.p.y - oy
				fill(ctx, art.INK, c.p.x - ox, y - 1, FADERS.cap, 12)
				fill(ctx, STEEL.base, c.p.x - ox + 1, y, FADERS.cap - 2, 10)
				fill(ctx, STEEL.light, c.p.x - ox + 1, y, FADERS.cap - 2, 1)
				fill(ctx, NEONS[i % NEONS.length], c.p.x - ox + 1, y + 4, FADERS.cap - 2, 2)
				fill(ctx, STEEL.dark, c.p.x - ox + 1, y + 9, FADERS.cap - 2, 1)
			})
		},
	)
}

// --- The crossfader ---------------------------------------------------------------------

/** The crossfader: its height, its cap's width, and how many beats it takes over and back. */
const XFADE = { y: GY - 34, cap: 44, beats: 8 }
export const CROSSFADER_W = 280

/** A crossfader across a pit: its cap slides over from A to B and back, pausing at each end. Ride it over. */
export function crossfader(world: DjWorld, x0: number) {
	const from = x0 + 10
	const to = x0 + CROSSFADER_W - 10 - XFADE.cap
	const cap = platform('crossfader', from, XFADE.y, XFADE.cap)
	world.platforms.push(cap)
	const box = { x: x0, y: XFADE.y - 20, w: CROSSFADER_W, h: GY + 70 - (XFADE.y - 20) }
	let end = -1
	return piece(
		'crossfader',
		box,
		() => {
			const u = (music.groove(1).beats / XFADE.beats) % 1
			const there = u < 0.5 ? u * 2 : 2 - u * 2
			const k = smooth((there - 0.15) / 0.7)
			moveTo(world, cap, Math.round(from + (to - from) * k), XFADE.y)
			// A click at each end
			const at = k <= 0 ? 0 : k >= 1 ? 1 : -1
			if (at >= 0 && at !== end && near(world, x0 + CROSSFADER_W / 2, 320)) music.playNote('hat', 'C4', 0.15, 0.05)
			if (at >= 0) end = at
		},
		(ctx, ox, oy) => {
			const y = XFADE.y - oy
			// Its strip, on two stands down into the pit
			for (const sx of [24, CROSSFADER_W - 28]) {
				fill(ctx, art.INK, sx, y + 12, 4, box.h - y - 12)
				fill(ctx, GEAR.light, sx + 1, y + 12, 2, box.h - y - 12)
			}
			fill(ctx, art.INK, 2, y + 6, CROSSFADER_W - 4, 8)
			fill(ctx, GEAR.body, 3, y + 7, CROSSFADER_W - 6, 6)
			fill(ctx, art.INK, 12, y + 9, CROSSFADER_W - 24, 2)
			art.drawText(ctx, 'A', 4, y - 8, NEON.cyan, 1, true)
			art.drawText(ctx, 'B', CROSSFADER_W - 7, y - 8, NEON.pink, 1, true)
			// The cap
			const x = cap.x - ox
			fill(ctx, art.INK, x, y - 1, XFADE.cap, 10)
			fill(ctx, STEEL.base, x + 1, y, XFADE.cap - 2, 8)
			fill(ctx, STEEL.light, x + 1, y, XFADE.cap - 2, 1)
			for (let g = 6; g < XFADE.cap - 4; g += 4) fill(ctx, STEEL.dark, x + g, y + 2, 1, 5)
		},
	)
}

// --- Subwoofers --------------------------------------------------------------------------

/** The subs: how hard one throws him up when it thumps, and every how many beats. */
const SUB = { launch: -9.2, every: 2 }
const SUBS = [
	{ dx: 20, w: 90, up: 40 },
	{ dx: 150, w: 100, up: 80 },
	{ dx: 290, w: 110, up: 120 },
]
export const SUBWOOFERS_W = 420

/** Three subwoofers, each taller, in a pit: every other beat they thump, and throw him up off their tops. */
export function subwoofers(world: DjWorld, x0: number) {
	const subs = SUBS.map((s, i) => ({ ...s, x: x0 + s.dx, top: GY - s.up, p: pedestal(world, `sub-${i}`, x0 + s.dx, GY - s.up, s.w), hit: 99 }))
	const box = { x: x0, y: GY - 200, w: SUBWOOFERS_W, h: 270 }
	const pl = world.player
	let last = -1
	let tell = 0
	return piece(
		'subwoofers',
		box,
		() => {
			const g = music.groove(SUB.every)
			tell = g.phase > 0.7 ? (g.phase - 0.7) / 0.3 : 0
			for (const s of subs) s.hit++
			if (g.count !== last) {
				const first = last < 0
				last = g.count
				if (first) return
				for (const s of subs) {
					s.hit = 0
					if (pl.platform === s.p) {
						launch(world, SUB.launch)
						world.shake(5)
					}
				}
				if (near(world, x0 + SUBWOOFERS_W / 2, 380)) {
					music.playNote('sub', 'C1', 0.5, 0.45)
					music.playNote('kick', 'C4', 0.3)
				}
			}
		},
		(ctx, ox, oy) => {
			for (const s of subs) {
				const x = s.x - ox
				const y = s.top - oy
				const h = box.h - y
				const kick = s.hit < 10 ? 1 - s.hit / 10 : 0
				fill(ctx, art.INK, x, y - 1, s.w, h + 1)
				fill(ctx, GEAR.body, x + 1, y, s.w - 2, h)
				fill(ctx, GEAR.edge, x + 1, y, s.w - 2, 1)
				// Steel corners
				for (const cx of [x + 1, x + s.w - 5]) fill(ctx, STEEL.dark, cx, y, 4, 4)
				// The cone: pulled in before it thumps, pushed out as it does
				const r = Math.round(s.w * 0.36)
				const cx = x + s.w / 2
				const cy = y + r + 10
				const out = Math.round(kick * 3 - tell * 2)
				disc(ctx, art.INK, cx, cy, r + 2)
				disc(ctx, GEAR.light, cx, cy, r + 1)
				disc(ctx, GEAR.dark, cx, cy, r - 2 + out)
				disc(ctx, '#2f2f38', cx, cy, Math.round(r * 0.6) + out)
				disc(ctx, GEAR.edge, cx, cy, Math.round(r * 0.25) + Math.max(0, out))
				// Air thrown up off its top
				if (kick > 0) {
					ctx.fillStyle = `rgba(185, 220, 234, ${kick.toFixed(2)})`
					const rise = Math.round((1 - kick) * 30)
					for (let k = 0; k < 2; k++) {
						const ry = y - 6 - rise - k * 10
						const half = Math.round(s.w * 0.3 + (1 - kick) * 12 + k * 6)
						ctx.fillRect(Math.round(cx - half), ry, half * 2, 2)
					}
				}
				// Its port, a slot near the bottom of what shows
				fill(ctx, art.INK, x + 10, GY - oy - 12, s.w - 20, 5)
			}
		},
	)
}

// --- Step sequencer ---------------------------------------------------------------------

/** The sequencer: its steps, how wide each pad, how high it stands, and every how many beats the playhead steps. */
const SEQ = { steps: 16, pad: 26, up: 16, every: 0.5, hop: -3.6 }
export const SEQUENCER_W = SEQ.steps * SEQ.pad + 16
const SEQ_NOTES = ['C3', 'D3', 'E3', 'G3', 'A3', 'C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5', 'G5', 'A5', 'C6']

/**
 * A step sequencer on the floor, sixteen pads: land on one to light it (or
 * put it out), and when the playhead comes round to a lit pad it plays its
 * note, and pops him up if he's on it. Stomp on it to clear them all.
 */
export function sequencer(world: DjWorld, x0: number) {
	const top = GY - SEQ.up
	const pads = Array.from({ length: SEQ.steps }, (_, i) => {
		const p = platform(`seq-${i}`, x0 + 8 + i * SEQ.pad, top, SEQ.pad)
		world.platforms.push(p)
		return { p, lit: i % 4 === 0, pop: 99 }
	})
	world.platforms.push(platform('seq-lip-l', x0, top, 8), platform('seq-lip-r', x0 + SEQUENCER_W - 8, top, 8))
	world.addWall(x0, top, GY + 2, 'right')
	world.addWall(x0 + SEQUENCER_W, top, GY + 2, 'left')
	const box = { x: x0, y: top - 10, w: SEQUENCER_W, h: SEQ.up + 14 }
	const pl = world.player
	let step = -1
	let wasAir = false
	let wasStomping = false
	let popped = false
	let swept = 99
	return piece(
		'sequencer',
		box,
		() => {
			const g = music.groove(SEQ.every)
			const now = ((g.count % SEQ.steps) + SEQ.steps) % SEQ.steps
			if (now !== step) {
				step = now
				const pad = pads[step]
				if (pad.lit && near(world, x0 + SEQUENCER_W / 2, 420)) {
					music.playNote('xylophone', SEQ_NOTES[step], 0.16, 0.35)
					pad.pop = 0
					if (pl.platform === pad.p) {
						launch(world, SEQ.hop)
						popped = true
					}
				}
			}
			for (const pad of pads) pad.pop++
			swept++
			// Landed on a pad: lit, or put out; stomped on, they all go out
			const on = pads.find((pad) => pl.platform === pad.p)
			if (on && wasAir) {
				if (wasStomping) {
					for (const pad of pads) pad.lit = false
					swept = 0
					music.playNote('crash', 'C4', 0.12, 0.4)
				} else if (popped) popped = false
				else {
					on.lit = !on.lit
					music.playNote('xylophone', SEQ_NOTES[pads.indexOf(on)], on.lit ? 0.12 : 0.05, 0.2)
				}
			}
			if (!pl.platform) wasAir = true
			else {
				wasAir = false
				if (!on) popped = false
			}
			wasStomping = pl.stomping
		},
		(ctx, ox, oy) => {
			const y = top - oy
			fill(ctx, art.INK, 0, y - 1, SEQUENCER_W, SEQ.up + 1)
			fill(ctx, GEAR.body, 1, y, SEQUENCER_W - 2, SEQ.up)
			fill(ctx, GEAR.edge, 1, y, SEQUENCER_W - 2, 1)
			pads.forEach((pad, i) => {
				const x = pad.p.x - ox
				const lift = pad.pop < 6 ? 2 : 0
				const colour = NEONS[Math.floor(i / 4) % NEONS.length]
				const wiped = swept < 12 && swept > i * 0.6
				fill(ctx, art.INK, x + 2, y - 3 - lift, SEQ.pad - 4, 7)
				fill(ctx, pad.lit && !wiped ? colour : GEAR.light, x + 3, y - 2 - lift, SEQ.pad - 6, 5)
				if (pad.lit) fill(ctx, 'rgba(255,255,255,0.6)', x + 4, y - 2 - lift, SEQ.pad - 8, 1)
				// The playhead's light, under its pad; every fourth a little brighter
				const here = i === step
				fill(ctx, here ? NEON.red : i % 4 === 0 ? GEAR.edge : GEAR.dark, x + SEQ.pad / 2 - 2, y + 8, 4, 3)
			})
		},
	)
}

// --- A crate of records -----------------------------------------------------------------

/**
 * Records flung over the pit: one every so many beats, how many ticks it
 * takes over, how high its arc, how wide, and how high it starts and lands.
 */
const FLING = { every: 1.5, ticks: 190, arch: 80, w: 36, y: GY - 18 }

/**
 * A crate on the ground before a pit, flinging records over it in an arc
 * into another crate on the far side, one after another: ride one over.
 */
export function recordCrate(world: DjWorld, x0: number, w: number) {
	const from = x0 - 44
	const to = x0 + w + 8
	const records = Array.from({ length: 6 }, (_, i) => ({ p: platform(`record-${i}`, from, FLING.y, FLING.w), t: 0, live: false, spin: i }))
	const box = { x: from - 10, y: FLING.y - FLING.arch - 20, w: to + FLING.w + 20 - (from - 10), h: GY + 70 - (FLING.y - FLING.arch - 20) }
	let last = -1
	return piece(
		'records',
		box,
		() => {
			const g = music.groove(FLING.every)
			if (g.count !== last) {
				last = g.count
				const free = records.find((r) => !r.live)
				if (free) {
					free.t = 0
					free.live = true
					moveTo(world, free.p, from, FLING.y)
					setSolid(world, free.p, true)
					if (near(world, x0 + w / 2, 380)) scratch(2.5, 0.25, 0.06)
				}
			}
			for (const r of records) {
				if (!r.live) continue
				r.t += 1 / FLING.ticks
				r.spin += 0.25
				if (r.t >= 1) {
					r.live = false
					setSolid(world, r.p, false)
					continue
				}
				moveTo(world, r.p, Math.round(from + (to - from) * r.t), Math.round(FLING.y - FLING.arch * Math.sin(Math.PI * r.t)))
			}
		},
		(ctx, ox, oy) => {
			const crate = (x: number) => {
				const y = GY - oy - 22
				fill(ctx, art.INK, x - 1, y - 1, 46, 23)
				fill(ctx, '#7b4a26', x, y, 44, 22)
				fill(ctx, '#a3693a', x, y, 44, 2)
				fill(ctx, '#a3693a', x, y + 10, 44, 2)
				// Records standing in it, their tops showing
				for (let k = 0; k < 5; k++) fill(ctx, k % 2 ? GEAR.dark : NEONS[k % NEONS.length], x + 4 + k * 8, y - 4, 6, 4)
			}
			crate(from - ox - 4)
			crate(to - ox - 4)
			for (const r of records) {
				if (!r.live) continue
				const x = r.p.x - ox
				const y = r.p.y - oy
				// Flat and spinning: its label flickering round
				fill(ctx, art.INK, x, y - 1, FLING.w, 5)
				fill(ctx, '#3a3a44', x + 1, y, FLING.w - 2, 1)
				const label = Math.round(Math.abs(Math.cos(r.spin)) * 6) + 2
				fill(ctx, NEONS[records.indexOf(r) % NEONS.length], x + FLING.w / 2 - label, y + 1, label * 2, 2)
			}
		},
	)
}
