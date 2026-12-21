/**
 * FOREST: the forest's story, the day the music went.
 *
 * Blip's mum and dad ask him to fetch some pinecones from the shop, right
 * up at the top of the forest at its far end; an arrow points the way. The
 * shopkeeper gives him one, to carry home on his head, and the arrow turns
 * round to point home.
 *
 * On his way back the ground rumbles, everything shakes, the music shaking
 * with it, and a few notes fall off the music bar. A great shadow goes over,
 * right in front of the view, and as it goes the music's torn off the bar a
 * part at a time, winding down as it goes, slower and lower. Another shake,
 * and the last of it falls. Everything goes dark and silent.
 *
 * Then, close in on Blip, lying where he fell, his heart beats: once, again,
 * stronger; and as the view pulls back, a beat of it goes up to the bar, the
 * one thing left playing. The forest's ruined, grey, its folk fading (see
 * `ruin` in `residents.ts`). He comes round, picks up the pinecone he
 * dropped, and takes it home to his mum and dad.
 *
 * `forest.ts` sets it up; `game.tsx` asks it whether he's to be let move,
 * how close in the view is, and draws the dark over everything.
 */
import { createController } from 'scoopjs'
import * as art from './art'
import type { Line } from './conversation'
import { HERO_PORTRAIT, type Leg, type heroSquirrel } from './critters'
import * as music from './music/music'
import type { RiffPart } from './music/song'
import { type FolkVoice, PORTRAIT, ruin } from './residents'

type Point = { x: number; y: number }

export interface StoryWorld {
	player: { x: number; y: number; facing: number; vx: number; platform: { id: string; x: number; w: number } | null; ladder?: unknown; zip?: unknown }
	view: () => { x: number; y: number; w: number; h: number }
	addController: (...c: ReturnType<typeof createController>[]) => void
	shake: (n: number) => void
	/** Everyone who talks: the story finds Blip's mum and dad, and the shopkeeper, by their names. */
	voices: FolkVoice[]
	/** Notes off the music bar, falling: these parts, and this many drum hits. */
	dropNotes: (parts: RiffPart[], drums: number) => void
	/** A beat of his heart, up from (x, y) in the world to the music bar. */
	restoreBeat: (x: number, y: number) => void
	/** He comes round. */
	wake: () => void
	/** The forest, ruined: painted again, grey and bare. */
	wither: () => void
	/** Whether he's on his way home far enough for it to happen here: in the level, how far across. */
	homeward: (x: number) => boolean
	/** A conversation that stops the game, in a box along the bottom of the screen; `done` once it's over. */
	converse: (lines: Line[], done?: () => void) => void
	/** Whether he's up and about: woken, and come round. */
	awake: () => boolean
	/** The squirrel with the cape; the way it comes to find them, from where; the way it leads them, to the gap; and past the gap, the way on. */
	squirrel: ReturnType<typeof heroSquirrel>
	squirrelComes: { from: Point; legs: Leg[] }
	squirrelLeads: Leg[]
	beyondGap: Point
	/** The cape's theirs: they can jump again in the air. */
	giveCape: () => void
}

/**
 * What `game.tsx` asks: whether Blip's held still, knocked out, how close
 * in the view is (and on where on the screen, and how far it's come back to
 * the middle), and drawing the dark over it all.
 */
export const STORY = {
	locked: false,
	out: false,
	zoom: { k: 1, fx: 0, fy: 0, u: 0 },
	drawOver: (_ctx: CanvasRenderingContext2D) => {},
}

/** Ticks after they're up and about before their mum and dad ask them. */
const ASK_AFTER = 45
/** How near someone he has to come to give them something, or be given it, across and up or down. */
const REACH = { x: 44, y: 14 }
/** When it all happens, in ticks from the first rumble. */
const WHEN = {
	firstDrop: 60,
	shadow: [170, 400],
	/** As the shadow goes over, the parts torn off the bar, a part at a time; and some of the drums. */
	torn: [
		{ at: 210, parts: ['lead'] as RiffPart[], drums: 0 },
		{ at: 260, parts: ['strings'] as RiffPart[], drums: 0 },
		{ at: 310, parts: ['bass'] as RiffPart[], drums: 0 },
		{ at: 350, parts: [] as RiffPart[], drums: 2 },
	],
	secondQuake: 410,
	lastDrop: 450,
	dark: 520,
	black: 590,
	light: 740,
	beats: [770, 840, 905, 960, 1015],
	pullBack: [920, 1030],
	restore: 1060,
	wake: 1170,
}
/** Ticks the last of the music takes to die away, round its last drop. */
const FADE = 60
/** How close in the view starts, when it comes back. */
const CLOSE = 4
/** If he's not got far enough home by now, ticks after the pinecone, it happens anyway. */
const FALLBACK = 75 * 60
/** A tick, in seconds. */
const TICK_S = 1 / 60

