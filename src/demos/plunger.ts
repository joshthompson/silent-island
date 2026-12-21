/**
 * DEMO: the plunger mime, to try her out, next to the mime: her own stretch
 * of ground, a slab over it to hang from, and planks up to a high ledge, its
 * wall for her to climb.
 *
 * She stands on one leg, the other drawn up like a heron's, and creeps about
 * from one leg to the other, sunk low on them, freezing, her head twitching
 * over, never the same twice. Come near and she's after Blip: in reach,
 * she shoots a plunger out at him, sticks it on him, swings him up over her
 * head and flings him off. Further off, she springs up and sticks her
 * plungers to the underside of the slab, swings along under it hand over
 * hand, turning about with each swing, till she's over Blip, and drops on him.
 * Up on the ledge, Blip's no safer: she climbs its wall on her plungers and
 * hauls herself over the top; and off the end after him, down again. Hanging
 * or climbing, she holds on by one plunger and shoots the other out at him if
 * he comes in reach: that doesn't hurt him, she just throws him back. She
 * keeps to her own stretch, and can't touch Blip with the plectrum's power.
 * Slide into her fast and she may go down like a rag doll; mostly, and
 * always if he's slow, she puts her foot down and steps over him a foot at
 * a time. Slam on her head and she crumples, and is stunned a while;
 * on a wall, she's knocked off it.
 */
import { createController } from 'scoopjs'
import * as art from '../art'
import type { Platform } from '../game'
import * as music from '../music/music'
import {
	ARM_REACH,
	blendPose,
	CLIMB_STEP,
	climbing,
	climbingOut,
	climbingOver,
	CREEP_STEP,
	creeping,
	cupAt,
	crouching,
	dazedOnFeet,
	drawPlunger,
	dropping,
	stamping,
	tuckingUp,
	FEET,
	gettingUp,
	frontArm,
	frontShoulder,
	HANG_DROP,
	hanging,
	hangingOut,
	hatTopAt,
	straddling,
	straddlingFeet,
	lettingGo,
	otherSide,
	type PlungerPose,
	plungerOut,
	onGround,
	ragdollOf,
	REACH_UP,
	shoulder,
	type Side,
	springing,
	standing,
	type StepKind,
	SWING_STEP,
	swinging,
	twitched,
	WALL_X,
} from '../plunger'
import type { DemoWorld } from '.'
import { drawStars, getOver, type GettingOver, KICK, slamOn, slideWatch, sliding, slippery, STUNNED, tripped, TRIPPED } from './knock'

/** The underside of something she can hang from. */
export interface Ceiling {
	left: number
	right: number
	y: number
}

/** How long each creeping step takes, in ticks. */
const STEP_TICKS = 36
/** The chance of her freezing mid-step, how long for, in ticks, and how much quicker she finishes the step after. */
const FREEZE = { chance: 0.3, least: 12, most: 34, snap: 2.4 }
/** Stood still, the chance she sets her raised foot down a while. */
const FOOT_DOWN = { chance: 0.25, ease: 12 }
/** How often her head twitches over, a tick, and how far, in radians; more often frozen. */
const TWITCH = { chance: 1 / 150, frozen: 1 / 25, least: 0.3, most: 0.65 }
/** How near Blip has to be, across and up or down, for her to come after him; and how far off before she gives up. */
const STALK = { across: 340, up: 260, giveUp: 700 }
/** How far in from the end of her ground her feet stay. */
const EDGE = 24
/** How much higher or lower ground side by side with hers can be, where they meet, and still be the same ground. */
const SAME_GROUND = 14
/** How much higher or lower, past the end of her ground, is a wall to climb or a drop to hop down. */
const STEP_UP = 30
/** What she'll stand on, and land on: at least this wide. */
const FOOTING = new Set(['stage', 'tower', 'demo'])
const FOOTING_W = 12
/** Her gravity, falling, and as fast as she falls. */
const G = 0.42
const MAX_FALL = 9
/** Crouching to spring up to a ceiling, in ticks; the most she'll spring, over her reach standing; how long her arms take to go up. */
const SPRING = { crouch: 14, most: 90, arms: 8 }
/** How far past the end of a ceiling Blip can be for her to go up it after him: she drops at him from its end. */
const CEILING_PAST = 40
/** Stuck to a ceiling: how long she takes to settle into hanging. */
const STICK_TICKS = 10
/** How long each swing along a ceiling takes, in ticks; how far in from its ends her cups stay; how far either side of her they are. */
const SWING = { ticks: 30, margin: 6, cups: 28 }
/**
 * Hanging: how near over where Blip will be when she gets down there she
 * has to be to drop; how far Blip's run on, at most, that she allows for; how
 * long she waits, not after Blip, before letting go; and, Blip away from
 * under her, how long before she drops down to go after him.
 */
const HANG = { near: 26, lead: 0.8, wait: [150, 400], away: 60, drift: 2.5 }
/** Letting go, how long her arms take to fling up. */
const LET_GO_TICKS = 8
/** Landing: held crouched, then getting up, in ticks. */
const LAND = { hold: 10, up: 20 }
/**
 * Stamping down: how long, hanging, she draws her feet up under her; how
 * long, falling, they stay there, at least, and how long they take to
 * drive down, at most; how far over Blip's head, or the ground, her feet start
 * driving down; how far over it they're right down (her feet, as she
 * stands, a little under where she's drawn from, so they're down flat on
 * it as she hits it); how far down they have to be for her to have got
 * him; and how long, landed, she's held there, flat.
 */
const STAMP = { tuck: 12, wait: 2, drive: 4, reach: 46, flat: 6, hits: 0.85, hold: 8 }
/** Each pull up a wall, in ticks; hauling herself over the top, and how far onto it she ends up. */
const CLIMB_TICKS = 28
const OVER = { ticks: 36, on: 30 }
/** How far from the wall she's drawn from, climbing. */
const WALL_FROM = FEET.x - WALL_X
/** Hopping down off a ledge: at least this fast across, and clearing its end by this much. */
const HOP = { vx: 1.6, vy: -3.5, clear: 14 }
/** Her body, falling, round where she's drawn from: across, and up from her feet to her hat and to her legs, curled. Blip's height. */
const HIT = { across: 18, top: FEET.y - 3, bottom: 8 }
const BLIP = { half: 13, h: 46 }
/** Blip's gravity, in the air, to see where he'll be. */
const BLIP_G = 0.375
/**
 * Her plunger shot out at Blip, both on the ground: how near his middle has
 * to be, across, and up from her feet, for her to try; ticks cocking it back,
 * shooting it out, holding it out, and bringing it back; how near her cup
 * has to come to his middle to stick on him; and how long before she tries
 * again. And, him in reach and her ready, the chance she goes for him, or
 * else hangs back, how long, in ticks, before she makes her mind up again.
 */
