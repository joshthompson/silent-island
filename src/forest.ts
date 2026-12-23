/**
 * FOREST: a level up in the trees, with `?forest` in the URL: eight screens
 * wide and three high. Homes up in the trunks, some hollows, some
 * birdhouses with roofs to stand on, and ways between them: rope bridges
 * that sag and bounce under Blip, ladders, lifts on ropes, and two zip
 * lines. He starts high up, and here he hasn't his cape yet: one jump, none
 * in the air.
 *
 * To take it out: delete this file, and the lines marked `// FOREST` in game.tsx.
 */
import { createController } from 'scoopjs'
import * as art from './art'
import type { Platform } from './game'
import { wy } from './level'
import { GREY_SQUIRREL, type Leg, RED_SQUIRREL, type Scamper, heroSquirrel, sloth, squirrel } from './critters'
import type { RiffPart } from './music/song'
import { type FolkVoice, type Lift as ForestLift, type Resident, type ResidentWorld, drained, drainedHex, resident, ruin, speakOneAtATime } from './residents'
import type { Line } from './conversation'
import { story } from './story'

/** With `?forest` in the URL: the forest's built, and he starts there. */
export const ON = typeof location !== 'undefined' && new URLSearchParams(location.search).has('forest')

/** The view: its width, its height, and where the ground shows on it with the view at the bottom. */
const W = 640
const H = 360
const GROUND_ON_SCREEN = 288
/** The level: how wide and high, and where its floor is, down from its top. */
const LEVEL_W = 5800
const LEVEL_H = 1000
const FLOOR = LEVEL_H - (H - GROUND_ON_SCREEN)

/** Where it is: well past the end of everything else; its floor's the game's ground. */
export const START = 40000
export const END = START + LEVEL_W
const TOP = wy(300) - FLOOR

/** From a place in the level (across from its left end, down from its top) to the world. */
const X = (x: number) => START + x
const Y = (y: number) => TOP + y

/** How far up and down the view goes: from the level's top to its floor just over the music bar. */
export const CAMERA = { top: Y(0), bottom: Y(LEVEL_H - H) }
/** Up in the trees there's a drop by him everywhere: the view looks down off it only this far, so he's about in its middle. */
export const LOOK_DOWN = 120

const COLOUR: Record<'branch' | 'wood' | 'woodDark' | 'rope', string> = {
	branch: '#6e5a41',
	wood: '#b08856',
	woodDark: '#8c6b42',
	rope: '#c9a46c',
}

/** The nearest trees: where each stands (its middle), and how wide. The homes are up in the first eleven; the last two frame the ends. */
const TREES = [
	{ x: 260, w: 92 },
	{ x: 700, w: 88 },
	{ x: 1180, w: 96 },
	{ x: 1640, w: 86 },
	{ x: 2100, w: 92 },
	{ x: 2560, w: 88 },
	{ x: 3040, w: 94 },
	{ x: 3500, w: 90 },
	{ x: 3980, w: 92 },
	{ x: 4450, w: 88 },
	{ x: 4900, w: 94 },
	{ x: 30, w: 70 },
]

/**
 * The forest's far end: a great trunk, close by, in front of everything,
 * that only the forest floor goes on past, through an arch in its roots;
 * and past it a gap in the forest floor, too wide to jump without a cape
 * (and a rope bridge over it, long broken). Coming at it from higher up,
 * the trunk's in the way: down its face to the floor, and through.
 */
export const ARCH = { x: 5110, w: 104, opening: { w: 58, h: 62 } }
/**
 * And the forest's near end: another, the level's start (and the camera's
 * stop) behind it, so the forest seems to go on past it; no way through.
 */
const FIRST_TRUNK = { x: 10, w: 150 }
/** How far out its roots spread at the floor, each side. */
const FLARE = 34
export const GAP = { left: 5250, right: 5462 }

/** A home up a tree: a hollow in its trunk, or a birdhouse on its deck; the deck's top. */
interface Home {
	tree: number
	y: number
	kind: 'hollow' | 'birdhouse'
	/** A birdhouse's roof: plain shingles, or mossy. */
	roof?: 'wood' | 'moss'
}
const HOMES: Home[] = [
	{ tree: 0, y: 300, kind: 'birdhouse', roof: 'wood' },
	{ tree: 1, y: 330, kind: 'hollow' },
	{ tree: 1, y: 640, kind: 'birdhouse', roof: 'moss' },
	{ tree: 2, y: 560, kind: 'hollow' },
	{ tree: 2, y: 230, kind: 'birdhouse', roof: 'wood' },
	{ tree: 3, y: 470, kind: 'birdhouse', roof: 'moss' },
	{ tree: 4, y: 500, kind: 'hollow' },
	{ tree: 5, y: 440, kind: 'birdhouse', roof: 'wood' },
	{ tree: 6, y: 620, kind: 'hollow' },
	{ tree: 7, y: 300, kind: 'birdhouse', roof: 'moss' },
	{ tree: 8, y: 360, kind: 'hollow' },
	{ tree: 9, y: 420, kind: 'birdhouse', roof: 'wood' },
	{ tree: 10, y: 500, kind: 'hollow' },
	{ tree: 10, y: 250, kind: 'birdhouse', roof: 'moss' },
]
/** A home's deck: across the front of its trunk and out past it either side. */
const deckOf = (h: Home) => {
	const t = TREES[h.tree]
	return { left: Math.round(t.x - t.w / 2 - 18), right: Math.round(t.x + t.w / 2 + 18), y: h.y }
}
/** Rope bridges, from one home's deck's right end to the next one's left. */
const BRIDGES: [number, number][] = [
	[0, 1],
	[2, 3],
	[5, 6],
	[6, 7],
	[9, 10],
	[10, 11],
	[11, 12],
]
/** Ladders: where, and from the deck at their top down to what's at their foot. */
const LADDERS = [
	{ x: 748, top: 330, bottom: 640 },
	{ x: 650, top: 640, bottom: FLOOR },
	{ x: 1232, top: 230, bottom: 560 },
	{ x: 2150, top: 500, bottom: FLOOR },
	{ x: 2512, top: 440, bottom: FLOOR },
	{ x: 3090, top: 620, bottom: FLOOR },
	{ x: 4500, top: 420, bottom: FLOOR },
	{ x: 4850, top: 500, bottom: FLOOR },
	{ x: 4952, top: 250, bottom: 500 },
]
/** Lifts on ropes, beside a home's deck, from the floor up to it: where, how wide, which tree's beam they hang from, and which stop they start at. */
const LIFTS = [
	{ x: 150, w: 40, tree: 0, top: 300, bottom: FLOOR, start: 'top' as const },
	{ x: 1535, w: 40, tree: 3, top: 470, bottom: FLOOR, start: 'bottom' as const },
	{ x: 3393, w: 40, tree: 7, top: 300, bottom: FLOOR, start: 'bottom' as const },
]
/** Zip lines, from high over one home's deck down to over a lower one's, and how far his weight pulls them down. */
const ZIPLINES = [
	{ from: { x: 1238, y: 186 }, to: { x: 2062, y: 456 }, sag: 34 },
	{ from: { x: 2612, y: 396 }, to: { x: 3002, y: 576 }, sag: 24 },
]

/**
 * A bridge: planks this far apart on two ropes, and how it moves. Each
 * plank's a weight on the ropes, pulled level with its neighbours by how
 * taut they are, and down: enough to sag it this far in the middle. Blip's
 * weight is as much as `blip` planks, falling as he does; landing he brings
 * `land` of his speed with him, and jumping off he kicks it down `kick` of
 * his speed. It loses `damp` of its speed a tick, settling in a few seconds;
 * and it's worked out in `steps` steps a tick, so it can be taut.
 */
const BRIDGE = { gap: 10, taut: 1.6, sag: 10, blip: 5, land: 0.5, kick: 0.2, damp: 0.04, steps: 2 }
/** Stomping onto one, he lands as heavy as this many of him, easing back to himself, this much of the extra gone a tick. */
const STOMP = { heavy: 4, ease: 0.12 }
/** Blip's gravity, a tick, as the game's. */
const BLIP_G = 0.375
/**
 * A lift: how fast it goes at most, how fast it gets going, how near its
 * stop it starts slowing; how near its shaft he has to come at a stop for
 * it to come for him;
 * and how long it waits at a stop with no one about before going on up or
 * down anyway, the forest's folk going about.
 */
const LIFT = { speed: 2.4, speedUp: 0.08, ease: 0.04, call: 70, rest: 110 }

/** What of Blip the forest reads and pushes about. */
export interface ForestPlayer {
	x: number
	y: number
	vy: number
	platform: Platform | null
	/** How fast what he's standing on is moving up or down under him. */
	groundVy: number
	/** Coming down in a stomp. */
	stomping: boolean
	/** Wearing his cape: here he isn't. */
	caped: boolean
	safe: { x: number; y: number }
	facing: number
	vx: number
	ladder?: unknown
	zip?: unknown
}

type Controller = ReturnType<typeof createController>
type Point = { x: number; y: number }

export interface ForestWorld extends ResidentWorld {
	player: ForestPlayer
	platforms: Platform[]
	addController: (...c: Controller[]) => void
	addWall: (x: number, top: number, bottom: number, blocks: 'right' | 'left') => void
	/** A ladder at x, from its top down to its foot, in the world. */
	addLadder: (x: number, top: number, bottom: number) => void
	/** A zip line between two points in the world, either way round. */
	addZipline: (from: Point, to: Point, sag: number) => void
	/** What's on screen, in the world. */
	view: () => { x: number; y: number; w: number; h: number }
	shake: (n: number) => void
	/** Notes off the music bar, falling: these parts, and this many drum hits. */
	dropNotes: (parts: RiffPart[], drums: number) => void
	/** A beat of his heart, up from (x, y) in the world to the music bar. */
	restoreBeat: (x: number, y: number) => void
	/** He comes round. */
	wake: () => void
	/** A conversation that stops the game, in a box along the bottom of the screen; `done` once it's over. */
	converse: (lines: Line[], done?: () => void) => void
	/** Whether he's up and about: woken, and come round. */
	awake: () => boolean
	/** The cape's theirs: they can jump again in the air. */
	giveCape: () => void
}

/** He starts high up, on the first birdhouse's deck, at its door. */
const START_AT = { x: X(TREES[HOMES[0].tree].x), y: Y(HOMES[0].y) }
export const HOME = START_AT.x

export function startAt(player: ForestPlayer) {
	player.x = START_AT.x
	player.y = START_AT.y
	player.safe = { ...START_AT }
	player.caped = false
}