type Stage = 'ask' | 'fetch' | 'home' | 'fall' | 'return' | 'thanks' | 'squirrel' | 'follow' | 'cape' | 'onwards' | 'done'
/** How near Blip has to be for the squirrel to go on, leading them; and to the squirrel at the gap, for it to talk. */
const LEAD = 150
const AT_GAP = { x: 30, y: 30 }
/** Ticks the cape takes to fly from the squirrel to Blip; and the double jump's news shows this long. */
const CAPE_FLIES = 40
const NEWS_FOR = 420

export function story(world: StoryWorld) {
	const pl = world.player
	let stage: Stage = 'ask'
	let t = 0
	let stageAt = 0
	const go = (s: Stage) => {
		stage = s
		stageAt = t
	}
	const since = () => t - stageAt
	const voice = (name: string) => world.voices.find((v) => v.name === name)
	/** Someone's picture, for a conversation. */
	const faceOf = (v: FolkVoice | undefined) => (v?.portrait ? { image: v.portrait, box: PORTRAIT.box } : undefined)
	const near = (p: Point | undefined) => !!p && Math.abs(pl.x - p.x) < REACH.x && Math.abs(pl.y - p.y) < REACH.y

	/** Their mum and dad have asked; how long they've been up and about, before they do. */
	let asked = false
	let awakeFor = 0
	/** The shopkeeper's handing them the pinecone. */
	let handing = false

	// --- The arrow ------------------------------------------------------------
	let arrowTo: (() => Point) | null = null
	/** How big it's drawn: 1 over where it points, `ARROW_OFF` at the view's edge. */
	let grow = 1
	/** Ticks since it turned round, for its flip. */
	let turned = 99
	const point = (to: (() => Point) | null) => {
		if (to === arrowTo) return
		arrowTo = to
		turned = 0
	}

	// --- The pinecone -----------------------------------------------------------
	/**
	 * Where it is: flying (from `from` to `to`, or to his head), on his head,
	 * tumbled off onto the ground, or given, set down at his mum's feet. Its
	 * x and y are the middle of its foot.
	 */
	const cone = {
		state: 'none' as 'none' | 'flying' | 'held' | 'fallen' | 'given',
		x: 0,
		y: 0,
		vx: 0,
		vy: 0,
		age: 0,
		from: { x: 0, y: 0 },
		to: null as Point | null,
		spin: 0,
		ground: 0,
		left: -Infinity,
		right: Infinity,
	}
	/** On top of his head, forward of his stem. */
	const head = () => ({ x: pl.x + pl.facing * 3, y: pl.y - 28 })
	const fly = (from: Point, to: Point | null) => Object.assign(cone, { state: 'flying', age: 0, from: { ...from }, to })
	const lying = () => cone.state === 'fallen' && cone.y >= cone.ground

	// --- What happens ---------------------------------------------------------------
	/** The rumbling: how hard the view's shaking, now. */
	let quake = 0
	/** The shadow going over, 0 to 1 across, or null. */
	let shadow: number | null = null
	/** How dark it's gone, 0 to 1. */
	let dark = 0
	/** His heart: ticks since it last beat, and how hard. */
	let beat = { since: 99, power: 0 }

	const nearestSays = (text: string) => {
		let best: FolkVoice | null = null
		let bestD = 260
		for (const v of world.voices) {
			const p = v.at()
			const d = Math.hypot(p.x - pl.x, (p.y - pl.y) * 1.5)
			if (d < bestD) {
				best = v
				bestD = d
			}
		}
		best?.speaker.say(text)
	}

	function update() {
		t++
		turned++
		const mum = voice('mum')
		if (stage === 'ask') {
			// Up and about a moment, and their mum and dad ask; the arrow's up once they have
			awakeFor = world.awake() ? awakeFor + 1 : 0
			if (!asked && awakeFor > ASK_AFTER) {
				asked = true
				const dad = voice('dad')
				const m = (text: string): Line => ({ who: 'Mum', text, at: mum?.at, face: faceOf(mum) })
				const d = (text: string): Line => ({ who: 'Dad', text, at: dad?.at, face: faceOf(dad) })
				world.converse(
					[
						m('Morning, Blip, love! Could you do something for us?'),
						d("We're all out of pinecones, and there's a fire to keep going."),
						m("Could you fetch us some from Stuart's shop? It's right up at the top of the forest, at the far end."),
						d('Just follow the arrow. And mind the bridges, kiddo!'),
					],
					() => {
						mum?.speaker.setLines(['Just follow the arrow, love!', "The shop's right up at the top of the forest."])
						dad?.speaker.setLines(['Mind the bridges!', 'Pinecones for the fire. Lovely.', "That's my Blip."])
						point(voice('keeper')?.at ?? null)
						go('fetch')
					},
				)
			}
		} else if (stage === 'fetch') {
			const keeper = voice('keeper')
			const k = keeper?.at()
			if (keeper && k && near(k) && !handing) {
				// A pinecone, handed over, and the way home
				handing = true
				const s = (text: string): Line => ({ who: 'Shopkeeper Stuart', text, at: keeper.at, face: faceOf(keeper) })
				world.converse(
					[
						s('Morning, Blip! Come all this way up on your own, have you?'),
						s("Pinecones for your mum and dad, is it? Here's the best one I've got: fresh today."),
						s('Say hi to them for me! Mind how you go.'),
					],
					() => {
						keeper.speaker.setLines(['Say hi to your mum and dad for me!', 'Mind how you go, Blip!'])
						fly({ x: k.x - 6, y: k.y - 22 }, null)
						music.playNote('bell', 'C6', 0.05, 0.25)
						music.playNote('bell', 'G5', 0.05, 0.3, 0.12)
						point(mum?.at ?? null)
						go('home')
					},
				)
			}
		} else if (stage === 'home') {
			const onSolid = !!pl.platform && (pl.platform.id.startsWith('forest-deck') || pl.platform.id === 'forest-ground') && !pl.ladder && !pl.zip
			if (onSolid && (world.homeward(pl.x) || since() > FALLBACK)) {
				point(null)
				go('fall')
			}
		} else if (stage === 'fall') fall(since())
		else if (stage === 'return') bringHome()
		else if (stage === 'thanks' && since() === 40) thanks()
		else if (stage === 'squirrel') squirrelCame()
		else if (stage === 'follow') following()
		else if (stage === 'cape') capeFlies()
		else if (stage === 'onwards') onwards()
		moveCone()
	}

	/** The music taken, tick by tick from the first rumble. */
	function fall(s: number) {
		// The ground rumbling, and a few notes shaken off
		if (s === 0) music.playEffect('rumble', 'C2', 0.6, 2.4)
		if (s === 40) nearestSays('Wh-what was that?!')
		if (s === WHEN.firstDrop) world.dropNotes([], 4)
		// Something huge going over, right in front of the view; the music torn off the bar as it goes, winding down
		const [over, gone] = WHEN.shadow
		if (s === over) {
			music.playEffect('whoosh', 'C3', 0.5, (gone - over) * TICK_S)
			// Slower and lower right up to when the last of it goes, and on, so it never comes back up to speed
			music.windDown((WHEN.lastDrop + FADE - over) * TICK_S, 0.25)
		}
		shadow = s >= over && s < gone ? (s - over) / (gone - over) : null
		for (const torn of WHEN.torn) if (s === torn.at) world.dropNotes(torn.parts, torn.drums)
		if (s === 300) nearestSays('The music...! Where is it going?!')
		// Shaken again, harder, and the last of it falls
		if (s === WHEN.secondQuake) {
			music.playEffect('rumble', 'C2', 0.9, 3)
			STORY.locked = true
			// The pinecone knocked off his head, onto what he's on
			if (cone.state === 'held') {
				const p = pl.platform
				Object.assign(cone, { state: 'fallen', vx: -pl.facing * 1.1, vy: -3.5, spin: 0, ground: pl.y, left: p ? p.x + 6 : -Infinity, right: p ? p.x + p.w - 6 : Infinity })
			}
		}
		if (s === WHEN.lastDrop) world.dropNotes(['lead', 'strings', 'bass'], 99)
		// What's still sounding of it dies away to nothing
		// (Silent before the winding down ends, so it never comes back up to speed)
		if (s >= WHEN.lastDrop - FADE / 2 && s <= WHEN.lastDrop + FADE / 2) music.hush((s - (WHEN.lastDrop - FADE / 2)) / FADE)
		const wave = (from: number, len: number, most: number) => (s >= from && s < from + len ? most * Math.sin((Math.PI * (s - from)) / len) : 0)
		quake = Math.max(wave(0, 150, 16), wave(WHEN.secondQuake, 190, 26), wave(over + 40, 120, 5))
		if (quake > 1) world.shake(Math.round(quake))
		// The music shaken with it, and muffled more and more as the shadow takes it
		if (s < WHEN.black) music.shaken(Math.max(quake / 22, shadow !== null ? shadow * 0.75 : s >= gone ? 0.75 : 0))
		// Dark, and silent; down he goes
		if (s >= WHEN.dark && s < WHEN.black) dark = (s - WHEN.dark) / (WHEN.black - WHEN.dark)
		if (s === WHEN.dark + 30) STORY.out = true
		if (s === WHEN.black) {
			dark = 1
			music.hush(1)
			music.unwind()
			ruin.on = true
			world.wither()
		}
		// Back, close in on him, lying there; his heart beating, alone
		if (s === WHEN.light) {
			music.hush(0)
			STORY.zoom = { ...STORY.zoom, k: CLOSE, u: 1 }
		}
		if (s >= WHEN.light && s < WHEN.light + 90) dark = 1 - (s - WHEN.light) / 90
		else if (s >= WHEN.light + 90) dark = 0
		const k = WHEN.beats.indexOf(s)
		if (k >= 0) {
			beat = { since: 0, power: 0.55 + k * 0.12 }
			music.playEffect('heart', 'C2', 0.3 + k * 0.07, 0.4)
		}
		beat.since++
		// Pulling back, to see the music bar: and a beat of his heart goes up to it
		if (s >= WHEN.pullBack[0]) {
			const p = Math.min(1, (s - WHEN.pullBack[0]) / (WHEN.pullBack[1] - WHEN.pullBack[0]))
			const e = p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) ** 2
			STORY.zoom = { ...STORY.zoom, k: CLOSE + (1 - CLOSE) * e, u: 1 - e }
		}
		if (s === WHEN.restore) {
			world.restoreBeat(pl.x, pl.y - 8)
			beat = { since: 0, power: 1 }
		}
		if (s === WHEN.wake) {
			STORY.out = false
			STORY.locked = false
			STORY.zoom = { k: 1, fx: 0, fy: 0, u: 0 }
			world.wake()
			go('return')
		}
		if (STORY.zoom.k !== 1) {
			const v = world.view()
			STORY.zoom = { ...STORY.zoom, fx: pl.x - v.x, fy: pl.y - 16 - v.y }
		}
	}

	/** After: the pinecone picked up again, and taken home to his mum and dad. */
	function bringHome() {
		const mum = voice('mum')
		if (cone.state === 'fallen') {
			point(() => ({ x: cone.x, y: cone.ground }))
			if (lying() && Math.abs(pl.x - cone.x) < 14 && Math.abs(pl.y - cone.ground) < 18) {
				fly({ x: cone.x, y: cone.y }, null)
				music.playNote('pluck', 'C5', 0.05, 0.2)
			}
		} else if (cone.state === 'held') {
			point(mum?.at ?? null)
			const m = mum?.at()
			if (mum && m && near(m)) {
				// Set down at her feet
				fly(head(), { x: m.x + 14, y: m.y })
				mum.speaker.setLines(['...thank you... love...', '...the music... something took it...', "...you can still hear it... can't you...? Your heart..."])
				voice('dad')?.speaker.setLines(['...good job, kiddo...', '...keep that heart... beating...'])
				point(null)
				go('thanks')
			}
		}
	}

	// --- After: the squirrel with the cape --------------------------------------
	const sq = world.squirrel
	const squirrelLine = (text: string, more: Partial<Line> = {}): Line => ({
		who: 'Pippin',
		text,
		at: sq.at,
		over: 40,
		face: { image: sq.portrait, box: HERO_PORTRAIT.box },
		...more,
	})
	/** The cape, flying from the squirrel to Blip: from where, how long it's been going. */
	let capeFlight: { from: Point; age: number } | null = null
	/** When the news of the double jump came, if it has. */
	let news: number | null = null

	/** Their mum and dad thank them, and the squirrel comes. */
	function thanks() {
		const mum = voice('mum')
		const dad = voice('dad')
		const m = (text: string): Line => ({ who: 'Mum', text, at: mum?.at, face: faceOf(mum) })
		const d = (text: string): Line => ({ who: 'Dad', text, at: dad?.at, face: faceOf(dad) })
		world.converse(
			[
				m('...Blip...? Oh... the pinecones... you brought them home...'),
				m('...thank you, love...'),
				d("...good job, kiddo... that's... my Blip..."),
				m("...something took the music... everyone's so... tired..."),
				d("...but you're still here... we can hear it... your heart... still beating..."),
				m("...we're so proud of you, love..."),
			],
			() => {
				const c = world.squirrelComes
				sq.appear(c.from.x, c.from.y, -1)
				sq.go(c.legs)
				go('squirrel')
			},
		)
	}

	/** The squirrel, come running, and to talk to Blip once it's there. */
	function squirrelCame() {
		if (!sq.there()) return
		sq.face(pl.x < sq.at().x ? -1 : 1)
		world.converse([squirrelLine("Blip, you're okay?!"), squirrelLine('Follow me, you might be able to help!')], () => {
			sq.go(world.squirrelLeads, () => Math.hypot(pl.x - sq.at().x, pl.y - sq.at().y) < LEAD)
			point(() => ({ x: sq.at().x, y: sq.at().y + 26 }))
			go('follow')
		})
		go('done')
	}

	/** After the squirrel, the way it goes; at the gap, it gives Blip its cape. */
	function following() {
		const s = sq.at()
		if (!sq.there() || !pl.platform || Math.abs(pl.x - s.x) > AT_GAP.x || Math.abs(pl.y - s.y) > AT_GAP.y) return
		sq.face(pl.x < s.x ? -1 : 1)
		point(null)
		world.converse(
			[
				squirrelLine('Oh... the jump is too big for you.'),
				squirrelLine('Hmmmm... I know!', { bulb: true, onShow: () => music.playNote('bell', 'E6', 0.06, 0.4) }),
				squirrelLine('Take my cape!'),
			],
			() => {
				sq.caped = false
				capeFlight = { from: sq.neck(), age: 0 }
				music.playNote('pluck', 'G5', 0.05, 0.2)
				go('cape')
			},
		)
		go('done')
	}

	/** Its cape, flying over onto Blip; and the double jump theirs. */
	function capeFlies() {
		if (!capeFlight) return
		if (++capeFlight.age < CAPE_FLIES) return
		capeFlight = null
		world.giveCape()
		news = t
		music.playNote('bell', 'C6', 0.06, 0.3)
		music.playNote('bell', 'E6', 0.06, 0.3, 0.1)
		music.playNote('bell', 'G6', 0.06, 0.4, 0.2)
		world.converse(
			[
				squirrelLine('With a cape, you can jump again, right in the middle of the air!'),
				squirrelLine("You must leave the forest, and find out what's going on."),
				squirrelLine("Don't worry, I'll look after your mum and dad. Good luck, Blip!"),
			],
			() => {
				point(() => world.beyondGap)
				go('onwards')
			},
		)
		go('done')
	}

	/** Over the gap, and on: the arrow gone once they're there. */
	function onwards() {
		const b = world.beyondGap
		if (Math.abs(pl.x - b.x) < 40 && Math.abs(pl.y - b.y) < 30) {
			point(null)
			go('done')
		}
	}

	function moveCone() {
		cone.age++
		if (cone.state === 'flying') {
			// An arc up and over, and down where it's going
			const to = cone.to ?? head()
			const p = Math.min(1, cone.age / 30)
			cone.x = cone.from.x + (to.x - cone.from.x) * p
			cone.y = cone.from.y + (to.y - cone.from.y) * p - Math.sin(Math.PI * p) * 30
			cone.spin = 0
			if (p >= 1) {
				cone.state = cone.to ? 'given' : 'held'
				music.playNote('pluck', 'E5', 0.06, 0.2)
			}
		} else if (cone.state === 'held') {
			const h = head()
			cone.x = h.x
			cone.y = h.y
		} else if (cone.state === 'fallen' && cone.y < cone.ground) {
			cone.vy += 0.3
			cone.x = Math.max(cone.left, Math.min(cone.right, cone.x + cone.vx))
			cone.y = Math.min(cone.ground, cone.y + cone.vy)
			cone.spin += 0.3 * Math.sign(cone.vx || 1)
			if (cone.y >= cone.ground) cone.spin = Math.PI / 2
		}
	}

	// --- Drawing ---------------------------------------------------------------

	/** The arrow, over the world: over where it points, if that's in view; else at the edge of the view, pointing there. */
	const arrow = createController({
		init: () => ({ id: 'story-arrow', type: 'popup', x: () => world.view().x, y: () => world.view().y, width: () => world.view().w, height: () => world.view().h }),
		onEnterFrame: update,
		draw: ({ ctx }) => {
			if (!arrowTo) return
			const v = world.view()
			const to = arrowTo()
			const tx = to.x - v.x
			const ty = to.y - 62 - v.y
			const inView = tx > 20 && tx < v.w - 20 && ty > 20 && ty < v.h - 70
			// Bigger at the view's edge, pointing at somewhere off it; easing between
			grow += ((inView ? 1 : ARROW_OFF) - grow) * 0.2
			const size = Math.round(grow * 10) / 10
			let x: number
			let y: number
			let angle: number
			if (inView) {
				x = tx
				y = ty + Math.round(Math.sin(t * 0.12) * 3)
				angle = Math.PI / 2
			} else {
				// From the middle of the view towards it, to the view's edge
				const cx = v.w / 2
				const cy = (v.h - 40) / 2
				angle = Math.atan2(ty - cy, tx - cx)
				const edge = 10 + 12 * size
				const reach = Math.min(Math.abs((cx - edge) / (Math.cos(angle) || 1e-6)), Math.abs((cy - edge) / (Math.sin(angle) || 1e-6)))
				const bob = Math.sin(t * 0.12) * 3
				x = cx + Math.cos(angle) * (reach - bob)
				y = cy + Math.sin(angle) * (reach - bob)
			}
			// Turning round: a flip, and a flash
			const flip = turned < 16 ? Math.abs(Math.cos((Math.PI * turned) / 16)) : 1
			const img = arrowImage(angle, size)
			const w = Math.max(1, Math.round(img.width * flip))
			ctx.drawImage(img, Math.round(x - w / 2), Math.round(y - img.height / 2), w, img.height)
			if (turned < 10) {
				ctx.fillStyle = art.PAPER
				ctx.globalAlpha = 1 - turned / 10
				art.drawRing(ctx, Math.round(x) + 0.5, Math.round(y) + 0.5, 8 * size + turned)
				ctx.globalAlpha = 1
			}
		},
	})

	/** The pinecone, and his heart beating, over him. */
	const overBlip = createController({
		init: () => ({ id: 'story-blip', type: 'popup', x: () => world.view().x, y: () => world.view().y, width: () => world.view().w, height: () => world.view().h }),
		draw: ({ ctx }) => {
			const v = world.view()
			if (cone.state !== 'none') {
				// Turned about its middle: stood up, or lying on its side
				const img = PINECONE
				const flat = lying()
				const half = (flat ? img.width : img.height) / 2
				ctx.save()
				ctx.translate(Math.round(cone.x - v.x), Math.round(cone.y - v.y - half))
				const turn = flat ? Math.PI / 2 : Math.round(cone.spin / (Math.PI / 2)) * (Math.PI / 2)
				if (turn) ctx.rotate(turn)
				ctx.drawImage(img, -Math.floor(img.width / 2), -Math.floor(img.height / 2))
				ctx.restore()
			}
			const x = Math.round(pl.x - v.x + (pl.facing < 0 ? 1 : -1))
			const y = Math.round(pl.y - v.y - 9)
			// Their heart, beating, only while the view's in close on them
			if (stage === 'fall' && since() >= WHEN.light - 10) drawBeat(ctx, x, y, beat.since, beat.power, 1)
			// The squirrel's cape, flying over to them, flapping, onto their back
			if (capeFlight) {
				const p = Math.min(1, capeFlight.age / CAPE_FLIES)
				const e = p * p * (3 - 2 * p)
				const to = { x: pl.x - pl.facing * 8, y: pl.y - 26 }
				const cx = Math.round(capeFlight.from.x + (to.x - capeFlight.from.x) * e - v.x)
				const cy = Math.round(capeFlight.from.y + (to.y - capeFlight.from.y) * e - Math.sin(Math.PI * p) * 46 - v.y)
				const size = 5 + p * 7
				const flap = Math.sin(capeFlight.age * 0.7) * size * 0.4
				const cloth = [
					{ x: cx - size * 0.4, y: cy - size * 0.5 },
					{ x: cx + size * 0.4, y: cy - size * 0.5 },
					{ x: cx + size * 0.7 + flap, y: cy + size * 0.6 },
					{ x: cx - size * 0.6 + flap * 0.5, y: cy + size * 0.6 },
				]
				ctx.fillStyle = art.INK
				for (const [dx, dy] of [
					[-1, 0],
					[1, 0],
					[0, -1],
					[0, 1],
				])
					art.fillPolygon(
						ctx,
						cloth.map((q) => ({ x: q.x + dx, y: q.y + dy })),
					)
				ctx.fillStyle = art.RED
				art.fillPolygon(ctx, cloth)
				// A sparkle trailing it
				ctx.fillStyle = art.GOLD_LIGHT
				if (capeFlight.age % 4 < 2) ctx.fillRect(cx - Math.round(size), cy + 2, 2, 2)
			}
		},
	})

	/** The shadow going over, and the dark: over everything, the music bar too. */
	STORY.drawOver = (ctx) => {
		const v = world.view()
		if (shadow !== null) drawShadow(ctx, shadow, v.w, v.h)
		// The news: the double jump theirs, and how
		if (news !== null && t - news < NEWS_FOR) {
			const age = t - news
			const alpha = Math.min(1, age / 10, (NEWS_FOR - age) / 30)
			const head = 'DOUBLE JUMP UNLOCKED!'
			const how = 'PRESS JUMP AGAIN IN THE AIR'
			const w = Math.max(art.textWidth(head, 2), art.textWidth(how)) + 28
			const bx = Math.round((v.w - w) / 2)
			const by = 44 - (age < 10 ? 10 - age : 0)
			ctx.globalAlpha = alpha
			ctx.fillStyle = art.INK
			ctx.fillRect(bx, by, w, 34)
			ctx.fillStyle = art.RED
			ctx.fillRect(bx + 2, by + 2, w - 4, 30)
			art.drawText(ctx, head, Math.round((v.w - art.textWidth(head, 2)) / 2), by + 6, age % 20 < 10 ? art.GOLD_LIGHT : '#ffe9a8', 2)
			art.drawText(ctx, how, Math.round((v.w - art.textWidth(how)) / 2), by + 22, art.PAPER)
			ctx.globalAlpha = 1
		}
		if (dark > 0) {
			ctx.globalAlpha = Math.min(1, dark)
			ctx.fillStyle = '#000'
			ctx.fillRect(0, 0, v.w, v.h)
			ctx.globalAlpha = 1
		}
	}

	world.addController(arrow, overBlip)
	// For poking at it from the console while developing
	if (import.meta.env.DEV) Object.assign(window, { silentIslandStory: { stage: () => stage, squirrel: sq } })
}