const GRAB = { reach: 76, least: 6, high: 118, low: -6, tell: 10, shoot: 6, out: 8, back: 12, stick: 18, cooldown: 170, dare: 0.5, wait: [40, 100] as const }
/** Cocked: her cup back down by her side, ready. Shot out: how she leans into it, and sinks. */
const COCK = { a: Math.PI / 2 - 0.9, r: 46, lean: 0.1 }
const LUNGE = { lean: -0.35, sink: 26 }
/**
 * Stuck on him: swinging him up over her head, in ticks; how many wriggles
 * pop her cup off him; whipping him over and off, in ticks, letting go this
 * far in; how hard he's flung; how far out from her cup his middle is.
 */
const YANK = { ticks: 36, wriggles: 4, fling: 16, release: 5, vx: 5, vy: -6.5, out: 12 }
/**
 * Hanging, or on a wall, her free plunger shot out at Blip: ticks drawing it
 * in, aiming, shooting it out, holding it out, and bringing it back; how far
 * from her shoulder it's drawn in.
 */
const SNATCH = { tell: 4, shoot: 5, out: 6, back: 10, drawn: 26 }
/**
 * Stuck on him from there: swinging him round and off, in ticks, letting go
 * this far in; how hard he's thrown, not hurt; how far up from straight out
 * he's swung: from a ceiling (not up into it), from a wall, and from a wall
 * up over its top (clear of it).
 */
const TOSS = { ticks: 24, release: 12, vx: 5, vy: -5, up: { hang: 0.05, climb: 0.5, over: 1.1 } }
/** Her plunger up over her head, a little behind. */
const OVERHEAD = 1.5 * Math.PI + 0.45
/** Easing from one pose into standing, in ticks. */
const EASE_TICKS = 12
/** Falling this far under her ground, she's lost, and back up hanging where she started. */
const LOST = 500

type Rag = ReturnType<typeof ragdollOf>
type HangAct = { act: 'hang'; ticks: number; ceiling: Ceiling; wait: number; stuck: number }
type ClimbAct = { act: 'climb'; ticks: number; wall: { x: number; top: number }; prog: number; lead: Side }
/** Holding on up off the ground: to a ceiling, or a wall. */
type Holding = HangAct | ClimbAct

type Act =
	| { act: 'stand'; ticks: number; for: number; down: boolean; from?: PlungerPose }
	| { act: 'creep'; ticks: number; dir: -1 | 1; kind: StepKind; lead: Side; prog: number; freezeAt: number; freeze: number; speed: number }
	| { act: 'grab'; ticks: number; from: PlungerPose; aim: { a: number; r: number } }
	| { act: 'yank'; ticks: number; a: number; r: number }
	| { act: 'fling'; ticks: number }
	| { act: 'crouch'; ticks: number; ceiling: Ceiling }
	| { act: 'spring'; ticks: number; ceiling: Ceiling; vy: number }
	| HangAct
	| { act: 'swing'; ticks: number; ceiling: Ceiling; dir: -1 | 1; prog: number }
	| { act: 'tuck'; ticks: number; ceiling: Ceiling; vx: number }
	| { act: 'drop'; ticks: number; vx: number; vy: number; hit: boolean; letGo: boolean; stun?: boolean; stamp?: boolean; down?: number }
	| { act: 'land'; ticks: number; stamped?: boolean }
	| ClimbAct
	| { act: 'snatch'; ticks: number; on: Holding; from: PlungerPose; aim: { a: number; r: number } }
	| { act: 'toss'; ticks: number; on: Holding; a: number; r: number; away: -1 | 1 }
	| { act: 'tripped'; ticks: number; rag: Rag; last?: PlungerPose }
	| { act: 'stunned'; ticks: number; rag: Rag; last?: PlungerPose }
	| ({ act: 'hopOver'; ticks: number } & GettingOver)
	| { act: 'over'; ticks: number; wall: { x: number; top: number }; lead: 'L' | 'R'; from: { x: number; y: number } }

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
const smooth = (t: number) => {
	const k = clamp(t, 0, 1)
	return k * k * (3 - 2 * k)
}
const between = (lo: number, hi: number) => lo + Math.random() * (hi - lo)
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2))

/**
 * The plunger mime, starting hanging from the ceiling over `x`, if there's
 * one, or standing there. She keeps between `range`'s ends, and gives up on
 * Blip outside them.
 */