export function build(world: ForestWorld) {
	const flat = (id: string, left: number, right: number, y: number): Platform => {
		const p: Platform = { id: `forest-${id}`, kind: 'demo', x: X(left), y: Y(y), w: right - left, hit: 99 }
		world.platforms.push(p)
		return p
	}
	flat('ground', -40, GAP.left, FLOOR)
	flat('ground-far', GAP.right, LEVEL_W + 40, FLOOR)
	HOMES.forEach((h, i) => {
		const d = deckOf(h)
		flat(`deck-${i}`, d.left, d.right, d.y)
		// A birdhouse's roof, to stand on: up from its eaves to its ridge and down again
		if (h.kind === 'birdhouse') {
			const r = roofOf(h)
			world.platforms.push({
				id: `forest-roof-${i}`,
				kind: 'demo',
				x: X(r.left),
				y: Y(r.ridge),
				w: r.right - r.left,
				hit: 99,
				straight: true,
				hills: [
					{ x: X(r.left), y: Y(r.eaves) },
					{ x: X(r.x), y: Y(r.ridge) },
					{ x: X(r.right), y: Y(r.eaves) },
				],
			})
		}
	})
	for (const d of LADDERS) world.addLadder(X(d.x), Y(d.top), Y(d.bottom))
	const lifts = LIFTS.map((l, i) => lift(world, `lift-${i}`, l))
	// Up on top of each lift's beam, over its wheel, to stand on
	LIFTS.forEach((l, i) => {
		const b = beamOf(l)
		flat(`lift-beam-${i}`, b.from, b.to, b.y)
	})
	// Nothing past its ends
	world.addWall(START, Y(-400), Y(LEVEL_H + 400), 'left')
	// The great trunk at the near end: its face, and its roots low down, spreading out at the floor
	const firstFace = FIRST_TRUNK.x + FIRST_TRUNK.w / 2
	world.addWall(X(firstFace - 8), Y(-400), Y(FLOOR - 70), 'left')
	world.addWall(X(firstFace + FLARE * 0.7), Y(FLOOR - 70), Y(LEVEL_H + 400), 'left')
	world.addWall(END, Y(-400), Y(LEVEL_H + 400), 'right')
	// The great trunk at the far end: in the way of everything but the floor
	world.addWall(X(ARCH.x - ARCH.w / 2 + 8), Y(-400), Y(FLOOR - ARCH.opening.h), 'right')
	const backdrop = scenery(world)
	// The great trunk at the far end, in front of everything
	const arch = greatTrunk(ARCH)
	world.addController(
		createController({
			init: () => ({ id: 'forest-arch', type: 'front', x: () => X(arch.left), y: () => Y(0), width: () => arch.canvas.width, height: () => arch.canvas.height }),
			onEnterFrame: () => {
				// Fallen into the gap, back to its edge (on the side he went in from)
				const p = world.player.platform
				if (p?.id === 'forest-ground' && world.player.x > X(ARCH.x)) world.player.safe = { x: Math.min(world.player.x, X(GAP.left - 24)), y: p.y }
				else if (p?.id === 'forest-ground-far') world.player.safe = { x: Math.max(world.player.x, X(GAP.right + 24)), y: p.y }
			},
			draw: ({ ctx }) => ctx.drawImage(arch.canvas, 0, 0),
		}),
	)
	const first = greatTrunk(FIRST_TRUNK)
	world.addController(
		createController({
			init: () => ({ id: 'forest-first-trunk', type: 'front', x: () => X(first.left), y: () => Y(0), width: () => first.canvas.width, height: () => first.canvas.height }),
			draw: ({ ctx }) => ctx.drawImage(first.canvas, 0, 0),
		}),
	)
	world.addController(
		backdrop.controller,
		air(world),
		...BRIDGES.flatMap(([from, to], i) => {
			const a = deckOf(HOMES[from])
			const b = deckOf(HOMES[to])
			return bridge(world, `bridge-${i}`, { x: a.right, y: a.y }, { x: b.left, y: b.y })
		}),
		...lifts.map((l) => l.controller),
	)
	// Its folk, who talk one at a time near Blip, so they don't talk over each other
	const voices: FolkVoice[] = []
	const folkWorld = { ...world, say: speakOneAtATime(world), voices }
	world.addController(
		...folk(lifts).map((r, i) => resident(folkWorld, `forest-resident-${i}`, BLACK_NOTES ? { ...r, colour: FAMILY.ink } : r)),
		...SQUIRRELS.map((q, i) => squirrel(folkWorld, `forest-squirrel-${i}`, { ...q, x: X(q.x), y: Y(q.y), doing: inWorld(q.doing) })),
		...LIFT_SQUIRRELS.map((q, i) => {
			const l = lifts[q.lift]
			const doing = { what: 'commute' as const, lift: l, top: [X(q.top[0]), X(q.top[1])] as [number, number], bottom: [X(q.bottom[0]), X(q.bottom[1])] as [number, number], start: q.start }
			return squirrel(folkWorld, `forest-lift-squirrel-${i}`, { ...q, x: X(q[q.start][0]), y: q.start === 'top' ? l.top : l.bottom, doing })
		}),
		...SLOTHS.map((q, i) => sloth(folkWorld, `forest-sloth-${i}`, { ...q, x: X(q.from), y: Y(q.y), from: X(q.from), to: X(q.to) })),
	)
	// The zip lines' posts stand on the decks, so they go in once the decks are there
	for (const z of ZIPLINES) world.addZipline({ x: X(z.from.x), y: Y(z.from.y) }, { x: X(z.to.x), y: Y(z.to.y) }, z.sag)
	// The squirrel with the cape, who comes once the music's gone
	/** The top of the rope bridge at x nearest y, as it hangs just now; none if there's none near. */
	const bridgeTop = (x: number, y: number) => {
		let best: number | null = null
		for (const p of world.platforms) {
			const h = p.hills
			if (!p.id.startsWith('forest-bridge') || !h || x < h[0].x || x > h[h.length - 1].x) continue
			const i = Math.max(1, h.findIndex((q) => q.x >= x))
			const [a, b] = [h[i - 1], h[i]]
			const top = a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x || 1)
			if (Math.abs(top - y) < 40 && (best === null || Math.abs(top - y) < Math.abs(best - y))) best = top
		}
		return best
	}
	const hero = heroSquirrel(folkWorld, 'forest-hero-squirrel', RED_SQUIRREL, bridgeTop)
	world.addController(hero.controller)
	// The day the music went
	story({
		player: world.player,
		view: world.view,
		addController: world.addController,
		shake: world.shake,
		voices,
		dropNotes: world.dropNotes,
		restoreBeat: world.restoreBeat,
		wake: world.wake,
		wither: () => {
			backdrop.wither()
			withered(arch.canvas)
			withered(first.canvas)
		},
		homeward: (x) => x < X(HOMEWARD),
		converse: world.converse,
		awake: world.awake,
		squirrel: hero,
		squirrelComes: { from: { x: X(SQUIRREL_COMES.from.x), y: Y(SQUIRREL_COMES.from.y) }, legs: SQUIRREL_COMES.legs.map(inWorldLeg) },
		squirrelLeads: SQUIRREL_LEADS.map(inWorldLeg),
		beyondGap: { x: X(GAP.right + 170), y: Y(FLOOR) },
		giveCape: world.giveCape,
	})
}

/** A leg of the squirrel's way, in the level, in the world. */
const inWorldLeg = (l: Leg): Leg => ({ ...l, to: { x: X(l.to.x), y: Y(l.to.y) } })
const run = (x: number, y: number): Leg => ({ to: { x, y }, how: 'run' })
const climb = (x: number, y: number): Leg => ({ to: { x, y }, how: 'climb' })
const hop = (x: number, y: number): Leg => ({ to: { x, y }, how: 'hop' })
const over = (x: number, y: number): Leg => ({ to: { x, y }, how: 'bridge', sag: 10 })
const zip = (x: number, y: number): Leg => ({ to: { x, y }, how: 'zip', sag: 8 })
/** The squirrel with the cape coming to find Blip, home: from the next home along, over the bridge. */
const SQUIRREL_COMES = { from: { x: 720, y: 330 }, legs: [run(638, 330), over(324, 300), run(348, 300)] }
/**
 * The way it leads them, the long way round, to the gap at the forest's far
 * end: over the bridges, down and up the ladders, along both zip lines, up
 * by the lift (it runs up the trunk), and down to the floor, and on.
 */
const SQUIRREL_LEADS: Leg[] = [
	run(324, 300),
	over(638, 330),
	run(748, 330),
	climb(748, 640),
	run(762, 640),
	over(1114, 560),
	run(1232, 560),
	climb(1232, 230),
	hop(1238, 186),
	zip(2062, 456),
	hop(2070, 500),
	run(2164, 500),
	over(2498, 440),
	run(2612, 440),
	hop(2612, 396),
	zip(3002, 576),
	hop(3010, 620),
	run(3090, 620),
	climb(3090, FLOOR),
	run(3452, FLOOR),
	climb(3452, 300),
	run(3563, 300),
	over(3916, 360),
	run(4044, 360),
	over(4388, 420),
	run(4512, 420),
	over(4835, 500),
	run(4850, 500),
	climb(4850, FLOOR),
	run(GAP.left - 14, FLOOR),
]

/** On his way home from the shop, past here (in the level), it happens. */
const HOMEWARD = 3650

// --- The folk who live here ---------------------------------------------------

/**
 * Every note in the forest black, as Blip is, instead of its family's colour.
 * Flip the default here, or try either way with `?black=1` or `?black=0` in the URL.
 */
const BLACK_NOTES = (() => {
	const v = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('black') : null
	return v === null ? true : v !== '0' && v !== 'false'
})()

/** The families, by their colours. */
const FAMILY = {
	ink: '#17161d',
	navy: '#2a3f8f',
	crimson: '#b8323f',
	teal: '#1f8a80',
	plum: '#7a3b8f',
	moss: '#3f7d34',
	rust: '#c2582b',
	rose: '#d9587f',
	sky: '#3f86d6',
	grey: '#6a6f82',
}

/**
 * Who lives where, and what they're up to: on the decks, up on a roof, on
 * the forest floor, going up and down a ladder or two and taking the lifts.
 */
function folk(lifts: ForestLift[]): Resident[] {
	const deck = (home: number, x: number) => ({ x: X(x), y: Y(HOMES[home].y) })
	const floor = (x: number) => ({ x: X(x), y: Y(FLOOR) })
	const ladder = (i: number) => ({ x: X(LADDERS[i].x), y: Y(LADDERS[i].top), doing: { what: 'climb' as const, top: Y(LADDERS[i].top), bottom: Y(LADDERS[i].bottom) } })
	const ridge = (home: number) => ({ x: X(TREES[HOMES[home].tree].x), y: Y(roofOf(HOMES[home]).ridge) })
	const walk = (from: number, to: number) => ({ what: 'walk' as const, from: X(from), to: X(to) })
	/** Going about at a lift's top and at its foot, between these places (in the level) at each, and up and down in it. */
	const commute = (i: number, top: [number, number], bottom: [number, number], start: 'top' | 'bottom') => {
		const doing = { what: 'commute' as const, lift: lifts[i], top: [X(top[0]), X(top[1])] as [number, number], bottom: [X(bottom[0]), X(bottom[1])] as [number, number], start }
		return { x: (doing[start][0] + doing[start][1]) / 2, y: start === 'top' ? lifts[i].top : lifts[i].bottom, doing }
	}
	return [
		// At home: Blip's mum and dad, like him but grown up
		{
			...deck(0, 238),
			name: 'mum',
			facing: 1,
			note: 'quaver',
			colour: FAMILY.ink,
			wear: ['bob'],
			doing: { what: 'stand' },
			// What they say once they've asked is set then (see `story.ts`)
			says: [],
			fading: ['...Blip...? Is that you, love...?', "...the music... it's gone...", '...stay... close... dear...'],
		},
		{
			...deck(0, 302),
			name: 'dad',
			note: 'quaver',
			colour: FAMILY.ink,
			wear: ['flatcap', 'tash'],
			doing: { what: 'stand' },
			says: [],
			fading: ['...kiddo...? You\'re... all right...', '...be brave... for your mum...', '...can\'t... hear... a thing...'],
		},
		// Further on
		{ ...deck(3, 1205), note: 'crotchet', colour: FAMILY.crimson, wear: ['bow'], doing: { what: 'stand' }, says: ['Morning, Blip!', "Hear that? The whole forest's humming today.", 'Mind how you go on the bridges. They bounce!'] },
		{ ...floor(3700), note: 'quaver', colour: FAMILY.navy, wear: ['tophat', 'bowtie'], doing: walk(3620, 3860), says: ['Good day to you, young Blip.', 'Ladders, lifts and bridges join every home up here.', 'Splendid music today. Splendid!'] },
		{ ...deck(2, 714), note: 'quaver', colour: FAMILY.plum, wear: ['curls', 'flower'], doing: { what: 'sit' }, says: ['I could sit here all day, listening.', 'Swing your legs, Blip. It helps the music.', 'Look at the light through the leaves!'] },
		{ ...floor(560), note: 'twins', colour: FAMILY.moss, doing: { what: 'hop' }, says: ["We're twins!", 'Beamed together, see?', "Can't catch us, Blip!"] },
		{ ...floor(380), note: 'crotchet', colour: FAMILY.rust, wear: ['straw'], doing: walk(330, 470), says: ['Out for my morning walk.', 'Fresh moss underfoot. Lovely.', 'Mind the mushrooms. They nibble! Only joking.'] },
		{ ...deck(3, 1142), note: 'crotchet', colour: FAMILY.rust, wear: ['straw'], facing: 1, doing: { what: 'play', instrument: 'lute' }, says: ['A tune for the trees!', 'Every home up here has a song of its own.', 'Tap your foot along, Blip!'] },
		{ ...deck(4, 1134), note: 'quaver', colour: FAMILY.teal, wear: ['cap'], small: true, facing: 1, doing: { what: 'hop' }, says: ['Wheee! Have you tried the zip line?', 'Run off the end of the deck and grab it!', "Bet you can't do it twice!"] },
		{ ...ladder(2), note: 'crotchet', colour: FAMILY.ink, wear: ['beanie'], facing: 1, says: ['Up and down, up and down.', 'Good for the legs, ladders.', 'Morning, Blip! Coming through!'] },
		{ ...commute(1, [1590, 1630], [1380, 1515], 'bottom'), note: 'semiquaver', colour: FAMILY.sky, wear: ['cap'], tint: '#d8423a', says: ['Going up! Going down!', 'Best way about, the lifts.', 'Hop in any time, Blip. Off it goes!'] },
		{ ...commute(2, [3445, 3490], [3250, 3380], 'top'), note: 'crotchet', colour: FAMILY.teal, wear: ['flower'], says: ['Off to the floor for mushrooms.', 'Just step in and down you go!', 'Wait by the lift and it comes to you.'] },
		{ ...deck(5, 1606), note: 'semiquaver', colour: FAMILY.rose, wear: ['mop', 'tie'], doing: { what: 'stand' }, says: ['The lift comes if you wait by it.', "Or hop in and it'll take you.", 'Mind the gap! Mind the gap!'] },
		{ ...floor(1440), note: 'quaver', colour: FAMILY.ink, wear: ['quiff'], doing: walk(1380, 1500), says: ['Lovely day for a stroll.', 'Seen the squirrels? Busy, busy, busy.', 'The sloths say hello. Eventually.'] },
		{ ...floor(1900), note: 'crotchet', colour: FAMILY.crimson, wear: ['beanie'], tint: '#2f6fd1', doing: walk(1820, 2040), says: ["Can't stop, I'm off to practice!", 'Big sing-song at the old hollow tonight.', 'Bring your best ears!'] },
		{ ...deck(6, 2126), note: 'crotchet', colour: FAMILY.navy, wear: ['glasses'], doing: { what: 'play', instrument: 'flute' }, says: ['Tootle-oo!', 'Flutes and lutes, all day long.', 'This bit is tricky... there!'] },
		{ ...deck(7, 2594), note: 'quaver', colour: FAMILY.sky, wear: ['sunglasses', 'quiff'], tint: '#9a6a3c', doing: { what: 'sit' }, says: ['Too cool to climb.', "You're a good jumper, Blip!", 'The zip line? Easy. Just jump at it.'] },
		{ ...ladder(4), note: 'quaver', colour: FAMILY.moss, wear: ['cap'], tint: '#f2c94a', says: ['Hello down there! Or up there!', 'Ladders are quicker going down.'] },
		{ ...deck(8, 3040), note: 'semibreve', colour: FAMILY.grey, wear: ['whiskers', 'stick'], doing: { what: 'stand' }, says: ['In my day we held a note for four whole beats!', "Blip! You've grown a whole beat since spring.", 'Eh? Speak up kid. Oh, you never do.'] },
		{ ...floor(2860), note: 'quaver', colour: FAMILY.rose, wear: ['bow'], small: true, doing: { what: 'hop' }, says: ["Tag! You're it!", "Can't catch me!", 'Wanna play, Blip?'] },
		{ ...floor(2890), note: 'crotchet', colour: FAMILY.sky, wear: ['cap'], small: true, facing: -1, doing: { what: 'hop' }, says: ["No fair, you're too fast!", 'Count to ten, Blip!'] },
		{ ...floor(2700), note: 'semiquaver', colour: FAMILY.teal, wear: ['tophat'], tint: '#b784cc', doing: walk(2660, 2800), says: ['A fine day for a promenade.', "One must keep one's hat on straight.", 'Good day to you!'] },
		{ ...ridge(9), note: 'quaver', colour: FAMILY.rust, wear: ['beanie'], small: true, doing: { what: 'sit' }, says: ['I can see the whole forest from up here!', "Don't tell my mum I'm on the roof.", 'Ooh, look! A squirrel!'] },
		{ ...deck(9, 3456), note: 'crotchet', colour: FAMILY.plum, wear: ['tophat'], doing: { what: 'stand' }, says: ['Welcome, welcome!', 'Take the bridges, Blip. The views are lovely.', 'My birdhouse? Built it myself.'] },
		{ ...deck(10, 4014), note: 'semiquaver', colour: FAMILY.teal, wear: ['quiff'], tint: '#e8743a', doing: { what: 'play', instrument: 'lute' }, says: ['This one goes out to the whole forest.', 'Requests? No? More lute, then!'] },
		{ ...deck(10, 3946), note: 'quaver', colour: FAMILY.ink, wear: ['bowtie'], tint: '#f2c94a', facing: 1, doing: { what: 'stand' }, says: ['Shh! I love this bit.', "Isn't it wonderful?"] },
		{ ...deck(11, 4410), note: 'crotchet', colour: FAMILY.moss, wear: ['beanie'], tint: '#f2c94a', doing: { what: 'stand' }, says: ['The bridges sway, but they never drop you.', 'Stomp on one for a big bounce!', 'Steady on, now.'] },
		{ ...floor(4250), note: 'semiquaver', colour: FAMILY.navy, wear: ['cap'], tint: '#f2c94a', doing: walk(4180, 4400), says: ['Mushrooms for supper!', "It's quiet down here. I like it."] },
		{ ...floor(4640), note: 'quaver', colour: FAMILY.crimson, wear: ['bow'], tint: '#f4efe4', doing: { what: 'play', instrument: 'flute' }, says: ['Tweedle-dee!', "Do you like my flute? It was my nan's."] },
		{ ...deck(12, 4924), note: 'crotchet', colour: FAMILY.rose, wear: ['curls', 'glasses'], tint: '#9a6a3c', doing: { what: 'stand' }, says: ['Come in for a cup of something warm!', 'Mind the ladders, dear.', 'Such a well-behaved little note.'] },
		// The shop, at the top of the forest, at its far end
		{ ...deck(13, 4858), name: 'keeper', note: 'crotchet', colour: FAMILY.rust, wear: ['apron', 'cap'], tint: '#3f7d34', facing: 1, doing: { what: 'stand' }, says: ['Welcome to the shop!', 'Pinecones, fresh today!'], fading: ['...did you... get home... Blip...?', '...shop\'s... closed...'] },
		{ ...ridge(13), note: 'crotchet', colour: FAMILY.sky, wear: ['straw'], doing: { what: 'sit' }, says: ['Top of the forest. Best seat in the house.', 'On a clear day you can see the sea.', 'Breathe in. Pine needles and music.'] },
	] satisfies Resident[]
}