/**
 * His heart, at (x, y) on the screen, `since` ticks after it beat: a lub,
 * swelling, then a dub, smaller; glowing warm through him as it does, a
 * ring going out from each. `power`, how strong it beat; `alpha`, how much
 * it shows at all.
 */
function drawBeat(ctx: CanvasRenderingContext2D, x: number, y: number, since: number, power: number, alpha: number) {
	const DUB = 12
	const env = (from: number, len: number) => (since >= from && since < from + len ? Math.exp(-(since - from) / (len / 3)) : 0)
	const pulse = Math.max(env(0, 18), env(DUB, 16) * 0.65) * power
	// The glow, soft, warm
	const r = 9 + pulse * 22
	const glow = ctx.createRadialGradient(x, y, 0, x, y, r)
	glow.addColorStop(0, `rgba(255, 110, 80, ${(0.35 + pulse * 0.45) * alpha})`)
	glow.addColorStop(0.5, `rgba(255, 70, 60, ${(0.15 + pulse * 0.25) * alpha})`)
	glow.addColorStop(1, 'rgba(255, 60, 50, 0)')
	ctx.fillStyle = glow
	ctx.fillRect(x - r, y - r, r * 2, r * 2)
	// A ring going out from each beat
	ctx.fillStyle = '#ffb09a'
	for (const [from, strength] of [
		[0, 1],
		[DUB, 0.6],
	]) {
		const age = since - from
		if (age < 0 || age >= 28) continue
		ctx.globalAlpha = (1 - age / 28) * strength * power * alpha
		art.drawRing(ctx, x + 0.5, y + 0.5, 7 + age * 0.9)
	}
	// The heart: big on the lub, a bit big on the dub, small between
	const size = since < 6 ? 2 : since >= DUB && since < DUB + 5 ? 1 : 0
	ctx.globalAlpha = alpha
	ctx.drawImage(HEARTS[size], x - Math.floor(HEARTS[size].width / 2), y - Math.floor(HEARTS[size].height / 2))
	ctx.globalAlpha = 1
}