export function plungerMime(world: DemoWorld, o: { x: number; ceilings: Ceiling[]; range: { left: number; right: number } }) {
	const pl = world.player
	let x = o.x
	let y = 0
	/** What she's standing on; none, off the ground. */
	let ground: Platform | undefined
	let facing: -1 | 1 = -1
	let state: Act = { act: 'stand', ticks: 0, for: 60, down: false }
	let pose: PlungerPose = standing(0)
	/** The leg she's holding up, on the floor. */
	let raised: Side = 'L'
	/** Hanging: her back to us, turned round by her last swing. */
	let back = false
	/** Till she'll shoot her plunger out at Blip again. */
	let cooldown = 0
	/** Her keeping an eye out for Blip sliding at her: caught out, or hopping over him. */
	const slideInto = slideWatch()
	let chasing = false
	let twitch = 0
	/** Wandering, not after Blip: steps left to go, and which way. */
	let wander = { steps: 0, dir: -1 as -1 | 1 }
	const go = (next: Act) => (state = next)
	const inRange = (at: number) => at >= o.range.left && at <= o.range.right

	function start() {
		x = o.x
		const c = o.ceilings.find((c) => x > c.left + SWING.cups && x < c.right - SWING.cups)
		back = false
		if (c) {
			y = c.y + HANG_DROP
			ground = undefined
			go({ act: 'hang', ticks: 0, ceiling: c, wait: between(HANG.wait[0], HANG.wait[1]), stuck: STICK_TICKS })
			return
		}
		const under = groundUnder(x, -Infinity, Infinity)
		ground = under?.p
		y = under?.top ?? 0
		go({ act: 'stand', ticks: 0, for: 60, down: false })
	}

	// --- Where she can go ---------------------------------------------------------

	const footing = (p: Platform) => FOOTING.has(p.kind) && p.w >= FOOTING_W && p.y > -1000
	/** The top of the highest thing she'd land on at `at`, between `from` and `to`. */
	function groundUnder(at: number, from: number, to: number) {
		let best: { p: Platform; top: number } | undefined
		for (const p of world.platforms) {
			if (!footing(p) || at < p.x || at > p.x + p.w) continue
			const top = world.topAt(p, at)
			if (top < from - 1 || top > to) continue
			if (!best || top < best.top) best = { p, top }
		}
		return best
	}
	/**
	 * The end of her ground that way (on along ground side by side with it,
	 * about as high), how high it is there, and what's just past it: the
	 * highest top there, if any.
	 */
	function endOf(dir: -1 | 1) {
		let p = ground as Platform
		for (let i = 0; i < 30; i++) {
			const e = dir > 0 ? p.x + p.w : p.x
			const h = world.topAt(p, e - dir)
			const out = e + dir * 2
			const on = world.platforms.filter((q) => q !== p && footing(q) && out >= q.x && out <= q.x + q.w)
			const same = on.find((q) => Math.abs(world.topAt(q, out) - h) < SAME_GROUND)
			if (same) {
				p = same
				continue
			}
			const tops = on.map((q) => world.topAt(q, out))
			return { e, h, past: tops.length ? Math.min(...tops) : undefined }
		}
		return { e: x, h: y, past: undefined }
	}
	/** How far she can go that way, keeping her feet in from the end and in her range. */
	function room(dir: -1 | 1) {
		if (!ground) return 0
		const end = endOf(dir).e - dir * EDGE
		const limit = dir > 0 ? Math.min(end, o.range.right) : Math.max(end, o.range.left)
		return Math.max(0, (limit - x) * dir)
	}
	const canStep = (dir: -1 | 1) => room(dir) >= CREEP_STEP
	function plant() {
		const under = groundUnder(x, y - SAME_GROUND, y + SAME_GROUND)
		if (under) {
			ground = under.p
			y = under.top
		}
	}
	/** A ceiling she could spring up to, from her ground, near where Blip is: the nearest Blip. */
	function ceilingFor() {
		let best: Ceiling | undefined
		for (const c of o.ceilings) {
			const over = y - REACH_UP - c.y
			if (over > SPRING.most || c.y > y - HANG_DROP + 20) continue
			if (pl.x < c.left - CEILING_PAST || pl.x > c.right + CEILING_PAST) continue
			const spot = clamp(x, c.left + SWING.cups + SWING.margin, c.right - SWING.cups - SWING.margin)
			if (Math.abs(spot - x) > 2 && room(spot > x ? 1 : -1) < Math.abs(spot - x) - 2) continue
			if (!best || Math.abs((c.left + c.right) / 2 - pl.x) < Math.abs((best.left + best.right) / 2 - pl.x)) best = c
		}
		return best
	}

	// --- What she does next ----------------------------------------------------------

	/** Standing on one leg a while; or now and then, a long while, her foot set down. Easing in from `from`. */
	function stand(ticks: number, from?: PlungerPose) {
		go({ act: 'stand', ticks: 0, for: ticks, down: ticks > 4 * FOOT_DOWN.ease && Math.random() < FOOT_DOWN.chance, from })
	}
	function step(dir: -1 | 1, rush = false) {
		if (!canStep(dir)) return stand(between(30, 70))
		facing = dir
		const kinds: StepKind[] = ['reach', 'reach', 'high', 'knock']
		const freeze = !rush && Math.random() < FREEZE.chance
		go({
			act: 'creep',
			ticks: 0,
			dir,
			kind: kinds[Math.floor(Math.random() * kinds.length)],
			lead: raised,
			prog: 0,
			freezeAt: freeze ? between(0.25, 0.7) : 2,
			freeze: freeze ? Math.round(between(FREEZE.least, FREEZE.most)) : 0,
			speed: rush ? 2 : 1,
		})
	}
	/** Springing up to a ceiling: crouched first, right under where she'll hang. */
	function springFor(c: Ceiling) {
		go({ act: 'crouch', ticks: 0, ceiling: c })
	}
	/** Over Blip, her feet drawn right up under her, to stamp down on him: drifting `vx` as she falls. */
	function tuckUp(c: Ceiling, vx: number) {
		go({ act: 'tuck', ticks: 0, ceiling: c, vx })
	}
	/** Off her ceiling; at Blip, `stamp`ing down on him. */
	function letGo(vx = 0, stamp = false) {
		pops()
		go({ act: 'drop', ticks: 0, vx, vy: 0, hit: false, letGo: true, stamp })
	}
	/** Off the end of her ground: far enough out to clear it by the time she's back down to it. */
	function hopDown(dir: -1 | 1) {
		facing = dir
		const clear = room(dir) + EDGE + HOP.clear
		ground = undefined
		go({ act: 'drop', ticks: 0, vx: dir * Math.max(HOP.vx, clear / ((2 * -HOP.vy) / G)), vy: HOP.vy, hit: false, letGo: false })
	}
	function climb(wall: number, top: number, dir: -1 | 1) {
		facing = dir
		x = wall - dir * WALL_FROM
		ground = undefined
		sticks()
		go({ act: 'climb', ticks: 0, wall: { x: wall, top }, prog: 0, lead: 'L' })
	}
	const sticks = () => near(500) && music.playNote('pluck', 'D3', 0.14, 0.12)
	const pops = () => near(500) && music.playNote('bell', 'A5', 0.04, 0.06)

	/** Blip's middle, as she'd see it drawn facing left, from her feet. */
	const blipFromFeet = () => ({ x: -facing * (pl.x - x), y: pl.y - BLIP.h / 2 - y })
	/** Whether Blip's in her plunger's reach, on the ground with him, and she's ready. */
	function canGrab() {
		if (!chasing || !ground || cooldown > 0 || pl.held || pl.hurt > 0 || pl.power > 0 || slippery(pl)) return false
		const across = Math.abs(pl.x - x)
		const up = y - (pl.y - BLIP.h / 2)
		return across >= GRAB.least && across <= GRAB.reach && up <= GRAB.high && up >= GRAB.low && dares()
	}
	/** Blip in reach, her ready: she goes for him, or, as often as not, hangs back a while. */
	function dares() {
		if (Math.random() < GRAB.dare) return true
		cooldown = Math.round(between(GRAB.wait[0], GRAB.wait[1]))
		return false
	}
	/** Which way out from her shoulder Blip is, lunging, and how far, as far as she reaches. */
	function aimAt() {
		const s = shoulder(raised, LUNGE.sink, LUNGE.lean)
		const b = blipFromFeet()
		const dx = FEET.x + b.x - s.x
		const dy = FEET.y + b.y - s.y
		let a = Math.atan2(dy, dx)
		// Out in front, down round to up: one way round, from her cocked cup
		if (a < 0) a += Math.PI * 2
		return { a: clamp(a, Math.PI / 2, Math.PI * 1.5), r: Math.min(ARM_REACH, Math.hypot(dx, dy)) }
	}
	function grab() {
		facing = pl.x > x ? 1 : -1
		go({ act: 'grab', ticks: 0, from: pose, aim: aimAt() })
	}
	/** Which cup Blip was held on this tick, so he goes where it is once her feet are fitted to the ground. */
	let heldOn: Side | null = null
	/** Whether Blip's on her cup this tick, so she's drawn behind him. */
	let holding = false
	/** Where Blip's held on her cup: his middle out past it. */
	function holdBlip(held: NonNullable<typeof pl.held>, side: Side = 'L') {
		heldOn = side
		const cup = cupAt(pose, side)
		held.x = x - facing * (cup.x + cup.dx * YANK.out)
		held.y = y + cup.y + cup.dy * YANK.out + BLIP.h / 2
	}
	const near = (d: number) => Math.abs(pl.x - x) < d
	/** Which way Blip is; straight under her, the way she's facing. */
	const toward = (): -1 | 1 => (Math.abs(pl.x - x) < 4 ? facing : pl.x > x ? 1 : -1)

	/** Hanging, or on a wall, her free plunger out along `a`, `r` from her shoulder; and just holding on. */
	const holdingOut = (on: Holding, t: number, a: number, r: number) => (on.act === 'hang' ? hangingOut(t, back, a, r) : climbingOut(t, on.lead, a, r))
	const holdingOn = (on: Holding, t: number) => (on.act === 'hang' ? hanging(t, back) : climbing(0, t, on.lead))
	/** Where Blip's feet will be in `ticks`, going as he is. */
	const blipIn = (ticks: number) => ({ x: pl.x + pl.vx * ticks, y: pl.y + (pl.platform ? 0 : pl.vy * ticks + (BLIP_G * ticks * ticks) / 2) })
	/**
	 * Hanging, or on a wall, facing `f`: from her free shoulder to Blip's
	 * middle where he'll be in `ahead` ticks, which way, as she's drawn, how
	 * far, and as far as she reaches.
	 */
	function reachFor(on: Holding, t: number, f: -1 | 1, ahead: number) {
		const s = frontShoulder(holdingOut(on, t, Math.PI / 2, SNATCH.drawn))
		const b = blipIn(ahead)
		const bx = FEET.x - f * (b.x - x)
		const by = FEET.y + b.y - BLIP.h / 2 - y
		const d = Math.hypot(bx - s.x, by - s.y)
		return { a: Math.atan2(by - s.y, bx - s.x), r: Math.min(ARM_REACH, d), d, s, bx, by }
	}
	/**
	 * Whether Blip's in reach of her free plunger, hanging or on a wall, with
	 * nothing between them: under her ceiling; this side of her wall, or up
	 * over its top. And whether she's ready, and he's not to be had.
	 */
	function canSnatch(on: Holding, t: number) {
		if (cooldown > 0 || pl.held || pl.hurt > 0 || pl.power > 0 || slippery(pl)) return false
		const { d, s, bx, by } = reachFor(on, t, on.act === 'hang' ? toward() : facing, SNATCH.tell + SNATCH.shoot * 0.7)
		if (d > ARM_REACH + GRAB.stick) return false
		if (on.act === 'hang') return pl.y - BLIP.h > on.ceiling.y && dares()
		if (bx >= WALL_X) return dares()
		const over = s.y + ((by - s.y) * (WALL_X - s.x)) / (bx - s.x)
		return over < FEET.y + on.wall.top - y - 4 && dares()
	}
	/** Her free plunger out at Blip, from a ceiling or a wall: hanging, turned to him first. */
	function snatch(on: Holding, t: number) {
		if (on.act === 'hang') facing = toward()
		const { a, r } = reachFor(on, t, facing, SNATCH.tell + SNATCH.shoot * 0.7)
		go({ act: 'snatch', ticks: 0, on, from: pose, aim: { a, r } })
	}
	/** Back to hanging, or climbing, where she left off. */
	function holdOn(on: Holding) {
		if (on.act === 'hang') go({ ...on, stuck: STICK_TICKS })
		else go({ ...on, prog: 0 })
	}

	// --- Knocked about -----------------------------------------------------------------

	/** On her feet on her ground, for Blip to trip her up or slam on her head. */
	function standingUp() {
		if (!ground) return false
		switch (state.act) {
			case 'stand':
			case 'creep':
			case 'grab':
			case 'land':
			case 'crouch':
			case 'hopOver':
				return true
			case 'stunned':
				return state.ticks >= STUNNED.crumpled + STUNNED.up
			default:
				return false
		}
	}
	/** Blip's slid into her, fast: her foot swept out from under her, and down she goes, a rag doll. */
	function trip() {
		const rag = ragdollOf(pose, floorAt)
		const dir = -facing * Math.sign(pl.vx)
		rag.push(dir * KICK.feet * (1 + KICK.uneven), -KICK.up, ['shinL', 'footL', 'footL*'])
		rag.push(dir * KICK.feet * (1 - KICK.uneven), -KICK.up * (1 - KICK.uneven), ['shinR', 'footR', 'footR*'])
		rag.push(-dir * KICK.top, 0, ['body', 'head', 'hat', 'hat*'])
		tripped(world, x, y)
		go({ act: 'tripped', ticks: 0, rag })
	}
	/** Slammed on the head: crumpling in a heap, a rag doll, coming down `vy` already. */
	function stun(vy = 0) {
		const rag = ragdollOf(pose, floorAt)
		if (vy) rag.push(0, vy)
		rag.push(0, KICK.head, ['head', 'hat', 'hat*'])
		rag.push(0, KICK.body, ['body'])
		rag.push(-KICK.knees, 0, ['shinL', 'shinR'])
		go({ act: 'stunned', ticks: 0, rag })
	}
	/** Getting up from where she lies: she's where her middle's got to, if that's still on her ground and her stretch. */
	function getUp(lying: PlungerPose, t: number) {
		const dx = (lying.x ?? 0) - (standing(t, raised).x ?? 0)
		const to = x - facing * dx
		if (Math.abs(dx) > 1 && inRange(to) && groundUnder(to, y - SAME_GROUND, y + SAME_GROUND)) {
			const was = y
			x = to
			plant()
			// Lying where she lay, however high her ground is there
			return { ...lying, x: (lying.x ?? 0) - dx, y: (lying.y ?? 0) - (y - was) }
		}
		return lying
	}
	/** How far the ground is below her floor at x, as she stands, drawn as she is: her ground, or ground about as high; none, if none. */
	function groundBelow(rx: number) {
		if (!ground) return 0
		const at = x - facing * (rx - FEET.x)
		const under = groundUnder(at, y - SAME_GROUND * 2, y + SAME_GROUND * 2)
		const d = under ? under.top - y : 0
		return Math.abs(d) < 0.5 ? 0 : d
	}
	/** Where the floor is, for her rag doll, as she stands: her ground, up and down. */
	const floorAt = (rx: number) => FEET.y + groundBelow(rx)
	/** How much her feet go down on the ground under them, not flat: all of the way, on her feet; none, off them, or a rag doll; on the way back up from one, more and more. */
	function fitted() {
		if (!ground) return 0
		switch (state.act) {
			case 'stand':
			case 'creep':
			case 'grab':
			case 'yank':
			case 'fling':
			case 'crouch':
			case 'land':
			case 'hopOver':
				return 1
			case 'tripped':
				return clamp((state.ticks - TRIPPED.ticks) / TRIPPED.up, 0, 1)
			case 'stunned':
				return clamp((state.ticks - STUNNED.crumpled) / STUNNED.up, 0, 1)
			default:
				return 0
		}
	}
	/** Stars round her head, stunned. */
	let stars: { x: number; y: number; fade: number } | undefined

	function decide() {
		if (!chasing) return roam()
		// In reach: her plunger out at him, before anything
		if (canGrab()) return grab()
		const dir: -1 | 1 = pl.x > x ? 1 : -1
		const end = endOf(dir)
		// Blip up on higher ground that way: to the foot of its wall, and up it
		if (pl.y < y - STEP_UP && end.past !== undefined && end.past < end.h - STEP_UP && pl.y < end.h - STEP_UP && inRange(end.e + dir * OVER.on)) {
			const foot = end.e - dir * WALL_FROM
			if (Math.abs(foot - x) <= CREEP_STEP / 2 + 2 || room(dir) < CREEP_STEP) return climb(end.e, end.past, dir)
			return step(foot > x ? 1 : -1)
		}
		// Blip down below that way: off the end of her ground after him
		if (pl.platform && pl.y > y + STEP_UP && (end.past === undefined || end.past > end.h + STEP_UP)) {
			if (canStep(dir)) return step(dir)
			return hopDown(dir)
		}
		// Level with him: up over him, to drop on him
		const c = ceilingFor()
		if (c && pl.y > c.y + 40) {
			const spot = clamp(x, c.left + SWING.cups + SWING.margin, c.right - SWING.cups - SWING.margin)
			if (Math.abs(spot - x) <= CREEP_STEP / 2 + 2) {
				x = spot
				return springFor(c)
			}
			return step(spot > x ? 1 : -1)
		}
		// Nowhere to get up over him: creep after him, and stop and stare when he's near
		if (near(60)) return stand(between(30, 80))
		step(dir)
	}
	/** Not after Blip: creeping about her ground, standing, and now and then up to hang from a ceiling over her. */
	function roam() {
		if (wander.steps > 0) {
			wander.steps--
			if (canStep(wander.dir)) return step(wander.dir)
			wander.steps = 0
		}
		const r = Math.random()
		const c = o.ceilings.find((c) => x > c.left + SWING.cups + SWING.margin && x < c.right - SWING.cups - SWING.margin && y - REACH_UP - c.y <= SPRING.most)
		if (c && r < 0.25) return springFor(c)
		if (r < 0.6) {
			wander = { steps: 1 + Math.floor(Math.random() * 3), dir: Math.random() < 0.5 ? -1 : 1 }
			return roam()
		}
		stand(between(60, 160))
	}

	// --- Each tick -----------------------------------------------------------------

	function onEnterFrame() {
		const t = world.tick()
		if (cooldown > 0) cooldown--
		// After Blip once he's near; given up once he's well away, or off her stretch
		if (!chasing && !pl.held && inRange(pl.x) && Math.abs(pl.x - x) < STALK.across && Math.abs(pl.y - y) < STALK.up) chasing = true
		if (chasing && (!inRange(pl.x) || Math.abs(pl.x - x) > STALK.giveUp)) chasing = false
		// Her head snapping over now and then, more often frozen; and easing back
		const frozen = state.act === 'creep' && state.prog >= state.freezeAt && state.freeze > 0
		if (Math.random() < (frozen ? TWITCH.frozen : TWITCH.chance)) twitch = between(TWITCH.least, TWITCH.most) * (Math.random() < 0.5 ? -1 : 1)
		else twitch *= 0.93
		if (Math.abs(twitch) < 0.01) twitch = 0
		// Slid into fast, tripped up; or she steps over Blip; slammed on the head, stunned; on a wall, knocked off it
		const seen = slideInto(pl, x, y)
		if (standingUp() || state.act === 'climb' || state.act === 'over') {
			const top = hatTopAt(pose)
			const slid = standingUp() ? seen : undefined
			if (slamOn(world, x - facing * top.x, y + top.y, 14)) {
				if (ground) stun()
				else {
					// Off the wall, falling, to crumple where she lands
					ground = undefined
					pops()
					go({ act: 'drop', ticks: 0, vx: -facing * 1.5, vy: -1, hit: true, letGo: false, stun: true })
				}
			} else if (slid === 'trip') trip()
			else if (slid === 'over' && state.act !== 'hopOver' && state.act !== 'stunned') go({ act: 'hopOver', ticks: 0, lift: { L: 0, R: 0 }, spread: 0 })
		}
		// Blip in reach of her plunger: out at him, from standing, or just setting off on a step
		if ((state.act === 'stand' || (state.act === 'creep' && state.prog < 0.15 && state.prog < state.freezeAt)) && canGrab()) grab()
		// Or hanging, or on a wall, between pulls: her free plunger out at him
		else if (((state.act === 'hang' && state.stuck >= STICK_TICKS) || (state.act === 'climb' && state.prog < 0.35)) && canSnatch(state, t)) snatch(state, t)
		// Or at the top of a wall, just about to haul herself over, Blip up there by its edge
		else if (state.act === 'over' && state.ticks < 3) {
			const on: ClimbAct = { act: 'climb', ticks: 0, wall: state.wall, prog: 0, lead: state.lead }
			if (canSnatch(on, t)) snatch(on, t)
		}
		state.ticks++
		switch (state.act) {
			case 'stand': {
				const ease = FOOT_DOWN.ease
				const down = state.down ? smooth(state.ticks / ease) * (1 - smooth((state.ticks - state.for + ease) / ease)) : 0
				pose = standing(t, raised, down)
				if (state.from) pose = blendPose(state.from, pose, smooth(state.ticks / EASE_TICKS))
				if (state.ticks >= state.for) decide()
				break
			}
			case 'creep': {
				// Frozen mid-step a while, then snapping through the rest of it
				if (state.prog >= state.freezeAt && state.freeze > 0) {
					state.freeze--
					if (state.freeze === 0) state.speed = FREEZE.snap
				} else state.prog += state.speed / STEP_TICKS
				pose = creeping(state.prog, t, state.kind, state.lead)
				if (state.prog >= 1) {
					x += state.dir * CREEP_STEP
					raised = otherSide(state.lead)
					plant()
					pose = standing(t, raised)
					decide()
				}
				break
			}
			case 'grab': {
				// Cocked back, aiming; shot out, lunging; held out; brought back
				const k = state.ticks
				const { tell, shoot, out, back: home } = GRAB
				const cocked = plungerOut(t, raised, COCK.a, COCK.r, COCK.lean, 0)
				const e = smooth((k - tell) / shoot)
				const shot = plungerOut(t, raised, mix(COCK.a, state.aim.a, e), mix(COCK.r, state.aim.r, e), mix(COCK.lean, LUNGE.lean, e), LUNGE.sink * e)
				if (k <= tell) {
					facing = pl.x > x ? 1 : -1
					state.aim = aimAt()
					pose = blendPose(state.from, cocked, smooth(k / tell))
				} else if (k <= tell + shoot + out) pose = shot
				else pose = blendPose(shot, standing(t, raised), smooth((k - tell - shoot - out) / home))
				if (k === tell + 1) music.playNote('sub', 'C2', 0.2, 0.2)
				// Her cup on him: stuck
				if (k > tell && k <= tell + shoot + out && !pl.held && pl.hurt <= 0 && pl.power === 0 && !sliding(pl)) {
					const cup = cupAt(pose, 'L')
					if (Math.hypot(pl.x - (x - facing * cup.x), pl.y - BLIP.h / 2 - (y + cup.y)) < GRAB.stick) {
						pl.held = { x: pl.x, y: pl.y, wriggles: 0 }
						holdBlip(pl.held)
						sticks()
						world.shake(6)
						go({ act: 'yank', ticks: 0, a: mix(COCK.a, state.aim.a, e), r: mix(COCK.r, state.aim.r, e) })
						break
					}
				}
				if (k >= tell + shoot + out + home) {
					cooldown = GRAB.cooldown / 2
					stand(between(20, 50), pose)
				}
				break
			}
			case 'yank': {
				// Swinging him up and round over her head, shaking him there
				const held = pl.held
				if (!held) {
					stand(between(20, 50), pose)
					break
				}
				const k = state.ticks / YANK.ticks
				const e = smooth(k)
				const shake = Math.sin(t * 0.9) * 0.12 * smooth((k - 0.6) / 0.4)
				pose = plungerOut(t, raised, mix(state.a, OVERHEAD, e) + shake, mix(state.r, ARM_REACH - 4, e), mix(LUNGE.lean, 0.15, e), mix(LUNGE.sink, 6, e))
				holdBlip(held)
				if (held.wriggles >= YANK.wriggles) {
					// Wriggled free: her cup pops off him, and he drops
					pl.held = null
					pl.vx = -facing * 2
					pl.vy = -3.5
					pl.hurt = 40
					pops()
					world.dust(held.x, held.y - BLIP.h / 2)
					cooldown = GRAB.cooldown
					stand(between(40, 80), pose)
				} else if (k >= 1) go({ act: 'fling', ticks: 0 })
				break
			}
			case 'fling': {
				// Whipped over and down in front of her, letting go of him at the top
				const e = smooth(state.ticks / YANK.fling)
				pose = plungerOut(t, raised, mix(OVERHEAD, Math.PI + 0.15, e), ARM_REACH - 4, mix(0.15, -0.3, e), mix(6, 22, e))
				const held = pl.held
				if (held && state.ticks < YANK.release) holdBlip(held)
				else if (held) {
					pl.held = null
					const hearts = pl.hearts
					world.hurt(x)
					// Flung away, unless that was his last heart and he's back at the start
					if (pl.hearts < hearts) {
						pl.vx = facing * YANK.vx
						pl.vy = YANK.vy
						pl.flung = true
					}
					pops()
					world.shake(10)
				}
				if (state.ticks >= YANK.fling + 8) {
					cooldown = GRAB.cooldown
					stand(between(40, 90), pose)
				}
				break
			}
			case 'snatch': {
				// Drawn in, aiming; shot out; held out; brought back, holding on
				const k = state.ticks
				const { tell, shoot, out, back: home, drawn } = SNATCH
				// Aimed at where he'll be when her cup gets there
				if (k <= tell) {
					const { a, r } = reachFor(state.on, t, facing, tell - k + shoot * 0.7)
					state.aim = { a, r }
				}
				const e = smooth((k - tell) / shoot)
				const shot = holdingOut(state.on, t, state.aim.a, mix(drawn, state.aim.r, e))
				if (k <= tell) pose = blendPose(state.from, holdingOut(state.on, t, state.aim.a, drawn), smooth(k / tell))
				else if (k <= tell + shoot + out) pose = shot
				else pose = blendPose(shot, holdingOn(state.on, t), smooth((k - tell - shoot - out) / home))
				if (k === tell + 1) music.playNote('sub', 'C2', 0.2, 0.2)
				// Her cup on him: stuck
				if (k > tell && k <= tell + shoot + out && !pl.held && pl.hurt <= 0 && pl.power === 0) {
					const side = frontArm(pose)
					const cup = cupAt(pose, side)
					if (Math.hypot(pl.x - (x - facing * cup.x), pl.y - BLIP.h / 2 - (y + cup.y)) < GRAB.stick) {
						pl.held = { x: pl.x, y: pl.y, wriggles: 0 }
						holdBlip(pl.held, side)
						sticks()
						world.shake(6)
						// Thrown back away from her: the side he's on; or, straight under her, back past her wall, or behind her
						const away = Math.abs(pl.x - x) >= 4 ? (pl.x > x ? 1 : -1) : state.on.act === 'climb' ? (-facing as -1 | 1) : facing
						go({ act: 'toss', ticks: 0, on: state.on, a: state.aim.a, r: mix(drawn, state.aim.r, e), away })
						break
					}
				}
				if (k >= tell + shoot + out + home) {
					cooldown = GRAB.cooldown / 2
					holdOn(state.on)
				}
				break
			}
			case 'toss': {
				// Swinging him round and up, out the way he's going, and letting go: not hurt, just thrown back
				const k = state.ticks
				const side = frontArm(pose)
				const front = -facing * state.away < 0
				const up = state.on.act === 'hang' ? TOSS.up.hang : front ? TOSS.up.over : TOSS.up.climb
				const out = front ? Math.PI + up : -up
				const to = state.a + wrap(out - state.a)
				const e = smooth(k / TOSS.release)
				const flung = holdingOut(state.on, t, mix(state.a, to, e), mix(state.r, ARM_REACH - 4, e))
				pose = blendPose(flung, holdingOn(state.on, t), smooth((k - TOSS.release - 2) / (TOSS.ticks - TOSS.release - 2)))
				const held = pl.held
				if (held && held.wriggles >= YANK.wriggles) {
					// Wriggled free: her cup pops off him, and he drops
					pl.held = null
					pl.vx = state.away * 2
					pl.vy = -3.5
					pops()
					world.dust(held.x, held.y - BLIP.h / 2)
				} else if (held && k < TOSS.release) holdBlip(held, side)
				else if (held) {
					pl.held = null
					pl.vx = state.away * TOSS.vx
					pl.vy = TOSS.vy
					pl.flung = true
					pops()
					world.shake(6)
				}
				if (k >= TOSS.ticks) {
					cooldown = GRAB.cooldown
					holdOn(state.on)
				}
				break
			}
			case 'hopOver': {
				// Her raised foot down, and her feet out wide; then a foot at a time up off the floor while Blip's going under it, down again once he's by it; and back up on her one leg
				const wide = straddlingFeet(state.spread)
				const done = getOver(state, pl, { L: x - facing * (wide.L - FEET.x), R: x - facing * (wide.R - FEET.x) }, y, seen === 'over', state.ticks)
				pose = straddling(state.spread, state.lift.L, state.lift.R, t, raised)
				if (done) {
					world.dust(x, y)
					stand(between(20, 40), pose)
				}
				break
			}
			case 'tripped': {
				// Down like a rag doll, lying there; then back up on her one leg
				if (state.ticks < TRIPPED.ticks) {
					state.rag.step()
					pose = state.rag.pose()
				} else {
					state.last ??= getUp(pose, t)
					pose = gettingUp(state.last, (state.ticks - TRIPPED.ticks) / TRIPPED.up, t, standing(t, raised))
					if (state.ticks >= TRIPPED.ticks + TRIPPED.up) {
						cooldown = Math.max(cooldown, 40)
						stand(between(20, 40))
					}
				}
				break
			}
			case 'stunned': {
				// Crumpled in a heap; up, swaying, dazed; and coming round
				const { ticks: all, crumpled, up, round } = STUNNED
				if (state.ticks < crumpled) {
					state.rag.step()
					pose = state.rag.pose()
				} else if (state.ticks < crumpled + up) {
					state.last ??= getUp(pose, t)
					pose = gettingUp(state.last, (state.ticks - crumpled) / up, t, dazedOnFeet(t))
				} else if (state.ticks < all) pose = dazedOnFeet(t)
				else pose = blendPose(dazedOnFeet(t), standing(t, raised), smooth((state.ticks - all) / round))
				if (state.ticks >= all + round) {
					cooldown = Math.max(cooldown, 40)
					stand(between(20, 40))
				}
				break
			}
			case 'crouch': {
				pose = crouching(state.ticks / SPRING.crouch, t, raised)
				if (state.ticks >= SPRING.crouch) {
					// Up, just high enough for her cups to reach it
					const rise = Math.max(8, y - REACH_UP - state.ceiling.y + 6)
					ground = undefined
					world.dust(x - 12, y)
					world.dust(x + 12, y)
					go({ act: 'spring', ticks: 0, ceiling: state.ceiling, vy: -Math.sqrt(2 * G * rise) })
				}
				break
			}
			case 'spring': {
				y += state.vy
				state.vy += G
				pose = springing(state.ticks / SPRING.arms, t)
				const c = state.ceiling
				// Her cups on the ceiling: stuck; she's hanging from there, pulled up into it
				if (y - REACH_UP <= c.y) {
					y = c.y + HANG_DROP
					sticks()
					go({ act: 'hang', ticks: 0, ceiling: c, wait: between(HANG.wait[0], HANG.wait[1]), stuck: 0 })
				} else if (state.vy > 0) go({ act: 'drop', ticks: 0, vx: 0, vy: state.vy, hit: false, letGo: false })
				break
			}
			case 'hang': {
				const c = state.ceiling
				const hung = hanging(t, back)
				// Just stuck: settling from arms up into hanging
				if (state.stuck < STICK_TICKS) {
					state.stuck++
					pose = blendPose({ ...springing(1, t), y: REACH_UP - HANG_DROP }, hung, smooth(state.stuck / STICK_TICKS))
					break
				}
				pose = hung
				if (!chasing) {
					if (state.ticks > state.wait) letGo()
					break
				}
				// Blip under the ceiling: over where he'll be once she's fallen to him, and drop
				const under = pl.y > c.y + 30 && !pl.held
				if (!under) {
					if (state.ticks > HANG.away) letGo()
					break
				}
				const fall = Math.sqrt((2 * Math.max(10, pl.y - BLIP.h / 2 - (y - HIT.bottom))) / G)
				const aim = pl.x + clamp(pl.vx, -4, 4) * fall * HANG.lead
				if (Math.abs(aim - x) < HANG.near && pl.hurt <= 0) {
					tuckUp(c, clamp((aim - x) / fall, -1.5, 1.5))
					break
				}
				const dir: -1 | 1 = aim > x ? 1 : -1
				const to = x + dir * SWING_STEP
				const fits = to - SWING.cups >= c.left + SWING.margin && to + SWING.cups <= c.right - SWING.margin
				if (fits) {
					facing = dir
					go({ act: 'swing', ticks: 0, ceiling: c, dir, prog: 0 })
				}
				// At the end of the ceiling, as near as she gets: down at him anyway, drifting his way as she falls
				else if (pl.hurt <= 0) tuckUp(c, clamp((aim - x) / fall, -HANG.drift, HANG.drift))
				break
			}
			case 'swing': {
				const was = state.prog
				state.prog += 1 / SWING.ticks
				pose = swinging(state.prog, t, back)
				// A cup popped off, and stuck back on, each half
				for (const at of [0.02, 0.52]) if (was < at && state.prog >= at && near(500)) music.playNote('bell', 'A5', 0.03, 0.05)
				for (const at of [0.45, 0.95]) if (was < at && state.prog >= at) sticks()
				if (state.prog >= 1) {
					x += state.dir * SWING_STEP
					back = !back
					pose = hanging(t, back)
					go({ act: 'hang', ticks: HANG.away, ceiling: state.ceiling, wait: between(HANG.wait[0], HANG.wait[1]), stuck: STICK_TICKS })
				}
				break
			}
			case 'tuck': {
				pose = tuckingUp(state.ticks / STAMP.tuck, t, back)
				if (state.ticks >= STAMP.tuck) letGo(state.vx, true)
				break
			}
			case 'drop': {
				const from = y
				state.vy = Math.min(MAX_FALL, state.vy + G)
				y += state.vy
				x += state.vx
				if (state.stamp) {
					// Tucked up, then, nearly onto Blip, or the ground, her feet driven down on it
					const gaps = [STAMP.reach]
					if (!state.hit && Math.abs(pl.x - x) < HIT.across + BLIP.half + 8 && pl.y > y - HIT.top) gaps.push(pl.y - BLIP.h - y)
					const floor = groundUnder(x, from, y + STAMP.reach)
					if (floor) gaps.push(floor.top - y)
					// Tucked a moment as she falls, however near; then driven down, so as to be right down by the time she's on it
					const near = 1 - (Math.min(...gaps) - STAMP.flat) / (STAMP.reach - STAMP.flat)
					// And down they stay
					state.down = Math.max(state.down ?? 0, Math.min(near, (state.ticks - STAMP.wait) / STAMP.drive))
					const down = stamping(state.down, t, back)
					pose = state.ticks < LET_GO_TICKS ? lettingGo(state.ticks / LET_GO_TICKS, t, back, down, tuckingUp(1, t, back)) : down
				} else pose = state.letGo ? lettingGo(state.ticks / LET_GO_TICKS, t, back) : dropping(t, back)
				// Onto Blip; stamping, once her feet are down on him
				if (!state.hit && (!state.stamp || (state.down ?? 0) >= STAMP.hits) && !pl.held && pl.hurt <= 0 && pl.power === 0 && Math.abs(pl.x - x) < HIT.across + BLIP.half && pl.y > y - HIT.top && pl.y - BLIP.h < y - HIT.bottom) {
					state.hit = true
					world.hurt(x)
					// Stamped on: a thump
					if (state.stamp) {
						world.shake(6)
						world.dust(pl.x, pl.y - BLIP.h)
						music.playNote('kick', 'D3', 0.5)
					}
				}
				// Onto the ground
				const under = state.vy > 0 ? groundUnder(x, from, y) : undefined
				if (under) {
					y = under.top
					ground = under.p
					world.dust(x - 14, y)
					world.dust(x + 14, y)
					if (near(400)) world.shake(state.vy > 6 ? 5 : 2)
					back = false
					if (state.stun) stun(state.vy * 0.5)
					// Stamped down: held there, flat, a moment, before she gives at the knees
					else if (state.stamp) {
						music.playNote('kick', 'G2', 0.45)
						go({ act: 'land', ticks: -STAMP.hold, stamped: true })
					} else go({ act: 'land', ticks: 0 })
				} else if (y > o.ceilings.reduce((lo, c) => Math.max(lo, c.y), 0) + LOST) start()
				break
			}
			case 'land': {
				if (state.stamped && state.ticks < 0) {
					pose = stamping(1, t)
					break
				}
				pose = crouching(1 - smooth((state.ticks - LAND.hold) / LAND.up), t, raised)
				if (state.ticks >= LAND.hold + LAND.up) decide()
				break
			}
			case 'climb': {
				const was = state.prog
				state.prog += 1 / CLIMB_TICKS
				pose = climbing(state.prog, t, state.lead)
				if (was < 0.55 && state.prog >= 0.55) sticks()
				if (state.prog >= 1) {
					y -= CLIMB_STEP
					state.lead = state.lead === 'L' ? 'R' : 'L'
					state.prog = 0
					pose = climbing(0, t, state.lead)
					// Her next cup would be over the top: up and over onto it instead
					if (y - FEET.y + 6 < state.wall.top + 2) go({ act: 'over', ticks: 0, wall: state.wall, lead: state.lead, from: { x, y } })
				}
				break
			}
			case 'over': {
				const k = state.ticks / OVER.ticks
				const e = smooth(k)
				const to = { x: state.wall.x + facing * OVER.on, y: state.wall.top }
				x = state.from.x + (to.x - state.from.x) * smooth((k - 0.3) / 0.7)
				y = state.from.y + (to.y - state.from.y) * smooth(k / 0.7)
				pose = climbingOver(e, t, state.lead)
				if (state.ticks >= OVER.ticks) {
					x = to.x
					y = to.y
					plant()
					go({ act: 'land', ticks: LAND.hold })
				}
				break
			}
		}
		if (twitch && (state.act === 'stand' || state.act === 'creep' || state.act === 'hang')) pose = twitched(pose, twitch)
		// Up and down a slope, or where her ground meets ground a little higher or lower: her feet down on it, each where it is
		const fit = fitted()
		if (fit > 0) {
			const on = onGround(pose, groundBelow)
			pose = fit < 1 ? blendPose(pose, on, fit) : on
		}
		// Blip on her cup where it's drawn, fitted to the ground and all
		if (heldOn && pl.held) holdBlip(pl.held, heldOn)
		holding = !!heldOn && !!pl.held
		heldOn = null
		if (state.act === 'stunned') {
			const top = hatTopAt(pose)
			stars = { x: x - facing * top.x, y: y + top.y, fade: clamp((state.ticks - STUNNED.ticks + 120) / 120, 0, 1) }
		} else stars = undefined
		box.x = Math.round(x) - 140
		box.y = Math.round(y) - 250
	}

	const box = { x: 0, y: 0, w: 280, h: 280 }
	start()
	/** Her and her stars; in front of Blip, but behind him once he's on her cup. */
	const drawn = (ctx: CanvasRenderingContext2D) => {
		drawPlunger(ctx, x - box.x, y - box.y, pose, facing)
		if (stars) drawStars(ctx, stars.x - box.x, stars.y - box.y, world.tick(), stars.fade)
	}
	const layer = (id: string, type: string, onEnterFrame: () => void, show: () => boolean) =>
		createController({
			init: () => ({ id, type, x: () => box.x, y: () => box.y, width: () => box.w, height: () => box.h }),
			onEnterFrame,
			draw: ({ ctx }) => {
				if (show()) drawn(ctx)
			},
		})
	return [
		layer('demo-plunger-mime', 'mime', onEnterFrame, () => !holding),
		layer('demo-plunger-mime-behind', 'enemy', () => {}, () => holding),
	]
}

/** A plank floating in the air, to hop up on, its top left at (x, y). */
export function plank(world: DemoWorld, id: string, x: number, y: number, w: number) {
	const p: Platform = { id: `demo-${id}`, kind: 'demo', x, y, w, hit: 99 }
	world.platforms.push(p)
	const WOOD = { base: '#a3693a', light: '#c48a4e', dark: '#7b4a26' }
	return createController({
		init: () => ({ id: p.id, type: 'platform', x: () => x, y: () => y, width: () => w, height: () => 8 }),
		draw: ({ ctx }) => {
			ctx.fillStyle = art.INK
			ctx.fillRect(0, 0, w, 8)
			ctx.fillStyle = WOOD.base
			ctx.fillRect(1, 1, w - 2, 6)
			ctx.fillStyle = WOOD.light
			ctx.fillRect(1, 1, w - 2, 1)
			ctx.fillStyle = WOOD.dark
			ctx.fillRect(1, 6, w - 2, 1)
		},
	})
}