/** Squirrels: on the forest floor and decks, foraging along between two places, or up and down a trunk. In the level. */
type Roaming = Exclude<Scamper, { what: 'commute' }>
const SQUIRRELS: { x: number; y: number; fur: typeof RED_SQUIRREL; doing: Roaming; says?: string[] }[] = [
	{ x: 300, y: FLOOR, fur: RED_SQUIRREL, doing: { what: 'forage', from: 180, to: 430 }, says: ['Chk-chk-chk!', 'Acorns! Acorns everywhere!'] },
	{ x: 1200, y: FLOOR, fur: GREY_SQUIRREL, doing: { what: 'forage', from: 1150, to: 1340 } },
	{ x: 720, y: 330, fur: RED_SQUIRREL, doing: { what: 'forage', from: 690, to: 755 } },
	{ x: 2350, y: FLOOR, fur: RED_SQUIRREL, doing: { what: 'forage', from: 2280, to: 2460 } },
	{ x: 3300, y: FLOOR, fur: GREY_SQUIRREL, doing: { what: 'forage', from: 3200, to: 3420 }, says: ['Mine! All mine!', 'Chk! Chk-chk!'] },
	{ x: 4500, y: FLOOR, fur: RED_SQUIRREL, doing: { what: 'forage', from: 4450, to: 4600 } },
	{ x: 4930, y: 250, fur: RED_SQUIRREL, doing: { what: 'forage', from: 4900, to: 4955 } },
	{ x: 1597, y: 800, fur: RED_SQUIRREL, doing: { what: 'trunk', top: 560, bottom: 900, side: -1 } },
	{ x: 4026, y: 600, fur: GREY_SQUIRREL, doing: { what: 'trunk', top: 420, bottom: 880, side: 1 } },
	{ x: 2993, y: 800, fur: RED_SQUIRREL, doing: { what: 'trunk', top: 680, bottom: 900, side: -1 } },
]
/** A squirrel's comings and goings, from the level to the world. */
const inWorld = (d: Roaming): Roaming => (d.what === 'forage' ? { ...d, from: X(d.from), to: X(d.to) } : { ...d, top: Y(d.top), bottom: Y(d.bottom) })
/** Squirrels that take the lifts: which, and where they go about at its top and at its foot. In the level. */
const LIFT_SQUIRRELS: { lift: number; fur: typeof RED_SQUIRREL; top: [number, number]; bottom: [number, number]; start: 'top' | 'bottom'; says?: string[] }[] = [
	{ lift: 2, fur: RED_SQUIRREL, top: [3445, 3490], bottom: [3300, 3520], start: 'bottom', says: ['Chk! Going up!', 'Quicker than the trunk, this.'] },
	{ lift: 1, fur: GREY_SQUIRREL, top: [1590, 1630], bottom: [1400, 1520], start: 'top' },
]
/** Sloths, hanging from the undersides of decks and a lift's beam, between two places along them. In the level. */
const SLOTHS: { y: number; from: number; to: number; says?: string[] }[] = [
	{ y: 336, from: 690, to: 750, says: ['...oh...', '...hello... Blip...', '...no... rush...'] },
	{ y: 566, from: 1130, to: 1180 },
	{ y: 391, from: 1570, to: 1595, says: ['...going... up...?', '...I\'ll... wait... for... the... next... one...'] },
	{ y: 306, from: 3450, to: 3540 },
	{ y: 426, from: 4400, to: 4440, says: ["...I've been... hanging... here... all week...", '...lovely... music...'] },
]

// --- The scenery: painted once, in layers ----------------------------------------------
//
// A warm glow up through the trees. The further back a layer of trees, the
// slower it goes by as he goes about, across and up and down, the more it's
// lost in the glow's haze and the mistier at its feet; nearer, darker, lit
// down the side towards the glow. Like the rest of the game's backdrops it's
// drawn in flat colours, a few to a thing; only the leaves have more.
//
// Each layer's painted once, as big as it has to be to go by at its speed
// as the view crosses the level, and they're all drawn, back to front, by one
// piece the size of the view.

/** A little bit painted past each layer's edges all round, for when the view shakes. */
const MARGIN = 8

type RGB = [number, number, number]
const rgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const clamp01 = (n: number) => Math.max(0, Math.min(1, n))

/** How big a layer going by at this speed (1, with the level) has to be. */
const layerSize = (speed: number) => ({ w: Math.round(W + speed * (LEVEL_W - W)), h: Math.round(H + speed * (LEVEL_H - H)) })

/** The glow: where it's brightest on the screen, how far it spreads, and its colour there and at the edges, in bands. */
const GLOW = { x: 360, y: 60, r: 430, bands: 7, centre: rgb('#fff6d6'), edge: rgb('#eccb7c') }
/** The light in the air, the far woods' haze, at (x, y) on the screen. */
function skyAt(x: number, y: number) {
	const d = clamp01(Math.hypot(x - GLOW.x, (y - GLOW.y) * 1.25) / GLOW.r)
	return mix(GLOW.centre, GLOW.edge, Math.round(d * GLOW.bands) / GLOW.bands)
}

/** A tree's bark: its dark edge, shaded side, middle, lit side, and rim of glow; `lit`, how much the glow reaches it. */
function barkTones(base: string, lit = 1): RGB[] {
	const b = rgb(base)
	const dark = rgb('#120c06')
	return [mix(b, dark, 0.5), mix(b, dark, 0.25), b, mix(b, rgb('#e7c57a'), 0.24 * lit), mix(b, rgb('#ffe8a6'), 0.48 * lit)]
}
/** Leaves: in the dark inside a clump, shaded, middle, lit, and the glint of the glow on the nearest. */
const LEAF = ['#1d2e10', '#2d4716', '#43651e', '#6b952a', '#b5cd52'].map(rgb)
const MOSS = ['#253512', '#3a5418', '#557a22', '#7da032', '#b4c955'].map(rgb)

/**
 * The layers of trees, back to front: how fast they go by, how lost in the
 * haze, their bark, how lit, how misty at their feet, how far apart and how
 * wide, how big their leaves, and how far down their crowns hang; and how
 * often a tree has a clump of leaves out on a branch part way down it.
 */
const LAYERS = [
	{ speed: 0.18, haze: 0.8, base: '#6b5a3a', lit: 0.6, mist: 0.6, apart: 32, w: [8, 13], leaves: 0.7, crownY: [-10, 20], sides: 0, seed: 3 },
	{ speed: 0.32, haze: 0.62, base: '#5e4c31', lit: 0.6, mist: 0.55, apart: 46, w: [12, 19], leaves: 0.8, crownY: [0, 30], sides: 0.2, seed: 5 },
	{ speed: 0.48, haze: 0.42, base: '#554329', lit: 0.7, mist: 0.45, apart: 64, w: [20, 28], leaves: 0.9, crownY: [0, 36], sides: 0.4, seed: 8 },
	{ speed: 0.68, haze: 0.22, base: '#4a3a27', lit: 0.4, mist: 0.35, apart: 90, w: [34, 44], leaves: 1, crownY: [6, 40], sides: 0.5, seed: 13 },
	{ speed: 0.84, haze: 0.06, base: '#3f3020', lit: 0.5, mist: 0.15, apart: 128, w: [32, 40], leaves: 1.05, crownY: [10, 50], sides: 0.5, seed: 17 },
]
/** Golden light down through gaps in the leaves, going by with the middle layers: about how far apart, how faint. */
const BEAMS = { speed: 0.4, apart: 150, alpha: 0.13 }

/** The same scatter every time. */
function seeded(seed: number) {
	let s = seed * 9301 + 49297
	return () => {
		s = (s * 9301 + 49297) % 233280
		return s / 233280
	}
}
/** 0 to 1, the same for the same whole numbers. */
function hash(x: number, y: number, s: number) {
	let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)
	h = Math.imul(h ^ (h >>> 13), 1274126177)
	return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