// --- Pictures ------------------------------------------------------------------

const canvas = (w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) => {
	const c = document.createElement('canvas')
	c.width = w
	c.height = h
	paint(c.getContext('2d')!)
	return c
}

/** A pinecone, standing up: rows of scales, lit down one side, and a bit of stalk. */
const PINECONE_ROWS = [
	'....KsK....',
	'....KsK....',
	'...KdmdK...',
	'..KmdldmK..',
	'.KdmdmdmdK.',
	'.KmlmdmdmK.',
	'KdmdmdldmdK',
	'KmlmdmdmdmK',
	'KdmdmdmdmdK',
	'.KlmdmdmdK.',
	'.KdmdmdmdK.',
	'..KmdmdmK..',
	'...KdmdK...',
	'....KKK....',
]
const PINECONE_COLOURS: Record<string, string> = { K: art.INK, s: '#5a3a1a', d: '#6b4220', m: '#9a6430', l: '#d09a58' }
const PINECONE = canvas(PINECONE_ROWS[0].length, PINECONE_ROWS.length, (g) => {
	PINECONE_ROWS.forEach((row, y) => {
		for (let x = 0; x < row.length; x++) {
			const c = PINECONE_COLOURS[row[x]]
			if (!c) continue
			g.fillStyle = c
			g.fillRect(x, y, 1, 1)
		}
	})
})

