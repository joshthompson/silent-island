/**
 * FOREST: the Woodwind Forest's other folk: squirrels and sloths.
 *
 * Squirrels are quick and busy: sat up nibbling an acorn, their tails
 * curled over their backs, then off in a dash to somewhere else; off out
 * of the way if Blip comes running at them; and some run up and down the
 * trunks. Sloths hang under decks and beams by their long arms and legs,
 * swaying a little, inching along, blinking slowly, and turn their heads
 * to see Blip go by. A few of them have something to say.
 *
 * `forest.ts` says where they are.
 */
import { createController } from 'scoopjs'
import { INK, RED, fillPolygon } from './art'
import { BRACE, type Lift, type ResidentWorld, commute, greyed, ruin, shaken } from './residents'

type Ctx = CanvasRenderingContext2D

function fillEllipse(g: Ctx, cx: number, cy: number, rx: number, ry: number) {
	for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
		for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
			const dx = (x + 0.5 - cx) / rx
			const dy = (y + 0.5 - cy) / ry
			if (dx * dx + dy * dy <= 1) g.fillRect(x, y, 1, 1)
		}
	}
}
/** A part, painted in the fill colour, `k` bigger all round for its ink. */
type Part = (g: Ctx, k: number) => void
const oval =
	(cx: number, cy: number, rx: number, ry: number): Part =>
	(g, k) =>
		fillEllipse(g, cx, cy, rx + k, ry + k)