/** Smooth noise, 0 to 1, for shapes' edges to wander. */
function noise(x: number, y: number, s: number) {
	const xi = Math.floor(x)
	const yi = Math.floor(y)
	const fx = x - xi
	const fy = y - yi
	const u = fx * fx * (3 - 2 * fx)
	const v = fy * fy * (3 - 2 * fy)
	const a = hash(xi, yi, s)
	const b = hash(xi + 1, yi, s)
	const c = hash(xi, yi + 1, s)
	const d = hash(xi + 1, yi + 1, s)
	return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
/** Which of `n` flat tones a lightness falls in. */
const tone = (l: number, n = 5) => Math.max(0, Math.min(n - 1, Math.floor(l * n)))

/** A layer's pixels, `w` by `h`, with the margin round them; nothing where nothing's painted. */
class Pixels {
	readonly data: Uint8ClampedArray<ArrayBuffer>
	readonly pw: number
	readonly ph: number
	/** Its floor: where its trees stand, as far up from its foot as the level's is from its. */
	readonly floor: number
	constructor(
		readonly w: number,
		readonly h: number,
	) {
		this.pw = w + MARGIN * 2
		this.ph = h + MARGIN * 2
		this.floor = h - (H - GROUND_ON_SCREEN)
		this.data = new Uint8ClampedArray(this.pw * this.ph * 4)
	}
	/** Where the glow is across it, so its trees are lit from the side it's on. */
	get glowX() {
		return (GLOW.x * this.w) / W
	}
	/** The haze at (x, y) in this layer: the sky's, where it'd be on the screen. */
	haze(x: number, y: number) {
		return skyAt((x * W) / this.w, (y * H) / this.h)
	}
	set(x: number, y: number, c: RGB) {
		const px = Math.round(x) + MARGIN
		const py = Math.round(y) + MARGIN
		if (px < 0 || py < 0 || px >= this.pw || py >= this.ph) return
		const i = (py * this.pw + px) * 4
		this.data[i] = c[0]
		this.data[i + 1] = c[1]
		this.data[i + 2] = c[2]
		this.data[i + 3] = 255
	}
	/** A filled circle, its middle at (cx, cy), coloured by where each pixel is. */
	disc(cx: number, cy: number, r: number, colour: (x: number, y: number) => RGB) {
		for (let y = Math.floor(cy - r); y <= cy + r; y++) {
			for (let x = Math.floor(cx - r); x <= cx + r; x++) {
				if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) this.set(x, y, colour(x, y))
			}
		}
	}
	canvas(after?: (ctx: CanvasRenderingContext2D) => void) {
		const canvas = document.createElement('canvas')
		canvas.width = this.pw
		canvas.height = this.ph
		const ctx = canvas.getContext('2d')!
		ctx.putImageData(new ImageData(this.data, this.pw, this.ph), 0, 0)
		ctx.translate(MARGIN, MARGIN)
		after?.(ctx)
		return canvas
	}
}

interface Layer {
	speed: number
	canvas: HTMLCanvasElement
}

/** All the layers, back to front, drawn over the view as it goes; and the forest ruined, painted again. */
function scenery(world: ForestWorld) {
	const layers = paint()
	const wither = () => {
		for (const l of layers) withered(l.canvas)
		// And the bridges and lifts, drawn as they go
		for (const k of Object.keys(COLOUR) as (keyof typeof COLOUR)[]) COLOUR[k] = drainedHex(COLOUR[k])
	}
	const size = { w: W + MARGIN * 2, h: H + MARGIN * 2 }
	const controller = createController({
		init: () => ({
			id: 'forest-scenery',
			type: 'scenery',
			x: () => world.view().x,
			y: () => world.view().y,
			width: () => W,
			height: () => H,
		}),
		draw: ({ ctx }) => {
			const v = world.view()
			// Each the bit of it that's in view: how far the view's come across and down the level, at its speed
			for (const l of layers) {
				const x = Math.round((v.x - START) * l.speed)
				const y = Math.round((v.y - CAMERA.top) * l.speed)
				ctx.drawImage(l.canvas, x, y, size.w, size.h, -MARGIN, -MARGIN, size.w, size.h)
			}
		},
	})
	return { controller, wither }
}

/**
 * A layer, the music gone from it: its leaves withered brown, and dropping
 * here and there; everything greyer and darker, as if the light's gone too.
 */
function withered(canvas: HTMLCanvasElement) {
	const g = canvas.getContext('2d')!
	const img = g.getImageData(0, 0, canvas.width, canvas.height)
	const d = img.data
	for (let i = 0; i < d.length; i += 4) {
		if (!d[i + 3]) continue
		const r = d[i]
		const gr = d[i + 1]
		const b = d[i + 2]
		let c: RGB = [r, gr, b]
		// Green, leaves and grass and moss: withered brown
		if (gr > r + 6 && gr >= b) {
			const l = r * 0.3 + gr * 0.59 + b * 0.11
			c = [l * 0.95 + 30, l * 0.78 + 14, l * 0.5]
		}
		const [nr, ng, nb] = drained(c.map((v) => Math.max(0, Math.min(255, v))) as RGB)
		d[i] = nr
		d[i + 1] = ng
		d[i + 2] = nb
	}
	g.putImageData(img, 0, 0)
}