/** His heart, small, middling and big: inked round, red, darker down one side, a shine on its top. */
const HEART_SHAPES = [
	['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'],
	['.XXX.XXX.', 'XXXXXXXXX', 'XXXXXXXXX', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '...XXX...', '....X....'],
	['.XXX...XXX.', 'XXXXX.XXXXX', 'XXXXXXXXXXX', 'XXXXXXXXXXX', 'XXXXXXXXXXX', '.XXXXXXXXX.', '..XXXXXXX..', '...XXXXX...', '....XXX....', '.....X.....'],
]
const HEARTS = HEART_SHAPES.map((rows) => {
	const w = rows[0].length
	const h = rows.length
	const at = (x: number, y: number) => rows[y]?.[x] === 'X'
	return canvas(w + 2, h + 2, (g) => {
		for (let y = -1; y <= h; y++) {
			for (let x = -1; x <= w; x++) {
				if (at(x, y)) {
					// Darker towards its lower right; a shine up on its left lobe
					const shade = x / w + y / h
					g.fillStyle = shade > 1.15 ? '#a81f2c' : '#e8322e'
					if (y >= 1 && y <= Math.max(1, h / 4) && x >= 1 && x <= Math.max(1, w / 5)) g.fillStyle = '#ff9a86'
					if (x === 1 && y === 1) g.fillStyle = '#ffe4da'
				} else if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) g.fillStyle = art.INK
				else continue
				g.fillRect(x + 1, y + 1, 1, 1)
			}
		}
	})
})