/** A blob along a curve from `a` near `via` to `b`, `from` thick at its start and `to` at its end. */
const curve =
	(a: [number, number], via: [number, number], b: [number, number], from: number, to: number): Part =>
	(g, k) => {
		for (let i = 0; i <= 20; i++) {
			const t = i / 20
			const x = (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * via[0] + t * t * b[0]
			const y = (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * via[1] + t * t * b[1]
			const r = from + (to - from) * t + k
			fillEllipse(g, x, y, r, r)
		}
	}
function inked(g: Ctx, colour: string, ...parts: Part[]) {
	g.fillStyle = INK
	for (const p of parts) p(g, 1)
	g.fillStyle = colour
	for (const p of parts) p(g, 0)
}
const canvas = (w: number, h: number, paint?: (g: Ctx) => void) => {
	const c = document.createElement('canvas')
	c.width = w
	c.height = h
	paint?.(c.getContext('2d')!)
	return c
}
/** Draws `img` with its point `at` on (x, y), facing left as drawn, or turned to face right, or turned up or down a trunk. */
function place(ctx: Ctx, img: HTMLCanvasElement, x: number, y: number, at: { x: number; y: number }, facing: number, turn = 0) {
	ctx.save()
	ctx.translate(Math.round(x), Math.round(y))
	if (turn) ctx.rotate(turn)
	if (facing > 0) ctx.scale(-1, 1)
	ctx.drawImage(img, -at.x, -at.y)
	ctx.restore()
}

// --- Squirrels ---------------------------------------------------------------

export interface Fur {
	fur: string
	light: string
	dark: string
}
export const RED_SQUIRREL: Fur = { fur: '#c8642c', light: '#f0b47a', dark: '#8a3f1a' }
export const GREY_SQUIRREL: Fur = { fur: '#8c8a94', light: '#dcd8d0', dark: '#5a5862' }

/** A squirrel's frames: drawn in 36 by 28, with room round that for its tail's curl and its ear's tuft. */
const SQ_PAD = 5
const SQ = { w: 36 + SQ_PAD * 2, h: 28 + SQ_PAD * 2, feet: { x: 15 + SQ_PAD, y: 25 + SQ_PAD } }
/** A squirrel's frame, drawn in its 36 by 28, in the middle of its room. */
const sqCanvas = (paint: (g: Ctx) => void) =>
	canvas(SQ.w, SQ.h, (g) => {
		g.translate(SQ_PAD, SQ_PAD)
		paint(g)
	})
/** How fast a squirrel dashes, how long it sits between, and how near Blip comes before it's off. */
const SCAMPER = { speed: 2.3, sit: [70, 220], scare: 46, climb: 1.6, trot: 1.4 }

/** A squirrel's frames, facing left: sat up (and nibbling), and two of running. */
function squirrelFrames(f: Fur) {
	const acorn = (g: Ctx, x: number, y: number) => {
		inked(g, '#9a6a34', oval(x, y + 1, 2, 2))
		g.fillStyle = '#5a3a1a'
		g.fillRect(x - 2, y - 1, 5, 1)
	}
	const sit = (nibble: boolean) =>
		sqCanvas((g) => {
			// Its tail, up its back and curled over at the top
			inked(g, f.fur, curve([21, 22], [32, 15], [26, 4], 3.6, 4.4), curve([26, 4], [23, 0], [20, 3], 4, 2.5))
			g.fillStyle = f.light
			fillEllipse(g, 29, 12, 1.5, 3)
			// Haunch, body, head
			inked(g, f.fur, oval(17, 19, 6, 5.5), oval(13, 14, 4.5, 6.5), oval(10, 7, 4.5, 4), oval(6, 8, 2.5, 2.2))
			g.fillStyle = f.light
			fillEllipse(g, 11, 15, 2.2, 4.5)
			// An ear's tuft, its eye, its nose
			inked(g, f.fur, curve([12, 4], [12, 1], [13, -0], 1.5, 0.8))
			g.fillStyle = INK
			g.fillRect(9, 6, 2, 2)
			g.fillRect(3, 8, 2, 1)
			// Its feet, and its paws up at its mouth holding an acorn
			g.fillStyle = f.dark
			g.fillRect(11, 24, 7, 1)
			acorn(g, nibble ? 6 : 7, nibble ? 11 : 12)
			g.fillStyle = f.dark
			g.fillRect(8, nibble ? 12 : 13, 3, 2)
		})
	const run = (stretched: boolean) =>
		sqCanvas((g) => {
			// Its tail streaming out behind and up
			inked(g, f.fur, curve([22, 17], [31, 14], [33, stretched ? 7 : 5], 3.4, 3.6))
			// Body long and low, head forward
			const dy = stretched ? 0 : -1
			inked(g, f.fur, oval(16, 18 + dy, stretched ? 8.5 : 7, 4.5), oval(8, 15 + dy, 4, 3.5), oval(4, 16 + dy, 2.2, 1.8))
			g.fillStyle = f.light
			fillEllipse(g, 15, 20 + dy, 5, 1.5)
			inked(g, f.fur, curve([10, 12 + dy], [10, 10 + dy], [11, 9 + dy], 1.3, 0.7))
			g.fillStyle = INK
			g.fillRect(7, 14 + dy, 2, 2)
			g.fillRect(1, 16 + dy, 1, 1)
			// Legs: reaching out front and back, or gathered under it
			g.fillStyle = f.dark
			if (stretched) {
				g.fillRect(5, 21, 3, 2)
				g.fillRect(4, 23, 3, 1)
				g.fillRect(23, 21, 3, 2)
				g.fillRect(25, 23, 3, 1)
			} else {
				g.fillRect(12, 21, 3, 3)
				g.fillRect(17, 21, 3, 3)
				g.fillRect(11, 24, 9, 1)
			}
		})
	return { sit: sit(false), nibble: sit(true), run: [run(true), run(false)] }
}

export type Scamper =
	/** Along the ground between two places, in the world. */
	| { what: 'forage'; from: number; to: number }
	/** Up and down a trunk's side, at x, between two heights; `side` the trunk's side it's on (-1 its left). */
	| { what: 'trunk'; top: number; bottom: number; side: 1 | -1 }
	/** About at a lift's top and at its foot, between these places at each, and up and down in it. */
	| { what: 'commute'; lift: Lift; top: [number, number]; bottom: [number, number]; start: 'top' | 'bottom' }

export function squirrel(world: ResidentWorld, id: string, spec: { x: number; y: number; fur: Fur; doing: Scamper; says?: string[] }) {
	const frames = squirrelFrames(spec.fur)
	const pl = world.player
	const doing = spec.doing
	let x = spec.x
	let y = spec.y
	let facing = Math.random() < 0.5 ? -1 : 1
	let target: number | null = null
	let sitting = 30 + Math.floor(Math.random() * 100)
	let t = Math.floor(Math.random() * 100)
	let ran = 0
	const seed = Math.random() * 100
	const commuter = doing.what === 'commute' ? commute(doing.lift, doing, doing.start, { speed: SCAMPER.trot, rest: SCAMPER.sit }) : null
	if (commuter) {
		x = commuter.x
		y = commuter.y
	}
	const speaker = spec.says ? world.say(id, spec.says, () => ({ x, y: y - 26 })) : null
	/** The music gone: curled up still where it is, greyed. */
	let still: HTMLCanvasElement | null = null
	const pick = (from: number, to: number) => from + Math.random() * (to - from)
	function onEnterFrame() {
		t++
		if (ruin.on) {
			if (!still) {
				still = greyed(frames.sit)
				target = null
				if (commuter) {
					commuter.settle()
					x = commuter.x
					y = commuter.y
				}
				// Off the trunk, down at its foot
				if (doing.what === 'trunk') {
					y = doing.bottom
					x += doing.side * 4
				}
				speaker?.setLines(['...chk...', '...'])
			}
			return
		}
		if (commuter) {
			commuter.update()
			x = commuter.x
			y = commuter.y
			target = commuter.moving ? x : null
			if (commuter.moving) {
				facing = commuter.facing
				ran += SCAMPER.trot
			}
		} else if (ruin.quake > BRACE) {
			// The ground shaking: frozen where it is, holding on
			target = null
		} else if (doing.what === 'forage') {
			// Blip running at it: it's off, the other way
			const close = Math.abs(pl.x - x) < SCAMPER.scare && Math.abs(pl.y - y) < 30
			if (close && target === null) {
				const away = pl.x < x ? 1 : -1
				const room = away > 0 ? doing.to - x : x - doing.from
				target = room > 20 ? x + away * Math.min(room, 60 + Math.random() * 40) : away > 0 ? doing.from + 10 : doing.to - 10
			}
			if (target === null && --sitting <= 0) target = pick(doing.from, doing.to)
			if (target !== null) {
				const left = target - x
				facing = Math.sign(left) || facing
				x += Math.sign(left) * Math.min(SCAMPER.speed, Math.abs(left))
				ran += SCAMPER.speed
				if (Math.abs(target - x) < 0.5) {
					target = null
					sitting = SCAMPER.sit[0] + Math.floor(Math.random() * (SCAMPER.sit[1] - SCAMPER.sit[0]))
				}
			}
		} else if (doing.what === 'trunk') {
			if (target === null && --sitting <= 0) target = Math.random() < 0.5 ? doing.top : doing.bottom
			if (target !== null) {
				const left = target - y
				facing = Math.sign(left) || facing
				y += Math.sign(left) * Math.min(SCAMPER.climb, Math.abs(left))
				ran += SCAMPER.climb
				if (Math.abs(target - y) < 0.5) {
					target = null
					sitting = SCAMPER.sit[0] + Math.floor(Math.random() * (SCAMPER.sit[1] - SCAMPER.sit[0]))
				}
			}
		}
	}
	// Room round its feet for it every way it turns: on a trunk it's on its side
	const box = { w: 60, h: 60 }
	const at = { x: box.w / 2, y: doing.what === 'trunk' ? box.h / 2 : box.h - 10 }
	// (Off its trunk, at its foot, it's drawn as on the ground)
	const atNow = () => (still && doing.what === 'trunk' ? { x: at.x, y: box.h / 2 } : at)
	return createController({
		init: () => ({
			id,
			type: 'npc',
			x: () => Math.round(x) - at.x,
			y: () => Math.round(y) - at.y,
			width: () => box.w,
			height: () => box.h,
		}),
		onEnterFrame,
		draw: ({ ctx }) => {
			// Shaken by the quake: bounced off the ground, or jostled on its trunk
			const jolt = shaken(t, seed, doing.what !== 'trunk')
			ctx.translate(jolt.x, -jolt.y)
			if (still) {
				place(ctx, still, atNow().x, atNow().y, SQ.feet, facing)
				return
			}
			const moving = target !== null
			const img = moving ? frames.run[Math.floor(ran / 7) % 2] : Math.floor(t / 9) % 5 < 2 ? frames.nibble : frames.sit
			// A little bound as it runs
			const hop = moving ? Math.round(Math.abs(Math.sin(ran / 4.4)) * 2) : 0
			if (doing.what === 'trunk') {
				// On the trunk's side, its feet to the bark: head up going up (its y getting less), down coming down
				const up = facing < 0
				const turn = doing.side < 0 ? -Math.PI / 2 : Math.PI / 2
				place(ctx, moving ? img : frames.run[0], at.x, at.y, SQ.feet, (doing.side < 0 ? 1 : -1) * (up ? 1 : -1), turn)
				return
			}
			place(ctx, img, at.x, at.y - hop, SQ.feet, facing)
		},
	})
}

// --- The squirrel with the cape ------------------------------------------------

/** A way for it to go, from where it is to `to` (in the world): along, up or down, along a zip line or a rope bridge (sagging `sag`), or a hop. */
export interface Leg {
	to: { x: number; y: number }
	how: 'run' | 'climb' | 'zip' | 'bridge' | 'hop'
	sag?: number
}
/** How fast it goes each way, and how long a hop takes. */
const HERO = { run: 2.3, climb: 1.7, zip: 3.4, hop: 22 }
/** Its cape's colours: the cloth, and its shaded fold. */
const CAPE = { cloth: RED, fold: '#a01418' }
/** Where its cape's tied at its neck, in its (padded) frames, sat and running. */
const NECK = { sit: { x: 19, y: 14 }, run: { x: 17, y: 18 } }

/**
 * FOREST: the squirrel with a cape, who comes to find Blip once the music's
 * gone: not fading, quick and bright. It goes the ways it's given a leg at a
 * time, each once Blip's caught up (`ready`), waiting and calling for them
 * between; and gives its cape away. In the story's hands (see `story.ts`).
 * `bridgeTop` is where a rope bridge's planks are at x, near y, if there's one.
 */
export function heroSquirrel(world: ResidentWorld, id: string, fur: Fur, bridgeTop?: (x: number, y: number) => number | null) {
	const frames = squirrelFrames(fur)
	const pl = world.player
	let x = 0
	let y = 0
	let facing = -1
	let shown = false
	let caped = true
	let t = 0
	let ran = 0
	let legs: Leg[] = []
	let next = 0
	let ready: () => boolean = () => true
	/** The leg it's on: from where, how far along, how long it is. */
	let on: { leg: Leg; from: { x: number; y: number }; along: number; long: number } | null = null
	let waited = 0
	const speaker = world.say(id, [], () => ({ x, y: y - 30 }))
	const CALLS = ['This way, Blip!', 'Come on!', 'Over here!', 'Keep up!']
	/** It and its cape, as it is, facing left, into a frame of its own. */
	const frame = canvas(SQ.w, SQ.h)
	const fg = frame.getContext('2d')!
	function compose(running: boolean) {
		fg.clearRect(0, 0, SQ.w, SQ.h)
		const img = running ? frames.run[Math.floor(ran / 7) % 2] : Math.floor(t / 9) % 5 < 2 ? frames.nibble : frames.sit
		fg.drawImage(img, 0, 0)
		if (caped) {
			// Its cape, over its back: streaming out behind it running, draped down to its haunch sat
			const n = running ? NECK.run : NECK.sit
			const flap = Math.sin(t * 0.5) * 1.5
			const cloth = running
				? [
						{ x: n.x - 1, y: n.y - 1 },
						{ x: n.x + 3, y: n.y - 2 },
						{ x: n.x + 17, y: n.y - 5 + flap },
						{ x: n.x + 14, y: n.y + 4 + flap },
					]
				: [
						{ x: n.x - 1, y: n.y - 1 },
						{ x: n.x + 3, y: n.y - 1 },
						{ x: n.x + 10, y: n.y + 11 },
						{ x: n.x + 2, y: n.y + 12 },
					]
			fg.fillStyle = INK
			for (const [dx, dy] of [
				[-1, 0],
				[1, 0],
				[0, -1],
				[0, 1],
			])
				fillPolygon(
					fg,
					cloth.map((p) => ({ x: p.x + dx, y: p.y + dy })),
				)
			fg.fillStyle = CAPE.cloth
			fillPolygon(fg, cloth)
			fg.fillStyle = CAPE.fold
			fillPolygon(fg, [cloth[1], cloth[2], { x: (cloth[1].x + cloth[2].x * 2) / 3, y: (cloth[1].y + cloth[2].y * 2) / 3 + 2 }])
			// Tied at its neck
			fg.fillStyle = INK
			fg.fillRect(n.x - 2, n.y - 2, 4, 3)
			fg.fillStyle = CAPE.fold
			fg.fillRect(n.x - 1, n.y - 1, 2, 1)
		}
	}
	function onEnterFrame() {
		t++
		if (!shown) return
		if (!on && next < legs.length) {
			// Waiting for Blip to catch up, looking back at them, and calling now and then
			if (ready()) {
				const leg = legs[next++]
				on = { leg, from: { x, y }, along: 0, long: Math.max(1, Math.hypot(leg.to.x - x, leg.to.y - y)) }
				waited = 0
			} else {
				facing = pl.x < x ? -1 : 1
				if (++waited % 320 === 150) speaker.say(CALLS[Math.floor(waited / 320) % CALLS.length])
			}
		}
		if (!on) return
		const { leg, from, long } = on
		const step = leg.how === 'hop' ? long / HERO.hop : leg.how === 'climb' ? HERO.climb : leg.how === 'zip' ? HERO.zip : HERO.run
		on.along = Math.min(long, on.along + step)
		ran += Math.min(step, HERO.run)
		const u = on.along / long
		const sag = leg.sag ?? 0
		x = from.x + (leg.to.x - from.x) * u
		y = from.y + (leg.to.y - from.y) * u + (leg.how === 'bridge' || leg.how === 'zip' ? Math.sin(Math.PI * u) * sag : 0)
		if (leg.how === 'hop') y -= Math.sin(Math.PI * u) * (10 + Math.abs(leg.to.x - from.x) * 0.15)
		// On a rope bridge: on its planks, as they hang just now (down under Blip, if they're on it too)
		if (leg.how === 'bridge') y = bridgeTop?.(x, y) ?? y
		if (leg.how !== 'climb' && leg.to.x !== from.x) facing = leg.to.x < from.x ? -1 : 1
		if (u >= 1) on = null
	}
	const box = { w: 64, h: 64 }
	const at = { x: box.w / 2, y: box.h / 2 + 8 }
	const controller = createController({
		init: () => ({
			id,
			type: 'npc',
			x: () => Math.round(x) - at.x,
			y: () => Math.round(y) - at.y,
			width: () => box.w,
			height: () => box.h,
		}),
		onEnterFrame,
		draw: ({ ctx }) => {
			if (!shown) return
			const moving = on !== null
			compose(moving)
			if (on?.leg.how === 'climb') {
				// Up or down the ladder, head first
				const up = on.leg.to.y < on.from.y
				place(ctx, frame, at.x, at.y, SQ.feet, up ? -1 : 1, Math.PI / 2)
				return
			}
			const hop = moving && on?.leg.how !== 'hop' && on?.leg.how !== 'zip' ? Math.round(Math.abs(Math.sin(ran / 4.4)) * 2) : 0
			place(ctx, frame, at.x, at.y - hop, SQ.feet, facing)
		},
	})
	return {
		controller,
		at: () => ({ x, y }),
		/** Where its cape's tied, in the world. */
		neck: () => ({ x: x - facing * (SQ.feet.x - NECK.sit.x), y: y - (SQ.feet.y - NECK.sit.y) }),
		/** There, at (x, y), facing that way. */
		appear(px: number, py: number, face: number) {
			x = px
			y = py
			facing = face
			shown = true
		},
		/** Off along these, a leg at a time, each once `when` says so. */
		go(route: Leg[], when: () => boolean = () => true) {
			legs = route
			next = 0
			ready = when
		},
		/** Gone all the way it was given, and stopped. */
		there: () => shown && !on && next >= legs.length,
		get caped() {
			return caped
		},
		set caped(c: boolean) {
			caped = c
		},
		/** Turned to face this way. */
		face(dir: number) {
			facing = dir
		},
		/** How it looks just now, sat, facing left: for its picture in a conversation. */
		portrait: () => (compose(false), frame),
		say: (text: string) => speaker.say(text),
	}
}

/** The box round the squirrel with the cape in its picture, down to its feet. */
export const HERO_PORTRAIT = { box: { x: 2, y: 0, w: 42, h: 31 } }

// --- Sloths --------------------------------------------------------------------

const SLOTH = { w: 40, h: 34, hold: { x: 20, y: 1 } }
const SLOTH_FUR = { fur: '#8a7458', light: '#b59c78', face: '#e2d4b4', mask: '#4a3826' }
/** How slowly a sloth goes along, and how far it sways. */
const DRIFT = { speed: 0.035, sway: 1.5 }

/** A sloth hanging, facing left: its body and head, drawn each paint; its arms and legs to the bar. */
function slothFrame(g: Ctx, sway: number, reach: number, look: number, blink: boolean) {
	const f = SLOTH_FUR
	const bx = 20 + sway
	// Arms and legs up to the bar, a front hand reaching on as it goes
	const limb = (fx: number, tx: number) => inked(g, f.fur, curve([fx, 15], [(fx + tx) / 2 + 1, 7], [tx, 2], 2.2, 1.8))
	limb(bx + 8, 30)
	limb(bx + 4, 26)
	limb(bx - 6, 14)
	limb(bx - 9, 9 - reach)
	// Claws hooked over the bar
	g.fillStyle = INK
	for (const cx of [9 - reach, 14, 26, 30]) g.fillRect(Math.round(cx) - 1, 0, 3, 1)
	// Its body hanging, back down, and its head, round and pale-faced, looking out
	inked(g, f.fur, oval(bx, 18, 12, 7.5))
	g.fillStyle = f.light
	fillEllipse(g, bx + 1, 22, 8, 2.5)
	const hx = bx - 11
	const hy = 20
	inked(g, f.fur, oval(hx, hy, 6.5, 6))
	g.fillStyle = f.face
	fillEllipse(g, hx + look, hy + 0.5, 5, 4.2)
	// The dark bands its eyes are in, its eyes, its nose and its smile
	g.fillStyle = f.mask
	g.fillRect(Math.round(hx + look - 4), Math.round(hy - 1), 3, 2)
	g.fillRect(Math.round(hx + look + 1), Math.round(hy - 1), 3, 2)
	g.fillStyle = INK
	if (blink) {
		g.fillRect(Math.round(hx + look - 3), Math.round(hy), 2, 1)
		g.fillRect(Math.round(hx + look + 2), Math.round(hy), 2, 1)
	} else {
		g.fillRect(Math.round(hx + look - 3), Math.round(hy - 1), 1, 2)
		g.fillRect(Math.round(hx + look + 2), Math.round(hy - 1), 1, 2)
	}
	g.fillRect(Math.round(hx + look - 1), Math.round(hy + 1), 2, 1)
	g.fillRect(Math.round(hx + look - 2), Math.round(hy + 3), 1, 1)
	g.fillRect(Math.round(hx + look - 1), Math.round(hy + 4), 3, 1)
	g.fillRect(Math.round(hx + look + 2), Math.round(hy + 3), 1, 1)
}

/** A sloth hanging from a bar at `y` (in the world), drifting slowly along it between `from` and `to`. */
export function sloth(world: ResidentWorld, id: string, spec: { x: number; y: number; from: number; to: number; says?: string[] }) {
	const pl = world.player
	const scratch = canvas(SLOTH.w, SLOTH.h)
	const g = scratch.getContext('2d')!
	let x = spec.x
	let going = Math.random() < 0.5 ? -1 : 1
	let t = Math.floor(Math.random() * 1000)
	let blink = 0
	let look = 0
	// Upside down, it talks downwards, its bubble under it
	const speaker = spec.says ? world.say(id, spec.says, () => ({ x, y: spec.y + SLOTH.h - 4, below: true })) : null
	/** The music gone: hanging limp and still, its eyes shut, greyed. */
	let still: HTMLCanvasElement | null = null
	function onEnterFrame() {
		t++
		if (ruin.on) {
			if (!still) {
				g.clearRect(0, 0, SLOTH.w, SLOTH.h)
				slothFrame(g, 0, 0, 0, true)
				still = greyed(scratch)
				speaker?.setLines(['...so... sleepy...', '...the music... stopped...'])
			}
			return
		}
		// Not drifting on while the ground shakes, holding on tight
		if (ruin.quake <= BRACE) x += going * DRIFT.speed
		if ((going > 0 && x >= spec.to) || (going < 0 && x <= spec.from)) going = -going
		// Slow blinks, and slowly turning its face to Blip
		if (blink > 0) blink--
		else if (t % 300 === 0) blink = 24
		const want = Math.abs(pl.x - x) < 120 && Math.abs(pl.y - spec.y) < 120 ? Math.max(-1.5, Math.min(1.5, (pl.x - x) / 40)) * -going : 0
		look += (want - look) * 0.02
	}
	return createController({
		init: () => ({
			id,
			type: 'npc',
			x: () => Math.round(x) - SLOTH.w / 2,
			y: () => spec.y,
			width: () => SLOTH.w,
			height: () => SLOTH.h,
		}),
		onEnterFrame,
		draw: ({ ctx }) => {
			if (still) {
				place(ctx, still, SLOTH.w / 2, 0, { x: SLOTH.w / 2, y: 0 }, going)
				return
			}
			g.clearRect(0, 0, SLOTH.w, SLOTH.h)
			// Swinging on its branch, harder in the quake
			const sway = Math.sin(t * 0.02) * DRIFT.sway + Math.sin(t * 0.3) * Math.min(4, ruin.quake / 4)
			const reach = Math.max(0, Math.sin(t * 0.015)) * 3
			slothFrame(g, sway, reach, Math.round(look), blink > 0)
			place(ctx, scratch, SLOTH.w / 2, 0, { x: SLOTH.w / 2, y: 0 }, going)
		},
	})
}