function fill(ctx: CanvasRenderingContext2D, colour: string, x: number, y: number, w: number, h: number) {
	ctx.fillStyle = colour
	ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

function paint(): Layer[] {
	const layers: Layer[] = []
	// The sky: the glow, hardly going by at all
	const skySpeed = 0.05
	const skySize = layerSize(skySpeed)
	const sky = new Pixels(skySize.w, skySize.h)
	for (let y = -MARGIN; y < sky.h + MARGIN; y++) for (let x = -MARGIN; x < sky.w + MARGIN; x++) sky.set(x, y, sky.haze(x, y))
	layers.push({ speed: skySpeed, canvas: sky.canvas() })
	LAYERS.forEach((l, k) => {
		const size = layerSize(l.speed)
		const px = new Pixels(size.w, size.h)
		const rand = seeded(l.seed)
		const count = Math.round(px.w / l.apart)
		const trees: { x: number; w: number }[] = []
		for (let i = 0; i < count; i++) trees.push({ x: ((i + 0.2 + rand() * 0.6) / count) * (px.w + 40) - 20, w: l.w[0] + rand() * (l.w[1] - l.w[0]) })
		for (const [i, t] of trees.entries()) trunk(px, { x: t.x, w: t.w, base: l.base, haze: l.haze, lit: l.lit, mist: l.mist, lean: (rand() - 0.5) * 10, detail: k >= 3, seed: l.seed * 50 + i })
		// A crown over each, and between; and part way down some, a clump out on a branch
		for (const [i, t] of trees.entries()) {
			const y = l.crownY[0] + rand() * (l.crownY[1] - l.crownY[0])
			crown(px, { x: t.x + (rand() - 0.5) * 20, y, rx: (40 + rand() * 30) * l.leaves, ry: (20 + rand() * 10) * l.leaves }, l.haze, l.leaves, false, l.seed * 70 + i)
			if (i < trees.length - 1 && rand() < 0.6) crown(px, { x: (t.x + trees[i + 1].x) / 2, y: y - 14, rx: 34 * l.leaves, ry: 18 * l.leaves }, l.haze, l.leaves, false, l.seed * 90 + i)
			if (rand() < l.sides) {
				const side = rand() < 0.5 ? -1 : 1
				const at = px.floor * (0.3 + rand() * 0.45)
				crown(px, { x: t.x + side * (t.w / 2 + 24 * l.leaves), y: at, rx: 36 * l.leaves, ry: 16 * l.leaves }, l.haze, l.leaves, false, l.seed * 110 + i, t.x, t.w / 2)
			}
		}
		layers.push({ speed: l.speed, canvas: px.canvas() })
		// The light down through the leaves, behind the nearer trees
		if (k === 2) layers.push({ speed: BEAMS.speed, canvas: beams() })
	})
	layers.push({ speed: 1, canvas: front() })
	return layers
}

/** The level's own layer: the nearest trees, their leaves, the homes in them and the ways between, and the forest floor. */
function front() {
	const px = new Pixels(LEVEL_W, LEVEL_H)
	const rand = seeded(500)
	TREES.forEach((t, i) => trunk(px, { x: t.x, w: t.w, base: '#7a6245', haze: 0, lit: 1, mist: 0, lean: 0, detail: true, seed: 300 + i }))
	ground(px)
	for (const h of HOMES) if (h.kind === 'hollow') hollow(px, h)
	// Clumps of leaves out on branches part way down the trees, clear of the homes
	TREES.forEach((t, i) => {
		for (const y of [420, 600, 770]) {
			if (HOMES.some((h) => h.tree === i && Math.abs(h.y - y) < 130)) continue
			if (rand() < 0.35) continue
			const side = (i + y / 10) % 2 ? 1 : -1
			crown(px, { x: t.x + side * (t.w / 2 + 34), y: y - 60, rx: 46, ry: 20 }, 0, 1, true, 700 + i * 10 + y, t.x, t.w / 2)
		}
	})
	// The canopy, all along the top, and over each tree
	for (let x = -40; x < LEVEL_W + 40; x += 100 + rand() * 50) crown(px, { x, y: -14 + rand() * 30, rx: 80 + rand() * 30, ry: 26 + rand() * 8 }, 0, 1.15, true, 600 + Math.round(x))
	TREES.forEach((t, i) => crown(px, { x: t.x, y: 56 + rand() * 20, rx: 100, ry: 40 }, 0, 1.15, true, 400 + i))
	for (let i = 0; i < 18; i++) vine(px, rand() * LEVEL_W, 40 + rand() * 50, 40 + rand() * 60)
	for (let x = 60; x < LEVEL_W; x += 90 + rand() * 160) {
		const size = 0.7 + rand() * 0.4
		const dir = rand() < 0.5 ? -1 : 1
		if (!inGap(x, 24)) fern(px, x, FLOOR, size, dir)
	}
	for (let x = 40; x < LEVEL_W; x += 120 + rand() * 260) {
		const size = 0.8 + rand() * 0.4
		const two = rand() < 0.5
		if (inGap(x, 16)) continue
		mushroom(px, x, FLOOR, size)
		if (two) mushroom(px, x + 8, FLOOR, 0.7)
	}
	return px.canvas((ctx) => {
		TREES.forEach((t, i) => {
			// A broken-off branch or two, clear of the homes
			for (const y of [180, 380, 560, 820]) {
				if (HOMES.some((h) => h.tree === i && Math.abs(h.y - y) < 80)) continue
				const side = (i + Math.round(y / 10)) % 2 ? 1 : -1
				twig(ctx, t.x + side * (t.w / 2 - 2), y, side, 10 + ((i * 7 + y) % 8))
			}
		})
		for (const l of LIFTS) liftBeam(ctx, l)
		brokenBridge(ctx)
		HOMES.forEach((h) => {
			if (h.kind === 'birdhouse') birdhouse(ctx, h)
			deck(ctx, h)
			if (h.kind === 'hollow') lantern(ctx, TREES[h.tree].x - 26, h.y - 42)
		})
		shop(ctx, HOMES[SHOP])
		for (const [from, to] of BRIDGES) {
			post(ctx, deckOf(HOMES[from]).right, HOMES[from].y)
			post(ctx, deckOf(HOMES[to]).left, HOMES[to].y)
		}
		for (const d of LADDERS) ladder(ctx, d)
	})
}

interface TrunkSpec {
	x: number
	w: number
	base: string
	haze: number
	lit: number
	mist: number
	lean: number
	/** Bark lines and moss, for the nearer ones. */
	detail: boolean
	seed: number
}
/**
 * A trunk up out of the ground, its middle at x where it stands, up out of
 * sight: narrowing as it goes up, flaring at its foot. In flat bands: a dark
 * edge, its shaded side, its middle, its side towards the glow, rimmed in
 * it; long lines of bark up it, and moss round its foot, near enough to see.
 */
function trunk(px: Pixels, t: TrunkSpec) {
	const pal = barkTones(t.base, t.lit)
	const top = -MARGIN - 4
	const foot = px.floor + 4
	const side = Math.sign(px.glowX - t.x) || 1
	const lines = Math.max(2, Math.round(t.w / 13))
	const mossTop = foot - 9 - noise(t.x / 9, 0, t.seed) * 8
	for (let y = top; y < foot; y++) {
		const up = (foot - y) / (foot - top)
		const cx = t.x + t.lean * up + (noise(y / 70, 1, t.seed) - 0.5) * t.w * 0.12
		const flare = clamp01((y - (foot - t.w * 0.7)) / (t.w * 0.7)) ** 2
		const half = (t.w / 2) * (1 - 0.14 * up) + flare * t.w * 0.36
		const misty = t.haze + (1 - t.haze) * t.mist * clamp01((y - (px.floor - 98)) / 100)
		const wander = (noise(y / 26, 3, t.seed) - 0.5) * 0.3
		for (let x = Math.floor(cx - half); x <= Math.ceil(cx + half); x++) {
			const u = (x + 0.5 - cx) / half
			if (Math.abs(u) > 1) continue
			const s = u * side + wander
			let i = s < -0.9 ? 0 : s < -0.4 ? 1 : s < 0.45 ? 2 : s < 0.88 ? 3 : 4
			if (t.lit < 0.5 && i === 4) i = 3
			if (t.detail) {
				// Long lines of bark up it, broken here and there
				for (let k = 0; k < lines; k++) {
					const at = -0.7 + (1.4 * (k + 0.5)) / lines + (noise(y / 34, k, t.seed) - 0.5) * 0.3
					if (Math.abs(u - at) * half < 0.6 && noise(k * 5, y / 16, t.seed + k) > 0.35) i = Math.max(0, i - 1)
				}
			}
			let c = pal[i]
			// Moss round its foot, lit on the glow's side
			if (t.detail && y > mossTop + Math.sin(u * 6 + t.seed) * 2) c = MOSS[s > 0.4 ? 3 : y < mossTop + 3 ? 3 : 2]
			px.set(x, y, mix(c, px.haze(x, y), misty))
		}
	}
}

/** A branch's bark: shaded under, its middle, and lit along its top. */
const BARK = ['#2a1e12', '#463422', '#6e5a41']

/**
 * A branch from `from` out to `to`, bowed up in its middle by `bow`: `w0`
 * across where it starts, tapering to `w1`; coloured by `tone` (0 its
 * shaded underside, 1 its middle, 2 its lit top, or its left side, going
 * up or down more than across).
 */
function limb(px: Pixels, from: Point, to: Point, w0: number, w1: number, bow: number, tone: (x: number, y: number, t: number) => RGB) {
	const len = Math.hypot(to.x - from.x, to.y - from.y)
	const steps = Math.ceil(len * 2)
	const flat = Math.abs(to.x - from.x) >= Math.abs(to.y - from.y)
	for (let i = 0; i <= steps; i++) {
		const t = i / steps
		const x = from.x + (to.x - from.x) * t
		const y = from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * bow
		// Flared at its foot, then evenly thinner
		const w = Math.max(1, w1 + (w0 - w1) * (1 - t) ** 1.4)
		const n = Math.round(w)
		for (let o = 0; o < n; o++) {
			const shade = n === 1 ? 1 : o === 0 ? 2 : o === n - 1 ? 0 : 1
			const d = o - (n - 1) / 2
			if (flat) px.set(x, y + d, tone(x, y + d, shade))
			else px.set(x + d, y, tone(x + d, y, shade))
		}
	}
}

/**
 * A crown of leaves, as pixel artists draw them: clumps out on its
 * branches, the lower ones over the higher, each a dark mass of leaves with
 * lots of single leaves over it. A leaf's a little pointed diamond, out from
 * its clump's middle, drooping a little, split down its length: the upper
 * half lit, the other a shade darker. The leaves on a clump's top, towards
 * the glow, are lit most, and drawn last, over the rest; those under it,
 * and the clumps low in the crown, are darker. Between the clumps, here and
 * there, its branches show, out of its tree at `stem`.
 */
function crown(
	px: Pixels,
	c: { x: number; y: number; rx: number; ry: number },
	haze: number,
	size: number,
	glint: boolean,
	seed: number,
	stem = c.x,
	/** Half its tree's width, for its branches to leave it from its side. */
	trunk = 0,
) {
	const rand = seeded(seed + 1)
	const lx = Math.max(-1, Math.min(1, (px.glowX - c.x) / 200))
	const light = { x: lx * 0.6, y: -0.8 }
	const n = Math.max(4, Math.round((c.rx * c.ry) / (150 * size * size)))
	const clumps: { x: number; y: number; r: number }[] = []
	for (let i = 0; i < n; i++) {
		const a = rand() * Math.PI * 2
		const d = Math.sqrt(rand()) * 0.85
		clumps.push({ x: c.x + Math.cos(a) * d * c.rx, y: c.y + Math.sin(a) * d * c.ry * 0.9, r: (14 + rand() * 9) * size })
	}
	clumps.sort((a, b) => a.y - b.y)
	const hazed = (colour: RGB, x: number, y: number) => mix(colour, px.haze(x, y), haze)
	// Its branches, out of its tree (from the side of its trunk), each from a little below its clump:
	// thick where they leave the tree, tapering, lit along the top and shaded under, with a twig or two off them
	const bark = BARK.map((c) => rgb(c))
	const tone = (x: number, y: number, t: number) => hazed(bark[t], x, y)
	// (Their twigs from a dice of their own, so the leaves come out as they did)
	const twigRand = seeded(seed + 7)
	for (const k of clumps) {
		const side = Math.sign(k.x - stem) || 1
		const from = { x: stem + side * Math.max(0, trunk - 3), y: k.y + 12 + Math.abs(k.x - stem) * 0.35 }
		const to = { x: k.x, y: k.y + k.r * 0.3 }
		const len = Math.hypot(to.x - from.x, to.y - from.y)
		if (len < 4) continue
		const bow = 4 + len * 0.04
		const w0 = Math.max(2, (3 + Math.min(3, len / 30)) * size)
		const w1 = Math.max(1, 1.3 * size)
		const along = (t: number) => ({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * bow })
		// Twigs first, so the branch covers where they leave it
		for (const at of [0.45 + twigRand() * 0.1, 0.7 + twigRand() * 0.1]) {
			if (twigRand() < 0.3 || len < 30) continue
			const p = along(at)
			const up = twigRand() < 0.7 ? -1 : 1
			const tl = (6 + twigRand() * 8) * size
			limb(px, p, { x: p.x + side * tl * 0.8, y: p.y + up * tl * 0.6 }, Math.max(1.5, 2 * size), 1, 1, tone)
		}
		limb(px, from, to, w0, w1, bow, tone)
	}
	const top = glint ? 4 : 3
	for (const k of clumps) {
		// Low in the crown, in the shade of the rest
		const shade = clamp01((k.y - c.y) / c.ry) * 0.3
		// The dark mass of leaves inside it
		px.disc(k.x, k.y + 1, k.r * 0.6, (x, y) => hazed(LEAF[0], x, y))
		const leaves: Leaf[] = []
		const count = Math.round((k.r * k.r) / (7 * size * size))
		for (let i = 0; i < count; i++) {
			const a = rand() * Math.PI * 2
			const d = Math.sqrt(rand()) * k.r * 0.85
			const ox = Math.cos(a) * d
			const oy = Math.sin(a) * d
			// Out from the middle, drooping a little
			let dx = ox / k.r
			let dy = oy / k.r + 0.35
			const len = Math.hypot(dx, dy) || 1
			dx /= len
			dy /= len
			// How lit: towards the glow, on top
			const l = 0.55 + (-(ox * light.x + oy * light.y) / k.r) * 0.45 - shade + (rand() - 0.5) * 0.15
			leaves.push({ x: k.x + ox, y: k.y + oy, dx, dy, long: (6 + rand() * 4) * size, wide: (3 + rand() * 2) * size, l })
		}
		// The darkest first, so the lit ones come over them
		leaves.sort((a, b) => a.l - b.l)
		for (const f of leaves) {
			const shade = Math.max(0, Math.min(top - 1, Math.floor(f.l * top)))
			leaf(px, f, (x, y, lit) => hazed(LEAF[Math.min(top, shade + (lit ? 1 : 0))], x, y))
		}
	}
}

interface Leaf {
	x: number
	y: number
	/** Which way it points, from stalk to tip. */
	dx: number
	dy: number
	long: number
	wide: number
	/** How lit it is, 0 to 1. */
	l: number
}
/**
 * One leaf: a pointed diamond along (dx, dy), widest at (x, y), a third of
 * the way from its stalk to its tip; coloured by which half a pixel's in, the
 * lit half the upper one.
 */
function leaf(px: Pixels, f: Leaf, colour: (x: number, y: number, lit: boolean) => RGB) {
	const back = { x: f.x - f.dx * f.long * 0.3, y: f.y - f.dy * f.long * 0.3 }
	const tip = { x: f.x + f.dx * f.long * 0.7, y: f.y + f.dy * f.long * 0.7 }
	// Across it, the way that's more up
	let nx = -f.dy
	let ny = f.dx
	if (ny > 0) {
		nx = -nx
		ny = -ny
	}
	const half = f.wide / 2
	// Only the pixels round it
	const left = Math.floor(Math.min(back.x, tip.x) - half)
	const right = Math.ceil(Math.max(back.x, tip.x) + half)
	const upper = Math.floor(Math.min(back.y, tip.y) - half)
	const lower = Math.ceil(Math.max(back.y, tip.y) + half)
	for (let y = upper; y <= lower; y++) {
		for (let x = left; x <= right; x++) {
			const ax = x + 0.5 - back.x
			const ay = y + 0.5 - back.y
			const along = (ax * f.dx + ay * f.dy) / f.long
			if (along < 0 || along > 1) continue
			const across = ax * nx + ay * ny
			const width = half * (along < 0.3 ? along / 0.3 : (1 - along) / 0.7)
			if (Math.abs(across) > width) continue
			px.set(x, y, colour(x, y, across > 0))
		}
	}
}

/** Shafts of golden light down through the leaves: flat, faint, wider as they come down. */
function beams() {
	const { w, h } = layerSize(BEAMS.speed)
	const floor = h - (H - GROUND_ON_SCREEN)
	const canvas = document.createElement('canvas')
	canvas.width = w + MARGIN * 2
	canvas.height = h + MARGIN * 2
	const ctx = canvas.getContext('2d')!
	ctx.translate(MARGIN, MARGIN)
	ctx.fillStyle = '#fff1bd'
	ctx.globalAlpha = BEAMS.alpha
	const rand = seeded(31)
	for (let x = 60; x < w + 200; x += BEAMS.apart * (0.5 + rand())) {
		const lean = -60 - rand() * 160
		const wide = 9 + rand() * 18
		for (const k of [1, 0.5]) {
			art.fillPolygon(ctx, [
				{ x: x - wide * k * 0.5, y: -MARGIN },
				{ x: x + wide * k * 0.5, y: -MARGIN },
				{ x: x + lean + wide * k * 1.4, y: floor },
				{ x: x + lean - wide * k * 1.4, y: floor },
			])
		}
	}
	return canvas
}

/** The forest floor: a band of moss, lit along its top, over dark earth; tufts of grass up out of it. */
function ground(px: Pixels) {
	const earth = ['#2a1f10', '#3a2a15'].map(rgb)
	for (let x = -MARGIN; x < px.w + MARGIN; x++) {
		if (inGap(x)) {
			pit(px, x)
			continue
		}
		const top = px.floor - 1 - Math.round(noise(x / 16, 0, 41) * 2)
		const under = px.floor + 4 + Math.round(noise(x / 11, 1, 41) * 3)
		for (let y = top; y < px.h + MARGIN; y++) px.set(x, y, y === top ? MOSS[3] : y < under ? MOSS[2] : y < under + 3 ? earth[1] : earth[0])
	}
	// Tufts of grass
	const rand = seeded(46)
	for (let x = -MARGIN; x < px.w + MARGIN; x += 5 + Math.floor(rand() * 10)) {
		const tall = 3 + Math.floor(rand() * 3)
		if (inGap(x, 3)) continue
		const base = px.floor - 1
		for (let i = 1; i <= tall; i++) px.set(x, base - i, i === tall ? MOSS[4] : MOSS[3])
		for (let i = 1; i < tall - 1; i++) {
			px.set(x - Math.ceil(i / 2), base - i, MOSS[3])
			px.set(x + Math.ceil(i / 2), base - i, MOSS[2])
		}
	}
}

/** Whether x is over the gap in the forest floor (or within `edge` of it). */
const inGap = (x: number, edge = 0) => x >= GAP.left - edge && x < GAP.right + edge

/** A column of the gap in the forest floor: its earth sides, roots hanging off them, and dark, down and down. */
function pit(px: Pixels, x: number) {
	const dark = rgb('#060403')
	const earth = ['#1c140a', '#2a1f10', '#3a2a15', '#4a361c'].map(rgb)
	const fromSide = Math.min(x - GAP.left, GAP.right - 1 - x)
	// Its sides: the earth under the floor, broken off ragged, going back into the dark
	const ragged = Math.round(noise(x / 3, 5, 77) * 4)
	for (let y = px.floor - 1; y < px.h + MARGIN; y++) {
		const depth = y - px.floor
		const side = fromSide < 6 - Math.min(5, depth / 14) + ragged * 0.5
		const c = side ? earth[Math.max(0, Math.min(3, 3 - Math.floor(depth / 18)))] : mix(earth[0], dark, clamp01(0.45 + depth / 70))
		px.set(x, y, c)
	}
	// Roots, hanging down off its edges
	if (fromSide < 16 && hash(x, 3, 91) < 0.22) {
		const long = 8 + Math.floor(hash(x, 4, 91) * 22)
		for (let i = 0; i < long; i++) px.set(x + Math.round(Math.sin(i * 0.4 + x) * 0.8), px.floor + 3 + i, earth[2])
	}
}

/** A rope bridge over the gap, long broken: its posts still up at each side, its ropes and the last of its planks hanging down into the dark. */
function brokenBridge(ctx: CanvasRenderingContext2D) {
	const hang = (from: { x: number; y: number }, dir: number, long: number, planks: number) => {
		// Its two ropes, down off the post, and planks still on them, hanging every which way
		const rope = (t: number, dy: number) => ({ x: from.x + dir * (Math.sin(t * 1.6) * 16 + t * 4), y: from.y + dy + t * long })
		ctx.fillStyle = COLOUR.rope
		for (const dy of [0, 7]) {
			for (let i = 0; i < 40; i++) {
				const a = rope(i / 40, dy)
				const b = rope((i + 1) / 40, dy)
				art.drawLine(ctx, Math.round(a.x), Math.round(a.y), Math.round(b.x), Math.round(b.y), 1)
			}
		}
		for (let k = 0; k < planks; k++) {
			const a = rope(0.15 + k * 0.22, 3)
			const x = Math.round(a.x)
			const y = Math.round(a.y)
			const lean = (k % 2 ? 1 : -1) * (2 + k)
			fill(ctx, art.INK, x - 2, y - 5, 5, 11)
			fill(ctx, COLOUR.wood, x - 1, y - 4, 3, 9)
			fill(ctx, COLOUR.woodDark, x + 1, y - 4, 1, 9)
			ctx.fillStyle = art.INK
			art.drawLine(ctx, x, y - 6, x + lean, y - 9, 1)
		}
	}
	for (const [x, dir, long, planks] of [
		[GAP.left - 8, 1, 44, 2],
		[GAP.right + 8, -1, 32, 1],
	] as const) {
		post(ctx, x, FLOOR)
		hang({ x, y: FLOOR - POST + 3 }, dir, long, planks)
	}
	// A snapped end of rope, still tied round the far post's top
	ctx.fillStyle = COLOUR.rope
	art.drawLine(ctx, GAP.right + 8, FLOOR - POST + 3, GAP.right + 3, FLOOR - POST + 10, 1)
}

/**
 * A great trunk at one of the forest's ends, close by, in front of everything:
 * dark, grooved bark, its roots flaring out at its foot (at the far end, into
 * an arch over the forest floor, the way on). Its own picture, from the top
 * of the level to just under the floor; and where its left edge is.
 */
function greatTrunk(t: { x: number; w: number; opening?: { w: number; h: number } }) {
	const flare = FLARE
	/** Its bark's own grain: the arch's as it was, the other's not the same. */
	const seed = t.opening ? 0 : 10
	const w = t.w + flare * 2
	const h = FLOOR + 4
	const cx = w / 2
	const c = document.createElement('canvas')
	c.width = w
	c.height = h
	const g = c.getContext('2d')!
	const img = g.createImageData(w, h)
	const bark = barkTones('#4a3826', 0.7)
	const inside = rgb('#120c06')
	const moss = MOSS
	const set = (x: number, y: number, col: RGB) => {
		const i = (y * w + x) * 4
		img.data[i] = col[0]
		img.data[i + 1] = col[1]
		img.data[i + 2] = col[2]
		img.data[i + 3] = 255
	}
	const o = t.opening
	const r = o ? o.w / 2 : 0
	/** Whether (x, y) is in the way through its roots, grown by `grow`; none if it's got none. */
	const opening = (x: number, y: number, grow: number) => {
		if (!o) return false
		const dx = Math.abs(x + 0.5 - cx)
		const top = FLOOR - o.h
		if (y < top - grow || dx > r + grow) return false
		return y >= top + r || Math.hypot(dx, y + 0.5 - (top + r)) <= r + grow
	}
	for (let y = 0; y < h; y++) {
		const low = clamp01((y - (FLOOR - 150)) / 150)
		const half = t.w / 2 + flare * low * low + (noise(y / 20, 2, 61 + seed) - 0.5) * 3
		for (let x = 0; x < w; x++) {
			const dx = x + 0.5 - cx
			if (Math.abs(dx) > half) continue
			if (opening(x, y, 0)) continue
			// Grooved bark, lit a little from the right, darker at its edges and round the arch
			const across = dx / half
			const groove = noise(x / 2.6, y / 26, 63 + seed)
			let l = 0.5 + across * 0.22 + (groove - 0.5) * 0.7
			if (Math.abs(dx) > half - 2) l = 0
			else if (opening(x, y, 3)) l = Math.min(l, 0.12)
			let col = bark[tone(l)]
			// Moss on its roots, low down
			if (y > FLOOR - 40 && noise(x / 5, y / 4, 64 + seed) > 0.62) col = moss[1 + Math.floor(noise(x / 3, y / 3, 65 + seed) * 3)]
			// And the way through: dark, deep in, at its sides
			if (opening(x, y, 6) && !opening(x, y, 3)) col = mix(col, inside, 0.5)
			set(x, y, col)
		}
	}
	g.putImageData(img, 0, 0)
	return { canvas: c, left: t.x - cx }
}

/** A home's hollow in its trunk, over its deck, arched over the top: dark under its arch, warmer low down, its lip lit on the glow's side. */
function hollow(px: Pixels, home: Home) {
	const t = TREES[home.tree]
	const h = { x: t.x - 17, y: home.y - 52, w: 34, h: 52 }
	const r = h.w / 2
	const cx = h.x + r
	const side = Math.sign(px.glowX - cx) || 1
	const inside = ['#150e08', '#22180e', '#332414'].map(rgb)
	const lip = barkTones('#7a6245')
	const within = (x: number, y: number, grow: number) => {
		if (y < h.y - grow || y >= h.y + h.h) return false
		if (y < h.y + r) return Math.hypot(x + 0.5 - cx, y + 0.5 - (h.y + r)) <= r + grow
		return x >= h.x - grow && x < h.x + h.w + grow
	}
	for (let y = h.y - 3; y < h.y + h.h; y++) {
		for (let x = h.x - 3; x < h.x + h.w + 3; x++) {
			if (within(x, y, 0)) px.set(x, y, inside[tone((y - h.y) / h.h, 3)])
			else if (within(x, y, 2.5)) px.set(x, y, (x - cx) * side > 0 || y < h.y + 4 ? lip[4] : lip[0])
		}
	}
}

/** A vine down from the leaves, leaves along it either side. */
function vine(px: Pixels, x: number, y: number, len: number) {
	for (let i = 0; i < len; i++) {
		const vx = Math.round(x + Math.sin(i / 9 + x) * 1.5)
		px.set(vx, y + i, LEAF[1])
		if (i % 5 === 0) {
			const s = (i / 5) % 2 ? 1 : -1
			px.set(vx + s, y + i, LEAF[3])
			px.set(vx + s * 2, y + i, LEAF[3])
			px.set(vx + s, y + i + 1, LEAF[2])
		}
	}
}

/** A fern up out of the forest floor: fronds arching out each way, leaflets along them. */
function fern(px: Pixels, x: number, y: number, s: number, dir: number) {
	const fronds = [
		{ a: -2.2, len: 22 },
		{ a: -1.75, len: 26 },
		{ a: -1.3, len: 24 },
		{ a: -0.95, len: 18 },
	]
	for (const f of fronds) {
		const len = f.len * s
		const a = dir > 0 ? f.a : -Math.PI - f.a
		for (let i = 0; i < len; i++) {
			const k = i / len
			// Arching over, more the further out
			const ang = a + (Math.cos(a) > 0 ? 1 : -1) * k * k * 1.1
			const fx = x + Math.cos(ang) * i
			const fy = y + Math.sin(ang) * i * 0.95 + k * k * 6
			px.set(fx, fy, MOSS[1])
			if (i % 2 === 0 && k < 0.92) {
				const leaf = Math.max(1, Math.round((1 - k) * 4 * s))
				for (let j = 1; j <= leaf; j++) {
					px.set(fx - Math.sin(ang) * j, fy + Math.cos(ang) * j * 0.6 + j * 0.3, MOSS[2])
					px.set(fx + Math.sin(ang) * j, fy - Math.cos(ang) * j * 0.6 + j * 0.3, MOSS[3])
				}
			}
		}
	}
}

/** A little mushroom: a pale stem, an orange cap, lit on top, a spot or two. */
function mushroom(px: Pixels, x: number, y: number, s: number) {
	const stem = rgb('#efe0bd')
	const stemDark = rgb('#bca983')
	const cap = ['#a8401a', '#e2702c', '#ffa458'].map(rgb)
	const tall = Math.round(5 * s)
	const r = 3.5 * s
	for (let i = 1; i <= tall; i++) {
		px.set(x, y - i, stem)
		px.set(x + 1, y - i, stemDark)
	}
	const top = y - tall - 1
	for (let dy = -Math.ceil(r); dy <= 0; dy++) {
		for (let dx = -Math.ceil(r) - 1; dx <= Math.ceil(r) + 1; dx++) {
			const ex = dx / (r + 1)
			const ey = dy / r
			if (ex * ex + ey * ey > 1) continue
			px.set(x + dx, top + dy, cap[dy === 0 ? 0 : ex < 0.1 && ey < -0.3 ? 2 : 1])
		}
	}
	px.set(x - 1, top - Math.round(r * 0.5), stem)
	if (s > 0.8) px.set(x + 2, top - 1, stem)
}

/** A lantern hanging on a bracket, in a round of its light. */
function lantern(ctx: CanvasRenderingContext2D, x: number, y: number) {
	ctx.fillStyle = '#ffd772'
	for (const [r, alpha] of [
		[15, 0.14],
		[9, 0.18],
	]) {
		ctx.globalAlpha = alpha
		art.drawDisc(ctx, x + 0.5, y + 4.5, r)
	}
	ctx.globalAlpha = 1
	fill(ctx, '#1c140c', x, y - 4, 6, 1)
	fill(ctx, '#1c140c', x + 1, y - 4, 1, 4)
	fill(ctx, '#1c140c', x - 2, y, 6, 9)
	fill(ctx, '#ffb43c', x - 1, y + 2, 4, 5)
	fill(ctx, '#ffe27a', x, y + 3, 2, 3)
	fill(ctx, '#fff6c8', x, y + 4, 2, 1)
}

/** A twig: a broken-off branch, up and out of a trunk's side, forked at its end. */
function twig(ctx: CanvasRenderingContext2D, x: number, y: number, dir: number, len: number) {
	ctx.fillStyle = COLOUR.branch
	const end = { x: x + dir * len, y: y - len * 0.7 }
	art.fillPolygon(ctx, [
		{ x, y: y - 3 },
		{ x: end.x, y: end.y - 1 },
		{ x: end.x + dir, y: end.y + 1 },
		{ x, y: y + 2 },
	])
	art.drawLine(ctx, Math.round(end.x - dir * len * 0.4), Math.round(end.y + len * 0.28), Math.round(end.x - dir * 2), Math.round(end.y - len * 0.5), 2)
}

// --- The homes, and the ways between them ----------------------------------------------

/** A birdhouse: how wide and tall its box, how far its roof comes out past it, and how high its ridge is over its eaves. */
const BIRDHOUSE = { w: 64, h: 36, eaves: 9, ridge: 22 }
const BIRDHOUSE_WOOD = { light: '#e8c890', base: '#d4a668', dark: '#a8783f', line: '#bb8a50' }
const ROOFS = {
	wood: { light: '#b07444', base: '#86502a', dark: '#5a3218' },
	moss: { light: '#9cba4a', base: '#66872c', dark: '#3d5619' },
}
/** A birdhouse's roof: its middle, how far it comes out each way, and its eaves' and its ridge's heights. */
function roofOf(h: Home) {
	const x = TREES[h.tree].x
	const half = BIRDHOUSE.w / 2 + BIRDHOUSE.eaves
	const eaves = h.y - BIRDHOUSE.h - 2
	return { x, left: x - half, right: x + half, eaves, ridge: eaves - BIRDHOUSE.ridge }
}

/**
 * A birdhouse on a home's deck, in front of its trunk: a box of planks, a
 * round hole for a door with a perch under it, a little lit window, and a
 * pitched roof of shingles to stand on; a lantern under its eaves.
 */
function birdhouse(ctx: CanvasRenderingContext2D, h: Home) {
	const r = roofOf(h)
	const left = r.x - BIRDHOUSE.w / 2
	const right = left + BIRDHOUSE.w
	const top = h.y - BIRDHOUSE.h
	const wood = BIRDHOUSE_WOOD
	// The box, its gable up under the roof
	ctx.fillStyle = art.INK
	art.fillPolygon(ctx, [
		{ x: left - 1, y: h.y },
		{ x: left - 1, y: top },
		{ x: r.x, y: r.ridge + 4 },
		{ x: right + 1, y: top },
		{ x: right + 1, y: h.y },
	])
	ctx.fillStyle = wood.base
	art.fillPolygon(ctx, [
		{ x: left, y: h.y },
		{ x: left, y: top + 1 },
		{ x: r.x, y: r.ridge + 6 },
		{ x: right, y: top + 1 },
		{ x: right, y: h.y },
	])
	// Its planks, up and down; lit down one side, shaded down the other, and under the eaves
	for (let x = left + 8; x < right; x += 8) fill(ctx, wood.line, x, r.ridge + 6, 1, h.y - r.ridge - 6)
	fill(ctx, wood.light, left, top + 1, 2, BIRDHOUSE.h - 1)
	fill(ctx, wood.dark, right - 3, top + 1, 3, BIRDHOUSE.h - 1)
	fill(ctx, wood.dark, left, top + 1, BIRDHOUSE.w, 2)
	// Its door: a round hole, dark inside, and a perch under it
	const door = { x: r.x, y: top + 15 }
	ctx.fillStyle = art.INK
	art.drawDisc(ctx, door.x, door.y, 9)
	ctx.fillStyle = '#1e140b'
	art.drawDisc(ctx, door.x, door.y, 8)
	ctx.fillStyle = '#3a2614'
	art.drawDisc(ctx, door.x + 1, door.y + 2, 5)
	fill(ctx, art.INK, door.x - 1, door.y + 9, 3, 3)
	fill(ctx, art.INK, door.x - 7, door.y + 11, 15, 3)
	fill(ctx, wood.dark, door.x - 6, door.y + 12, 13, 1)
	// A little window, lit inside
	const win = { x: left + 7, y: top + 8 }
	fill(ctx, art.INK, win.x, win.y, 11, 11)
	fill(ctx, '#ffd772', win.x + 1, win.y + 1, 9, 9)
	fill(ctx, '#ffeeb0', win.x + 1, win.y + 1, 4, 4)
	fill(ctx, art.INK, win.x + 5, win.y + 1, 1, 9)
	fill(ctx, art.INK, win.x + 1, win.y + 5, 9, 1)
	// The roof: its top's where he stands; shingles in rows down it
	const roof = ROOFS[h.roof ?? 'wood']
	const thick = 6
	for (const dir of [-1, 1]) {
		const eave = dir < 0 ? r.left : r.right
		ctx.fillStyle = art.INK
		art.fillPolygon(ctx, [
			{ x: r.x, y: r.ridge - 1 },
			{ x: eave + dir, y: r.eaves - 1 },
			{ x: eave + dir, y: r.eaves + thick + 1 },
			{ x: r.x, y: r.ridge + thick + 1 },
		])
		ctx.fillStyle = roof.base
		art.fillPolygon(ctx, [
			{ x: r.x, y: r.ridge },
			{ x: eave, y: r.eaves },
			{ x: eave, y: r.eaves + thick },
			{ x: r.x, y: r.ridge + thick },
		])
		// Lit along its top, dark along its eaves; the shingles' edges across, staggered
		const run = Math.abs(eave - r.x)
		for (let i = 2; i <= run; i++) {
			const x = Math.round(r.x + dir * i)
			const y = Math.round(r.ridge + ((r.eaves - r.ridge) * i) / run)
			fill(ctx, roof.light, x, y, 1, 1)
			fill(ctx, roof.dark, x, y + thick - 1, 1, 1)
			if (i % 6 === 0) fill(ctx, roof.dark, x, y + 1, 1, 2)
			if (i % 6 === 3) fill(ctx, roof.dark, x, y + 3, 1, 2)
		}
	}
	// A cap along the ridge
	fill(ctx, art.INK, r.x - 3, r.ridge - 3, 7, 4)
	fill(ctx, roof.light, r.x - 2, r.ridge - 2, 5, 2)
	lantern(ctx, r.left + 7, r.eaves + thick + 5)
}

/** The shop: the birdhouse at the top of the forest, at its far end. */
const SHOP = 13

/** The shop's sign on its front, and a crate of pinecones out on its deck. */
function shop(ctx: CanvasRenderingContext2D, h: Home) {
	const r = roofOf(h)
	const top = h.y - BIRDHOUSE.h
	// Its sign, nailed up beside the door
	const sx = r.x + 10
	const sy = top + 8
	fill(ctx, art.INK, sx, sy, 22, 10)
	fill(ctx, '#ecd9ad', sx + 1, sy + 1, 20, 8)
	fill(ctx, '#d2b980', sx + 1, sy + 7, 20, 2)
	art.drawText(ctx, 'SHOP', sx + 4, sy + 2, '#7a3a1a', 1, false)
	// The crate, and the pinecones heaped in it
	const left = deckOf(h).left
	const cx = left + 2
	const cy = h.y - 9
	for (const [x, y] of [
		[3, -2],
		[8, -3],
		[13, -2],
		[5, -6],
		[11, -6],
	]) {
		fill(ctx, art.INK, cx + x - 2, cy + y - 3, 5, 6)
		fill(ctx, '#8a5a2b', cx + x - 1, cy + y - 2, 3, 4)
		fill(ctx, '#c08a4a', cx + x - 1, cy + y - 2, 1, 1)
		fill(ctx, '#c08a4a', cx + x + 1, cy + y, 1, 1)
	}
	fill(ctx, art.INK, cx, cy, 17, 9)
	fill(ctx, COLOUR.wood, cx + 1, cy + 1, 15, 7)
	fill(ctx, COLOUR.woodDark, cx + 1, cy + 4, 15, 1)
	fill(ctx, COLOUR.woodDark, cx + 5, cy + 1, 1, 7)
	fill(ctx, COLOUR.woodDark, cx + 11, cy + 1, 1, 7)
}

/** A home's deck, out across its trunk, on struts into it. */
function deck(ctx: CanvasRenderingContext2D, h: Home) {
	const t = TREES[h.tree]
	const { left, right, y } = deckOf(h)
	ctx.fillStyle = COLOUR.woodDark
	for (const at of [left + 12, right - 12]) {
		const into = at < t.x ? t.x - t.w / 2 + 8 : t.x + t.w / 2 - 8
		art.drawLine(ctx, at, y + 5, into, y + 26, 3)
	}
	fill(ctx, art.INK, left, y, right - left, 6)
	fill(ctx, COLOUR.wood, left + 1, y + 1, right - left - 2, 3)
	fill(ctx, COLOUR.woodDark, left + 1, y + 4, right - left - 2, 1)
	for (let x = left + 9; x < right - 2; x += 9) fill(ctx, COLOUR.woodDark, x, y + 1, 1, 3)
}

/** How tall the posts the bridges' ropes are tied to are. */
const POST = 24
/** A post at a deck's end, for a bridge's ropes. */
function post(ctx: CanvasRenderingContext2D, x: number, y: number) {
	fill(ctx, art.INK, x - 2, y - POST, 5, POST)
	fill(ctx, COLOUR.woodDark, x - 1, y - POST + 1, 3, POST - 1)
	fill(ctx, COLOUR.wood, x - 1, y - POST + 1, 1, POST - 1)
}

/** A ladder: two rails with rungs between, the rails up past its top to hold on to. */
function ladder(ctx: CanvasRenderingContext2D, d: { x: number; top: number; bottom: number }) {
	const top = d.top - 14
	for (const x of [d.x - 8, d.x + 5]) {
		fill(ctx, art.INK, x, top, 4, d.bottom - top)
		fill(ctx, COLOUR.wood, x + 1, top + 1, 1, d.bottom - top - 1)
		fill(ctx, COLOUR.woodDark, x + 2, top + 1, 1, d.bottom - top - 1)
	}
	for (let y = d.bottom - 6; y > top + 2; y -= 8) {
		fill(ctx, art.INK, d.x - 4, y, 9, 3)
		fill(ctx, COLOUR.wood, d.x - 4, y + 1, 9, 1)
	}
}

// --- Lifts ------------------------------------------------------------------------

type Lift = (typeof LIFTS)[number]
/** A lift's wheel, on a beam out from its tree, high over its top stop: the rope down to its basket's middle off one side, the counterweight's off the other. */
const wheelOf = (l: Lift) => ({ x: l.x + l.w / 2 - 14, y: l.top - 64, r: 14 })

/** The beam a lift's wheel hangs from: from over the wheel's far side into its tree's trunk; its top. */
const beamOf = (l: Lift) => {
	const t = TREES[l.tree]
	const wheel = wheelOf(l)
	return { from: wheel.x - 14, to: t.x - t.w / 2 + 10, y: wheel.y - 22 }
}

/** The beam a lift's wheel hangs from, out from its tree's trunk, on a strut. */
function liftBeam(ctx: CanvasRenderingContext2D, l: Lift) {
	const wheel = wheelOf(l)
	const { from, to, y } = beamOf(l)
	ctx.fillStyle = COLOUR.woodDark
	art.drawLine(ctx, to - 34, y + 5, to - 2, y + 30, 3)
	fill(ctx, art.INK, from, y, to - from, 7)
	fill(ctx, COLOUR.wood, from + 1, y + 1, to - from - 2, 3)
	fill(ctx, COLOUR.woodDark, from + 1, y + 4, to - from - 2, 2)
	// The wheel's hanger
	fill(ctx, art.INK, wheel.x - 1, y + 7, 3, 15)
}

/**
 * A lift on a rope, beside a home's deck: a basket hanging from a wheel on
 * a beam, a sack of stones on the rope's other end to balance it, going up
 * as the basket goes down. Step or jump into it and it's off to its other
 * stop; come to its shaft at a stop it isn't at and it comes for him, and
 * turns back for him if it was going. The folk ride it too: calling it,
 * and sending it off once they're in.
 */
function lift(world: ForestWorld, id: string, l: Lift): ForestLift & { controller: ReturnType<typeof createController> } {
	const wheel = wheelOf(l)
	let y: number = l.start === 'top' ? l.top : l.bottom
	let target = y
	let onFor = 0
	let idle = 0
	let turned = 0
	let speed = 0
	/** Sent off by someone in it: it goes on there whoever calls it. */
	let sent = false
	/** Held at its stop by someone getting in, a tick or two longer. */
	let held = 0
	const p: Platform = { id: `forest-${id}`, kind: 'demo', x: X(l.x), y: Y(y), w: l.w, hit: 99, moves: true }
	world.platforms.push(p)
	const pl = world.player
	const middle = X(l.x + l.w / 2)
	const otherOf = (stop: number) => (stop === l.top ? l.bottom : l.top)
	/** Blip by its shaft at a stop, on his feet, not in it. */
	const waiting = (stop: number) => pl.platform !== p && !!pl.platform && Math.abs(pl.y - Y(stop)) < 3 && Math.abs(pl.x - middle) < LIFT.call
	/** Off to a stop: turning back, if it was going the other way. */
	const go = (stop: number) => {
		if (target === stop) return
		if (y !== target) speed = 0
		target = stop
	}
	function onEnterFrame() {
		// Stood in its basket, at a stop level with the ground or a deck beside it, he's in it,
		// not on the ground under it (or it'd wait for him there for ever)
		if (y === target && pl.platform && pl.platform !== p && Math.abs(pl.y - Y(y)) < 3 && pl.x > p.x + 6 && pl.x < p.x + p.w - 6) {
			pl.platform = p
			pl.y = p.y
		}
		const on = pl.platform === p
		onFor = on ? onFor + 1 : 0
		if (held > 0) held--
		const stopped = y === target
		// Into it at a stop: off at once to its other one
		if (on && onFor === 1 && stopped) go(otherOf(y))
		// By its shaft where it isn't: it comes for him (unless someone in it sent it on)
		// (or someone's getting in it)
		for (const stop of [l.top, l.bottom]) if (!on && !sent && !held && waiting(stop) && !(stopped && y === stop)) go(stop)
		if (y === target) {
			// No one about: on its way again after a while; it waits for him if he's by it, or in it, though
			idle = on || waiting(y) ? 0 : idle + 1
			if (idle > LIFT.rest && !held && !ruin.on) go(otherOf(y))
		} else idle = 0
		if (y !== target) {
			// Getting going, and slowing as it comes to its stop
			const left = target - y
			speed = Math.min(LIFT.speed, speed + LIFT.speedUp, Math.max(0.4, Math.abs(left) * LIFT.ease))
			const step = Math.sign(left) * Math.min(speed, Math.abs(left))
			y += step
			turned += step
			if (y === target) {
				speed = 0
				sent = false
				idle = 0
			}
		}
		p.y = Y(y)
	}
	const stopOf = (worldY: number) => (Math.abs(worldY - Y(l.top)) < 1 ? l.top : l.bottom)
	const box = { x: X(l.x - 24), y: Y(wheel.y - 20), w: l.w + 32, h: l.bottom - wheel.y + 40 }
	const controller = createController({
		init: () => ({ id: `forest-${id}`, type: 'platform', x: () => box.x, y: () => box.y, width: () => box.w, height: () => box.h }),
		onEnterFrame,
		draw: ({ ctx }) => {
			// In the box's own pixels
			const ox = l.x - 24
			const oy = wheel.y - 20
			const wx = wheel.x - ox
			const wy = wheel.y - oy
			const bx = l.x - ox
			const by = Math.round(y - oy)
			const cx = bx + l.w / 2
			// The sack, on the far side of the wheel: down when the basket's up
			const sx = wx - wheel.r
			const sy = Math.round(wheel.y + 20 + (l.bottom - y) - oy)
			fill(ctx, COLOUR.branch, sx, wy, 1, sy - wy)
			fill(ctx, art.INK, sx - 6, sy, 13, 14)
			fill(ctx, '#8a6a3f', sx - 5, sy + 1, 11, 12)
			fill(ctx, '#a8854f', sx - 5, sy + 1, 3, 11)
			fill(ctx, art.INK, sx - 2, sy - 2, 5, 3)
			// The rope down to the basket, and its bridle out to the basket's corners
			const hook = by - 30
			fill(ctx, COLOUR.branch, cx, wy, 1, hook - wy)
			ctx.fillStyle = COLOUR.branch
			art.drawLine(ctx, cx, hook, bx + 1, by - 13, 1)
			art.drawLine(ctx, cx, hook, bx + l.w - 2, by - 13, 1)
			fill(ctx, art.INK, cx - 1, hook - 1, 3, 3)
			// The wheel, turning as the rope runs over it
			ctx.fillStyle = art.INK
			art.drawDisc(ctx, wx + 0.5, wy + 0.5, wheel.r + 1)
			ctx.fillStyle = COLOUR.woodDark
			art.drawDisc(ctx, wx + 0.5, wy + 0.5, wheel.r)
			ctx.fillStyle = COLOUR.wood
			art.drawDisc(ctx, wx + 0.5, wy + 0.5, wheel.r - 3)
			ctx.fillStyle = COLOUR.woodDark
			for (let k = 0; k < 3; k++) {
				const a = turned / wheel.r + (k * Math.PI) / 3
				const dx = Math.cos(a) * (wheel.r - 3)
				const dy = Math.sin(a) * (wheel.r - 3)
				art.drawLine(ctx, Math.round(wx - dx), Math.round(wy - dy), Math.round(wx + dx), Math.round(wy + dy), 1)
			}
			fill(ctx, art.INK, wx - 1, wy - 1, 3, 3)
			// The basket: its floor, its corner posts, and its rail
			fill(ctx, art.INK, bx, by, l.w, 7)
			fill(ctx, COLOUR.wood, bx + 1, by + 1, l.w - 2, 3)
			fill(ctx, COLOUR.woodDark, bx + 1, by + 4, l.w - 2, 2)
			for (const x of [bx, bx + l.w - 4]) {
				fill(ctx, art.INK, x, by - 13, 4, 13)
				fill(ctx, COLOUR.wood, x + 1, by - 12, 2, 12)
			}
			fill(ctx, art.INK, bx, by - 14, l.w, 3)
			fill(ctx, COLOUR.wood, bx + 1, by - 13, l.w - 2, 1)
		},
	})
	return {
		controller,
		floor: p,
		left: X(l.x),
		right: X(l.x + l.w),
		top: Y(l.top),
		bottom: Y(l.bottom),
		at: () => (y === target ? Y(y) : null),
		call: (stop) => {
			// Called where it is: it waits there for them
			if (y === target && y === stopOf(stop)) {
				held = 2
				idle = 0
				return
			}
			// Stopped somewhere else: it comes, unless someone's getting in it there, or Blip's in it or by it
			if (y !== target || held || pl.platform === p || waiting(y)) return
			go(stopOf(stop))
		},
		send: (stop) => {
			go(stopOf(stop))
			sent = true
			idle = 0
		},
	}
}

// --- The air ------------------------------------------------------------------------

/**
 * The air in the glow, moving: motes of light drifting up and twinkling,
 * and leaves fluttering down. Behind Blip, in front of the trees. They're
 * a view's worth, over and over across the level, so they're everywhere.
 */
/** A leaf falling in the ruin: withered. */
const DEAD_LEAF = { light: '#8a7d6a', dark: '#5a5045' }

function air(world: ForestWorld) {
	const rand = seeded(77)
	const motes = Array.from({ length: 30 }, () => ({ x: rand() * W, y: rand() * H, phase: rand() * Math.PI * 2, rise: 0.04 + rand() * 0.08 }))
	const COLOURS = [
		{ light: '#f0a040', dark: '#b8571e' },
		{ light: '#e8743a', dark: '#a8401a' },
		{ light: '#f2c94a', dark: '#b88a22' },
		{ light: '#c8b84a', dark: '#8a7a22' },
	]
	const leaves = Array.from({ length: 8 }, () => ({
		x: rand() * W,
		y: rand() * H,
		fall: 0.22 + rand() * 0.2,
		drift: (rand() - 0.4) * 0.25,
		phase: rand() * Math.PI * 2,
		colour: COLOURS[Math.floor(rand() * COLOURS.length)],
	}))
	let t = 0
	/** Where in the view something is, at n in a tile `size` across, the tiles laid all over the world. */
	const wrap = (n: number, size: number) => ((n % size) + size) % size
	return createController({
		init: () => ({ id: 'forest-air', type: 'puff', x: () => world.view().x, y: () => world.view().y, width: () => W, height: () => H }),
		onEnterFrame: () => {
			t++
			for (const m of motes) {
				// (The music gone, it's ash falling instead)
				m.y -= ruin.on ? -m.rise * 3 : m.rise
				m.x += Math.sin(t * 0.012 + m.phase) * 0.12
			}
			for (const l of leaves) {
				l.y += l.fall
				l.x += Math.sin(t * 0.035 + l.phase) * 0.45 + l.drift
			}
		},
		draw: ({ ctx }) => {
			const v = world.view()
			ctx.fillStyle = ruin.on ? '#8e8c96' : '#fff4bd'
			for (const m of motes) {
				const bright = 0.5 + 0.5 * Math.sin(t * 0.04 + m.phase * 3)
				if (bright < 0.25) continue
				const x = Math.round(wrap(m.x - v.x, W))
				const y = Math.round(wrap(m.y - v.y, H))
				// A soft round of light, and its bright middle
				ctx.globalAlpha = bright * 0.3
				ctx.fillRect(x - 1, y - 2, 4, 6)
				ctx.fillRect(x - 2, y - 1, 6, 4)
				ctx.globalAlpha = bright * 0.9
				ctx.fillRect(x, y, 2, 2)
			}
			ctx.globalAlpha = 1
			for (const l of leaves) {
				// Fluttering: flat on, turning, edge on
				const turn = Math.sin(t * 0.09 + l.phase)
				const x = Math.round(wrap(l.x - v.x, W))
				const y = Math.round(wrap(l.y - v.y, H))
				const flip = turn > 0 ? 1 : -1
				const colour = ruin.on ? DEAD_LEAF : l.colour
				ctx.fillStyle = colour.light
				if (Math.abs(turn) > 0.75) {
					ctx.fillRect(x - 2, y, 5, 1)
					ctx.fillStyle = colour.dark
					ctx.fillRect(x - 2, y + 1, 5, 1)
				} else if (Math.abs(turn) > 0.35) {
					ctx.fillRect(x - 1, y, 4, 2)
					ctx.fillRect(x, y - 1, 2, 1)
					ctx.fillStyle = colour.dark
					ctx.fillRect(x - 1, y + 2, 4, 1)
				} else {
					ctx.fillRect(x - 1, y - 1, 3, 4)
					ctx.fillRect(x - 2, y, 5, 2)
					ctx.fillStyle = colour.dark
					ctx.fillRect(x, y - 1, 1, 4)
				}
				// Its stalk
				ctx.fillStyle = colour.dark
				ctx.fillRect(x + flip * 3, y + 1, 1, 1)
			}
		},
	})
}

// --- The rope bridges -----------------------------------------------------------------

/** A rope bridge from a deck's end at `a` to another's at `b`, in the level. */
function bridge(world: ForestWorld, id: string, a: Point, b: Point) {
	const n = Math.round((b.x - a.x) / BRIDGE.gap)
	/** How far each plank's down from a straight line end to end, and how fast it's going; the ends tied. */
	const down = new Array<number>(n + 1).fill(0)
	const speed = new Array<number>(n + 1).fill(0)
	const plankX = (i: number) => a.x + ((b.x - a.x) * i) / n
	const lineY = (i: number) => a.y + ((b.y - a.y) * i) / n
	// Each plank's weight: hanging still, it sags BRIDGE.sag in the middle
	const weight = (8 * BRIDGE.taut * BRIDGE.sag) / (n * n)
	// Hanging still to start with
	for (let i = 0; i <= n; i++) down[i] = (4 * BRIDGE.sag * i * (n - i)) / (n * n)

	// Its top as a hilly platform, a little way onto each deck, so he walks straight on and off it
	const onto = 12
	const p: Platform = { id: `forest-${id}`, kind: 'demo', x: X(a.x - onto), y: Y(Math.min(a.y, b.y)), w: b.x - a.x + onto * 2, hit: 99, hills: [], straight: true, clings: true }
	const shape = () => {
		p.hills = [
			{ x: X(a.x - onto), y: Y(a.y) },
			...down.map((d, i) => ({ x: X(plankX(i)), y: Y(lineY(i) + d) })),
			{ x: X(b.x + onto), y: Y(b.y) },
		]
		p.y = Math.min(...p.hills.map((h) => h.y))
	}
	shape()
	world.platforms.push(p)

	const pl = world.player
	let lastVy = 0
	let lastStomping = false
	/** How many of him he weighs: more for a moment, stomping onto it. */
	let heavy = 1
	let wasOn = false
	/** Where he is along it, as how much of him is on which planks; none if he's not on it. */
	const load = () => {
		const at = (pl.x - X(a.x)) / BRIDGE.gap
		const i = Math.floor(at)
		if (pl.platform !== p || at <= 0 || at >= n) return null
		return [
			{ i, share: 1 - (at - i) },
			{ i: i + 1, share: at - i },
		].filter((s) => s.i > 0 && s.i < n)
	}
	const push = (on: { i: number; share: number }[], by: number) => {
		for (const s of on) speed[s.i] += (s.share * by) / (1 + BRIDGE.blip * s.share)
	}

	function onEnterFrame() {
		const on = load()
		// Landed on it: down it goes with him
		const landed = p.hit === 0
		p.hit = 99
		// Stomped on it: as heavy as a few of him, for a moment
		if (landed && on && lastStomping) heavy = STOMP.heavy
		if (landed && on) push(on, BRIDGE.blip * lastVy * BRIDGE.land)
		// Jumped off it: kicked down
		if (wasOn && pl.platform !== p && pl.vy < 0) {
			const at = (pl.x - X(a.x)) / BRIDGE.gap
			const i = Math.round(at)
			if (i > 0 && i < n) push([{ i, share: 1 }], -pl.vy * BRIDGE.blip * BRIDGE.kick)
		}
		// Each plank pulled level with its neighbours, and down, his weight on the ones he's on
		const mass = new Array<number>(n + 1).fill(1)
		const force = new Array<number>(n + 1).fill(weight)
		// (Hanging still, the ropes' pull and the planks' weight even out)
		for (const s of on ?? []) {
			mass[s.i] += BRIDGE.blip * s.share
			force[s.i] += BRIDGE.blip * heavy * s.share * BLIP_G
		}
		const was = topUnder()
		const dt = 1 / BRIDGE.steps
		for (let step = 0; step < BRIDGE.steps; step++) {
			for (let i = 1; i < n; i++) {
				const pull = BRIDGE.taut * (down[i - 1] + down[i + 1] - 2 * down[i])
				speed[i] = (speed[i] + ((force[i] + pull) / mass[i]) * dt) * (1 - BRIDGE.damp * dt)
			}
			for (let i = 1; i < n; i++) down[i] += speed[i] * dt
		}
		shape()
		// Coming up under him faster than he's going, or as he comes down: caught, not let
		// through (and landing on it, carried up with it)
		const top = topUnder()
		const over = pl.x > X(a.x) && pl.x < X(b.x)
		if (!pl.platform && over && pl.y <= was + 1 && pl.y > top) {
			pl.y = top
			pl.vy = Math.max(pl.vy, 0.01)
		}
		// Just landed, or heavy, he's going down with it, not left behind
		if ((landed || heavy > 1) && on) pl.groundVy = topUnder() - pl.y
		heavy = on ? 1 + Math.max(0, (heavy - 1) * (1 - STOMP.ease) - 0.01) : 1
		wasOn = pl.platform === p
		lastVy = pl.vy
		lastStomping = pl.stomping
	}
	/** Where its top is under him. */
	function topUnder() {
		const at = clampN((pl.x - X(a.x)) / BRIDGE.gap)
		const i = Math.floor(at)
		const f = at - i
		const j = Math.min(n, i + 1)
		return Y(lineY(i) + down[i]) * (1 - f) + Y(lineY(j) + down[j]) * f
	}
	const clampN = (k: number) => Math.max(0, Math.min(n, k))

	const box = { x: X(a.x - POST), y: Y(Math.min(a.y, b.y) - POST - 4), w: b.x - a.x + POST * 2, h: Math.abs(a.y - b.y) + POST + 90 }
	const at = (i: number) => ({ x: plankX(i) - (box.x - START), y: lineY(i) + down[i] - (box.y - TOP) })
	// The handrails sag less than the planks; tied to the posts' tops
	const rail = (i: number, lift: number) => {
		const k = at(i)
		const ends = i === 0 || i === n
		return { x: k.x, y: ends ? k.y - POST + 1 : k.y - lift - down[i] * 0.15 }
	}
	/** A rail, and the ropes down from it to every third plank. */
	const handrail = (ctx: CanvasRenderingContext2D, colour: string, lift: number, from: number) => {
		ctx.fillStyle = colour
		for (let i = from; i < n; i += 3) {
			const top = rail(i, lift)
			const k = at(i)
			fill(ctx, colour, Math.round(k.x), Math.round(top.y), 1, Math.max(0, Math.round(k.y - top.y)))
		}
		rope(ctx, colour, n, (i) => rail(i, lift))
	}
	const layer = (lid: string, type: string, draw: (ctx: CanvasRenderingContext2D) => void, onEnterFrame?: () => void) =>
		createController({
			init: () => ({ id: lid, type, x: () => box.x, y: () => box.y, width: () => box.w, height: () => box.h }),
			onEnterFrame,
			draw: ({ ctx }) => draw(ctx),
		})
	return [
		// Behind Blip: the far rail, the rope under the planks, and the planks
		layer(
			`forest-${id}`,
			'platform',
			(ctx) => {
				handrail(ctx, COLOUR.woodDark, POST - 3, 2)
				rope(ctx, COLOUR.woodDark, n, (i) => ({ x: at(i).x, y: at(i).y + 2 }))
				for (let i = 1; i < n; i++) {
					const k = at(i)
					const x = Math.round(k.x - 4)
					const y = Math.round(k.y)
					fill(ctx, art.INK, x, y, 9, 4)
					fill(ctx, COLOUR.wood, x + 1, y + 1, 7, 2)
					fill(ctx, COLOUR.woodDark, x + 1, y + 2, 7, 1)
				}
			},
			onEnterFrame,
		),
		// In front of him: the near rail
		layer(`forest-${id}-front`, 'front', (ctx) => handrail(ctx, COLOUR.rope, POST - 1, 3)),
	]
}

/** A one-pixel rope through points 0 to n, each pixel across joined to the next. */
function rope(ctx: CanvasRenderingContext2D, colour: string, n: number, point: (i: number) => { x: number; y: number }) {
	ctx.fillStyle = colour
	for (let i = 0; i < n; i++) {
		const p = point(i)
		const q = point(i + 1)
		const x0 = Math.round(p.x)
		const x1 = Math.round(q.x)
		let last = Math.round(p.y)
		for (let x = x0; x <= x1; x++) {
			const y = Math.round(p.y + ((q.y - p.y) * (x - p.x)) / (q.x - p.x || 1))
			const from = Math.min(y, last)
			ctx.fillRect(x, from, 1, Math.abs(y - last) + 1)
			last = y
		}
	}
}