/** How much bigger the arrow is at the view's edge, pointing at somewhere off it. */
const ARROW_OFF = 1.8
/**
 * The arrow, pointing `angle` from rightwards, `scale` times its size, drawn
 * crisp at that angle: gold, inked round (the ink a pixel or so whatever its
 * size). Made once for each of 32 ways round, at each size.
 */
const arrows = new Map<string, HTMLCanvasElement>()
function arrowImage(angle: number, scale = 1) {
	const k = ((Math.round((angle / (Math.PI * 2)) * 32) % 32) + 32) % 32
	const key = `${k}:${scale}`
	let img = arrows.get(key)
	if (img) return img
	const a = (k / 32) * Math.PI * 2
	const size = Math.round(25 * scale) | 1
	/** Whether (u, v), along it and across, is in it, grown by `g` (in its own size). */
	const shape = (u: number, v: number, g: number) => {
		if (u >= -9 - g && u <= 1 && Math.abs(v) <= 2.2 + g) return true
		return u >= 0 - g && u <= 9 + g && Math.abs(v) <= (9 + g - u) * 0.85 + g * 0.5
	}
	/** The same, grown by `g` of its pixels, so its ink's as thick whatever its size. */
	const inside = (u: number, v: number, g: number) => shape(u, v, g / scale)
	img = canvas(size, size, (g) => {
		for (let y = 0; y < size; y++) {
			for (let x = 0; x < size; x++) {
				const dx = x + 0.5 - size / 2
				const dy = y + 0.5 - size / 2
				const u = (dx * Math.cos(a) + dy * Math.sin(a)) / scale
				const v = (-dx * Math.sin(a) + dy * Math.cos(a)) / scale
				if (inside(u, v, 0)) {
					g.fillStyle = v < -0.5 / scale ? art.GOLD_LIGHT : art.GOLD
					g.fillRect(x, y, 1, 1)
				} else if (inside(u, v, 1.2)) {
					g.fillStyle = art.INK
					g.fillRect(x, y, 1, 1)
				}
			}
		}
	})
	arrows.set(key, img)
	return img
}

/** The shadow's shape, drawn small and blown up, so it's soft: out of focus, so near the view. */
const SHADOW_SCALE = 16
const shadowCanvas = canvas(Math.ceil(640 / SHADOW_SCALE) + 2, Math.ceil(360 / SHADOW_SCALE) + 2, () => {})

/**
 * A great shadow going over, `p` of the way across: something huge going by
 * right in front of the view, so close it's out of focus, a head and
 * shoulders blotting out nearly everything; and the light dimming round it.
 */
function drawShadow(ctx: CanvasRenderingContext2D, p: number, w: number, h: number) {
	const dim = Math.sin(Math.PI * p)
	ctx.fillStyle = '#05040a'
	ctx.globalAlpha = dim * 0.5
	ctx.fillRect(0, 0, w, h)
	ctx.globalAlpha = 1
	// Its shape, small: a head, and shoulders under it, left to right fast, dipping as it goes
	const g = shadowCanvas.getContext('2d')!
	const k = SHADOW_SCALE
	g.clearRect(0, 0, shadowCanvas.width, shadowCanvas.height)
	g.fillStyle = '#05040a'
	const cx = -420 + p * (w + 840)
	const cy = 40 + Math.sin(Math.PI * p) * 40
	const blob = (x: number, y: number, rx: number, ry: number) => {
		g.beginPath()
		g.ellipse(x / k + 1, y / k + 1, rx / k, ry / k, 0, 0, Math.PI * 2)
		g.fill()
	}
	blob(cx, cy, 190, 210)
	blob(cx - 20, cy + 420, 460, 260)
	blob(cx + 40, cy - 150, 120, 80)
	ctx.save()
	ctx.imageSmoothingEnabled = true
	ctx.globalAlpha = 0.94
	ctx.drawImage(shadowCanvas, -k, -k, shadowCanvas.width * k, shadowCanvas.height * k)
	ctx.restore()
}
