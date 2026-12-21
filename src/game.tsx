import { CanvasRenderer, Key, Scene, createController } from 'scoopjs'
import { createSignal, onCleanup } from 'solid-js'
import * as art from './art'
import { play } from './audio'
import {
	ENEMIES,
	FLYING_CUPS,
	BIG_FISH,
	LEVEL_WIDTH,
	MOVERS,
	NPCS,
	type Part,
	PLAYER_START,
	PLECTRUM,
	RIFF_PICKUPS,
	type RiffDef,
	SCALE,
	RISER,
	SHELVES,
	SLINGSHOT,
	SPEAKER,
	CUP_GAP,
	DOUBLE_JUMP_GAP,
	DRUM,
	STAGES,
	TOKENS,
	TOWERS,
	XYLOPHONE_FRAME,
	XYLOPHONE_KEYS,
	ZIPLINES,
	wx,
	wy,
	ws,
} from './level'
import { backdrop } from './backdrop'
import * as demos from './demos' // DEMO
import * as dj from './dj' // DJ
import * as forest from './forest' // FOREST
import { STORY } from './story' // FOREST
import { conversation } from './conversation' // FOREST
import * as music from './music/music'
import { oldBeat } from './music/old'
import { DRUM_BEAT, RIFF, RIFF_PARTS, RIFF_STEPS, type RiffPart } from './music/song'
import { NPC_IMAGES, NPC_KINDS } from './npcs'
import { TAIL, type Talker, bubbleSize, drawBubble, talker } from './dialog'

/** The view, in art pixels, 16:9. It's drawn at 2×: 1280×720 on the screen. */
export const VIEW = { w: 640, h: 360 }
/** How far the world goes: the level, and the demos past it with ?demo. */
const WORLD_WIDTH = forest.ON ? forest.END : dj.ON ? dj.END : demos.END // DEMO, DJ, FOREST: was LEVEL_WIDTH
/** Where the world starts, on the left: with ?dj, at the DJ set. */
const WORLD_LEFT = forest.ON ? forest.START : dj.ON ? dj.START : 0 // DJ, FOREST: was 0
/** The wall at the left end of the level: its top, far up out of sight, and its foot, well under the ground. */
const LEFT_WALL = { top: -2000, bottom: wy(760) }
/** A stage's side, with a pit beside it, is a wall this far down. */
const STAGE_SIDE_BOTTOM = wy(300) + 400
/** A stage beside one this much higher or less is a step he walks up, not a wall. */
const STAGE_STEP = 6
/** The music bar along the bottom. */
const HUD_H = 40
/** Where the ground Blip stands on sits on the screen, down from the top. */
const GROUND_ON_SCREEN = Math.round((VIEW.h - HUD_H) * 0.73)
/** How far up and down the camera goes: from above the top of the climb to just below the lowest floor. */
const CAMERA_TOP = -300
/** How far ahead of Blip the camera looks, as a share of the view's width. */
const LOOK_AHEAD = 0.15
/** Where Blip sits on the screen, down from the top, when he's been heading down a while. */
const FALL_ON_SCREEN = Math.round((VIEW.h - HUD_H) * 0.32)
const CAMERA_BOTTOM = 300 - (VIEW.h - HUD_H)
/**
 * Seeing down off a high place. Stood up on something with ground well below
 * near him (under him, or ahead the way he's facing), Blip rises up the view
 * so the ground below is on screen. Where it looks for it, across from him
 * the way he's facing (less is behind); how much lower ground has to be to
 * count, and the most it'll make room for; how far up from the music bar
 * that ground should show; the highest he'll go up the view; and how quickly
 * it eases there, and back.
 *
 * Holding down, stood still, he looks further down: after this many ticks,
 * he's this far down from the top of the view.
 */
const CAMERA_LOOK = {
	probes: [-40, 0, 50, 110, 180],
	from: 36,
	most: 240,
	margin: 26,
	highest: 70,
	ease: 0.04,
	back: 0.025,
	peekAfter: 22,
	peekAt: 64,
	peekEase: 0.06,
}

/** Characters turn to look at Blip once he's this far past them, this many ticks after. */
const NPC_TURN = 10
const NPC_TURN_TICKS = 8
/** How near Blip comes before a character greets him (the carrot throws the horns), across and up or down. */
const NPC_GREET = { x: 110, y: 90 }
/** Bouncing off a character's head: this much of a jump. */
const NPC_BOUNCE = 0.85
/** How near Blip comes before a character talks to him, across and up or down. */
const SPEECH_REACH = { x: 190, y: 140 }
/** The gap between the top of a speaker's head and the tip of its bubble's tail. */
const SPEECH_GAP = 3

// The SWF ran at 30fps; the remake ticks at 60. Its numbers are per frame in
// Flash pixels, so a speed is × SCALE / 2 here and an acceleration × SCALE / 4.
const TICK = 1000 / 60
const G = (2 * SCALE) / 4 // _root.g = 2
const JUMP = (-15 * SCALE) / 2 // jump = -15
const MAX_FALL = 9
const ACCEL = 0.16 // speed = 0.25, then x += xx * 3
const MAX_SPEED = (12 * SCALE) / 2 // maxspeed = 4, times 3
const FRICTION = 0.85 // xx *= 0.75 a frame
const LAND_TOLERANCE = 4 // landed if it was at most 5px below the line
const FOOT = 7 // half the width of Blip's feet, for standing on a ledge
const HALF = 13 // half Blip's body, for walls
/** Holding down at least this fast slides; slower, Blip crouches. */
const SLIDE_SPEED = 2.2
/** How much speed a slide keeps each tick, and the push it starts with. */
const SLIDE_FRICTION = 0.978
const SLIDE_PUSH = 1.12
/** A slide this slow settles into a crouch. */
const SLIDE_END = 1.1
/** On a slope: how much faster he can run down it and slower up it, at its steepest. */
const SLOPE_FAST = 0.8
const SLOPE_SLOW = 0.75
/** How hard a slope pulls him along, running and sliding. */
const SLOPE_PULL_RUN = 0.5
const SLOPE_PULL_SLIDE = 2.4
/** The fastest a slide downhill gets. */
const SLIDE_MAX = MAX_SPEED * 1.9
/** Crouched, Blip waddles along at this speed at most. */
const CROUCH_SPEED = 1.5
/** Against a wall in the air he slides down it no faster than this. */
const WALL_SLIDE = 1.6
/** Going up against a wall, gravity's only this much of itself: he slides on up it a while. */
const WALL_RISE_GRAVITY = 0.45
/**
 * Past the top of a jump, or falling at all, gravity's this much stronger:
 * up's floaty and down's quick, so a jump hangs then drops. A double jump
 * still clears the widest gap with room to spare.
 */
const FALL_GRAVITY = 1.1
/**
 * Over the top of a jump, its top tenth of the height, on the way up and on
 * the way down, gravity's only `gravity` of itself: he hangs there a moment.
 * That's while he's going up or down slower than `below`: at half gravity
 * the top tenth of a jump is √(1/19) of its speed.
 */
const APEX = { gravity: 0.5, below: 0 } // Off for now: on, below is Math.sqrt(1 / 19) * -JUMP
/**
 * Landing he squashes down and out: at most `out` pixels wider and `down`
 * shorter, his legs bending `sink`, easing back over `hard` ticks from a
 * jump, `soft` from a little drop.
 */
const LAND_SQUASH = { out: 4, down: 3, sink: 2, hard: 10, soft: 5 }
/**
 * Kicking off a wall he's pressed flat against it, tick by tick: `narrow`
 * pixels narrower, and his body kept `stick` of the way back to the wall
 * while his feet are still on it, then springing off after him.
 */
const WALL_PRESS = { narrow: [6, 6, 6, 4, 2, 1], stick: [1, 1, 1, 0.45, 0.15] }
/** The last column of his round body, in his art: his back, kicking off a wall. */
const BLIP_BACK = 30
/** A wall jump kicks him away this fast. */
const WALL_KICK = 4
/** Ticks after leaving a wall that a jump still counts as off it. */
const WALL_GRACE = 6
/** Ticks after a wall jump that pushing back at that wall does nothing. */
const WALL_LOCK = 8
/** Ticks a jump pressed too soon (no jumps left, about to land) is kept for: 0.1s. */
const JUMP_BUFFER = Math.round(100 / TICK)
/** Ticks after walking off a ledge that he can still jump as if from it: 0.1s. */
const COYOTE = Math.round(100 / TICK)
/**
 * Where Blip hangs from a zipline, in his art's pixels: snug in the top of
 * the notch between his stem and his flag, the flag's top hooked over the
 * wire. He catches it a little lower, in the gap under there, and it
 * settles up into the notch.
 */
const HOOK = { x: 25, y: 11 }
const CATCH = { x: 26, y: 13 }
/** Riding a zipline he swings feet first the way he's going: this much at a crawl, and at top speed. */
const ZIP_TILT = { slow: 0.1, fast: 0.3 }
/** Little music notes stream out behind Blip from this speed, in pixels a tick, the most by the second. */
const SPEED_NOTES = { from: 8.5, full: 15 }
/** The drum: its head's depth seen from above, its shell's height, its legs. */
const DRUM_HEAD = 10
const DRUM_SHELL = 32
const DRUM_LEGS = 5
/** Landing on the drum bounces him up this much of a jump; stomping on it, this much. */
const DRUM_BOUNCE = 1.55
const DRUM_STOMP_BOUNCE = 1.9
const DRUM_RED = '#c8282d'
const DRUM_RED_LIGHT = '#ec5a5e'
const DRUM_RED_DARK = '#8e1a1e'
const CHROME = '#c9ccd3'
const CHROME_DARK = '#8b8f99'
const DRUM_SKIN = '#f3ecd8'
const DRUM_SKIN_SHADE = '#d9cfb4'
/** Riding a zipline: the pull of the slope, the drag, and the top speed. */
const ZIP_PULL = 1
const ZIP_DRAG = 0.005
const ZIP_MAX = 9
/** Ticks after letting go of a zipline before it'll take him again. */
const ZIP_COOL = 20
/**
 * Ropes: how near the hook of his flag has to come to one to catch it, and
 * how far down from where it's hung at least; how hard pushing left or right
 * swings him; how much of its swing it keeps a tick, held and not; how far
 * out it can swing; how long till he can catch it again; and how much of the
 * swing he takes with him letting go, and how much of a jump.
 */
const ROPE = { reach: 8, top: 16, pump: 0.06, keep: 0.997, keepFree: 0.985, most: 1.35, cool: 40, carry: 1.1, jump: 0.75, slide: 2.5, end: 8, noteEvery: 16 }
/** The notes a slide down a rope plucks, one each ROPE.noteEvery down it: falling as he goes. */
const ROPE_SLIDE_NOTES = ['C5', 'A4', 'G4', 'E4', 'D4', 'C4', 'A3', 'G3', 'E3', 'D3', 'C3', 'A2']
/** The thin platforms down drops through, and for how long it won't land on the one it dropped from. */
const DROP_THROUGH = new Set<PlatformKind>(['shelf', 'paper'])
const DROP_TICKS = 12
/**
 * The slingshot: how tall it is, how far back it's pulled and for how long,
 * and its flight back to the start: how long, and how high. It's a tall Y: a
 * trunk up to SLING_SPLIT, then two arms spreading up and out, two across for
 * every one up. Its pouch hangs between them, above Blip's head, so he walks
 * under it and has to jump up into it.
 */
const SLING_FORK = 78
const SLING_SPLIT = 44
/** How far out from the middle its frame reaches, either way, with room for its ink. */
const SLING_HALF = 24
/** How far down from the tips the bands are tied round the arms. */
const SLING_TIE = 7
/** How far below the tips the pouch hangs at rest. */
const SLING_SAG = 12
const SLING_PULL = 26
const SLING_LOAD = 40
const SLING_FLIGHT = 220
const SLING_HEIGHT = 470
/** How fast he's still going across as he comes down at the start, pixels a tick: a run, so he skids to a stop there. */
const SLING_ARRIVE = 4
/** How far past the start he comes down, so that skid ends about on it. */
const SLING_SKID = 22
const SLING_WOOD = '#8a5a34'
const SLING_WOOD_LIGHT = '#b07a4a'
const SLING_BAND = '#c0392b'
const SLING_POUCH = '#6b4226'
const SLING_WOOD_DARK = '#6e4428'
const SLING_BAND_DARK = '#7a1f16'
const SLING_POUCH_LIGHT = '#8f5c3a'
/** The pouch: a little leather cup, its middle in the middle ('l' its light edge, 'd' its shade). */
const SLING_CUP = ['.########.', '#llpppppp#', '#lppppppd#', '.#ppppdd#.', '..######..']
/** On the beat, a jump goes this much higher, and a stomp plunges this much faster. */
const BEAT_JUMP = 1.15
const BEAT_STOMP = 1.6
/** An on-the-beat stomp's shockwave knocks out spearfish this far either side of him. */
const BEAT_STOMP_REACH = 70
/** Down in mid-air stomps: straight down, fast, and he hits the ground hard. */
const STOMP_START = 5
const STOMP_FALL = 13
/**
 * A stomp onto ground at least this steep (down per pixel across) goes
 * straight into a slide downhill, and this much of its fall carries on
 * along the slope. It slides on without down held, till it runs out.
 */
/**
 * Flying through the air this fast (px a tick) his legs start to stream
 * back behind him, the way the air's going past; this fast, all the way.
 */
const AIR_TRAIL = { from: 5, full: 10 }
const STOMP_SLIDE_SLOPE = 0.4
const STOMP_SLIDE_CARRY = 1.1
const BODY_H = 46
/**
 * The top of his round body, up from his feet: what bumps into ceilings and
 * walls. The stem and flag above it don't stop him; they poke in.
 */
const HEAD_H = art.BLIP_FEET.y - 23
/** Jumping up into the corner of something, he's nudged round it if it's this close. */
const CORNER_NUDGE = 7
/** Ceilings stop his body this far in from its sides: it's round. */
const HEAD_HALF = HALF - 2
const FALL_LIMIT = 450
/** A collected token pops for this long, then flies to the beat bar for this long. */
const TOKEN_POP = 10
const TOKEN_FLY = 34
/** Eye frames, a tick each: 0 open, 1 lidded, 2 half shut, 3 shut. */
const BLINK = [1, 2, 3, 3, 3, 2, 1, 1]
/**
 * Left alone on the ground this long (ticks, a minute), Blip nods off;
 * this much longer and Zs float up off him. Woken, he takes this long to
 * come round before he does as he's told.
 */
const SLEEP_AFTER = 3600
/**
 * Stood about, left alone, now and then he does something to pass the time:
 * nods along to the beat; kicks his legs out to it, one then the other; or
 * looks up, leaning back, then down, leaning over, and round behind him and
 * back. How long he stands first, and between them, least and most, in
 * ticks; how many beats a nod or a dance lasts; how long a look round takes.
 */
const IDLE = { after: 480, gapLeast: 720, gapMost: 1500, nodBeats: 8, danceBeats: 8, look: 300, nodAfter: 1200, nodChance: 0.3 }
/**
 * Stopped at the edge of a drop, facing it, a moment, he peeks over: up on
 * his front foot, leaning out, looking down. A big drop and he's soon back,
 * trembling, looking away. How long a pause first, in ticks; how
 * near the edge he has to be; how far down it has to go, and how far for a
 * big one; how long leaning out, looking, and coming back; how soon a big
 * one scares him, and how long he's scared; how far in from the edge his
 * back foot, the one he stands on, has to be (he shuffles back to it); and
 * the least he steps back, scared: as far as gets both feet on the ground.
 */
const PEEK = { after: 40, near: 16, least: 30, big: 120, lean: 18, look: 110, back: 20, scareAt: 30, scared: 60, footing: 3, hop: 3 }
type IdleKind = 'nod' | 'dance' | 'look' | 'peek'
/** How he's passing the time: turned round his feet (or `pivot`, across his art), dropped, his pupils, a foot kicked out. */
type IdlePose = { angle: number; drop: number; lx: number; ly: number; kick: { front: boolean; out: number; lift: number } | null; pivot?: number }
const STILL: IdlePose = { angle: 0, drop: 0, lx: 0, ly: 0, kick: null }
const ZZZ_AFTER = 900
const ZZZ_EVERY = 55
const WAKE_TICKS = 18
/** The level starts with Blip asleep, and he wakes by himself this long in (ticks), if no key has woken him first. */
const WAKE_AT_START = 30
/** A beaten flying cup that comes back does so this long after (ticks). */
const CUP_RESPAWN = 120
/** Squeezed shut on a hard landing. */
const BLINK_HARD = [2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 2, 2, 1, 1, 1]
/** How fast Blip must land to squeeze his eyes shut: a jump from a ledge, or a double jump. */
const HARD_LANDING = 6.5
/** The music bar: where the speaker is that notes play at, 80% along, and how far apart a step's notes are. */
const SPEAKER_X = Math.round(VIEW.w * 0.8)
/** FOREST: Blip's heartbeat on the bar, a little heart. */
const HEART_NOTE = ['XX.XX', 'XXXXX', '.XXX.', '..X..']
const STEP_PX = 4
/** Where the clef is, and its staff's five lines, down from the top of the bar. */
const CLEF_X = 5
const STAFF_TOP = 6
const STAFF_GAP = 5

// DEMO: 'demo', a demo's platform, which draws itself
type PlatformKind = 'stage' | 'shelf' | 'key' | 'lift' | 'paper' | 'speaker' | 'tower' | 'drum' | 'demo'

export interface Platform {
	id: string
	kind: PlatformKind
	/** Left edge and top, in art pixels. */
	x: number
	y: number
	w: number
	/** The xylophone bar's number, 1–8. */
	n?: number
	/** Ticks since something landed on it. */
	hit: number
	/** A tower's height, top to bottom. */
	depth?: number
	/** A stage that isn't flat: its top runs smoothly through these points, left to right. */
	hills?: { x: number; y: number }[]
	/** A hilly stage drawn once, kept. */
	drawn?: HTMLCanvasElement
	/** FOREST: its top runs straight from each of its hills to the next, not easing between them (a rope bridge's planks, close together). */
	straight?: boolean
	/** FOREST: he stays on it however fast it drops away under him (a rope bridge, sagging under him as he walks). */
	clings?: boolean
	mover?: { dx: number; dy: number; legTicks: number; count: number }
	/** DEMO: it moves about (a demo's moving platform), so it's no edge to grab hold of. */
	moves?: boolean
	/** DEMO: going, out from under anything on it, in this many ticks (a beat block's set ending, a piano key giving way). */
	leaving?: number
	/** A music stand's floor, where its tripod stands, if it's not the speakers' floor. */
	standFloor?: number
}

/**
 * A rope (in the DJ set, an audio lead) hanging from (x, y), that he can
 * catch with the hook of his flag and swing on. Its angle is from straight
 * down, more swinging it out to the right; spin, how fast that's changing.
 */
export interface Rope {
	id: string
	x: number
	y: number
	length: number
	angle: number
	spin: number
	/** Ticks till he can catch it again, let go of. */
	cool: number
	/** Its cable, and the plug on its end. */
	colour: string
	plug: string
}

/** A slingshot: where it stands, its ground, found once there's ground to find. */
interface Sling {
	x: number
	ground: number
	/** Ticks since it fired, for the bands' wobble. */
	fired: number
}

interface Wall {
	/** Where the wall's face is. */
	x: number
	top: number
	bottom: number
	/** 'right' stops a player moving right. */
	blocks: 'right' | 'left'
}

/** The underside of something solid, that a jump bumps into. */
interface Ceiling {
	y: number
	left: number
	right: number
}

/**
 * A wire from (x1, y1) to (x2, y2), x1 < x2. A slack one sags under Blip
 * by `d` at where he is, `t` along it, springing as he lands and lets go.
 */
interface Zipline {
	x1: number
	y1: number
	x2: number
	y2: number
	/** How far his weight pulls the middle down: 0 is rigid. */
	sag: number
	/** The sag under him now, its speed, and where along it (0 to 1). */
	d: number
	dv: number
	t: number
	cool: number
}

/** FOREST: a ladder up from its foot to its top, at x: he climbs it, and steps off onto what's at either end. */
export interface Ladder {
	x: number
	top: number
	bottom: number
}

interface Enemy {
	id: string
	kind: EnemyKind
	/** Stomps it still takes. */
	hp: number
	/** Ticks it still flashes white for, just stomped and still going. */
	flash: number
	x: number
	y: number
	vx: number
	vy: number
	platform: Platform | null
	awake: boolean
	dead: boolean
	spin: number
	/** A flier: where it hovers about, and how long it's been hovering. */
	hover?: { x: number; y: number; t: number }
	/** Comes back where it hovered a while after it's beaten; how long it's been gone. */
	respawns?: boolean
	deadFor: number
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const overlaps = (
	a: { l: number; r: number; t: number; b: number },
	b: { l: number; r: number; t: number; b: number },
) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t

const isDown = (...keys: string[]) => keys.some((k) => Key.isDown(k))
/** Every key the game reads, to let go of when it pauses. */
const GAME_KEYS = ['ArrowRight', 'd', 'D', 'ArrowLeft', 'a', 'A', 'ArrowUp', ' ', 'w', 'W', 'ArrowDown', 's', 'S']
/** The keys that pause. Any key carries on, but these. */
const PAUSE_KEYS = ['p', 'P', 'Escape']
/** FOREST: a ladder: how near it he has to be to get on it, how fast he climbs, and how far apart its rungs, a step each. */
const LADDER = { reach: 10, speed: 1.8, rung: 8 }
const MODIFIERS = ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Fn']
/** Over the game while it's paused. */
const PAUSE_DIM = 'rgba(20, 16, 34, 0.6)'

// Baked once: every Scene uses the same images
const FISH = [art.spearfish(0), art.spearfish(1)]
const BIGFISH = [art.bigfish(0), art.bigfish(1), art.bigfish(0, true), art.bigfish(1, true)]
const CUP = [art.cup(0), art.cup(1)]

type EnemyKind = 'spearfish' | 'bigfish' | 'cup'
/**
 * Each kind of enemy: its frames (walking, then flashing if it flashes),
 * its size, its walking speed, how many stomps it takes, the box that's
 * it (half its width, its height), and its points.
 */
const ENEMY_KINDS: Record<
	EnemyKind,
	{ frames: string[]; size: { w: number; h: number }; speed: number; hp: number; half: number; tall: number; points: number }
> = {
	spearfish: { frames: FISH, size: art.SPEARFISH_SIZE, speed: 0.9, hp: 1, half: 10, tall: 12, points: 500 },
	bigfish: { frames: BIGFISH, size: art.BIGFISH_SIZE, speed: 0.6, hp: 2, half: 18, tall: 21, points: 1000 },
	cup: { frames: CUP, size: art.CUP_SIZE, speed: 0, hp: 1, half: 9, tall: 17, points: 300 },
}
/**
 * A flying cup hovers this far up and down either side of this high over
 * the ground, at head height, so there's no walking under it; and goes
 * up and down once in this many ticks.
 */
const CUP_HOVER = { amp: 14, over: 20, ticks: 130 }
/** Blip's hearts, and how long he can't be hurt again after he is, in ticks. */
const HEARTS = 3
const HURT_TICKS = 90
/**
 * The rainbow plectrum's power: how long it lasts (ticks), and for how
 * long at the end he flickers, nearly out of it. The music's this many
 * times as fast meanwhile.
 */
const POWER_TICKS = 600
const POWER_WARN = 120
const POWER_TEMPO = 2
/**
 * The gold cape's power: his cape gold, and as many jumps in the air as he
 * likes, flying, for as long as the plectrum's lasts; flickering back to red
 * at the end.
 */
const FLIGHT_TICKS = POWER_TICKS
const FLIGHT_WARN = POWER_WARN
/** The bells as he flaps in the gold cape, jump after jump. */
const FLAP_NOTES = ['C6', 'D6', 'E6', 'G6', 'A6']
const RAINBOW = ['#ef3e3e', '#f7931e', '#f9d62e', '#4cc552', '#2f9bea', '#7b4fd6']
/** The plectrum's size, in art pixels: wide and round at the top, a point at the bottom. */
const PLECTRUM_SIZE = { w: 14, h: 16 }
const PUFF = [0, 1, 2, 3].map(art.puff)
const PICKUP: Record<Part, string> = {
	lead: art.riffArt('lead'),
	strings: art.riffArt('strings'),
	bass: art.riffArt('bass'),
	drums: art.riffArt('drums'),
}
const XYLOPHONE_COLOURS = [
	'#e63946',
	'#f77f00',
	'#fcbf49',
	'#90be6d',
	'#43aa8b',
	'#4d908e',
	'#577590',
	'#9b5de5',
]
/** Bar 8 (leftmost) is the lowest note: C major going up to the right, do re mi. */
const XYLOPHONE_NOTES = ['C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5', 'C6']
/** The gap between the xylophone's bars, and how far down its stand goes. */
const XYLOPHONE_GAP = 2
/**
 * The bars are seen a little from above: each one's top shows behind its
 * front edge (where Blip stands), deepest for the long low bars. How deep
 * the lowest's is, and how much less each next one's.
 */
const XYLOPHONE_TOP_DEEPEST = 11
const XYLOPHONE_TOP_LESS = 1
/** How thick a bar is, seen from the front. */
const XYLOPHONE_THICK = 6
/** How many pixels a tick Blip's drawn moving up onto the middle of a bar's top, or back down off it. */
const PERCH_EASE = 2
const XYLOPHONE_WOOD = '#7a4a28'
const XYLOPHONE_WOOD_LIGHT = '#a8703f'
const XYLOPHONE_PIN_COLOUR = '#d9d4c7'
const XYLOPHONE_BRASS = '#d4a845'
const XYLOPHONE_BRASS_LIGHT = '#f6e3a4'
const XYLOPHONE_BRASS_DARK = '#9c7524'
/** The longest resonator tube, under the lowest bar, and how much shorter each next one is. */
const XYLOPHONE_TUBE = 48
const XYLOPHONE_TUBE_LESS = 4
/** Where the music stand's tripod stands, at the bottom of the view. */
const MUSIC_STAND_FLOOR = 298
/** The music stand's desk, over its ledge, and the sleeve its rod slides out of. */
const MUSIC_STAND_DESK = 38
const MUSIC_STAND_SLEEVE = 64
const STAND_METAL = '#3b3b3b'
const STAND_METAL_LIGHT = '#6e6e6e'

/** A colour, darker (amount < 0) or lighter (> 0). */
function tint(hex: string, amount: number) {
	const n = Number.parseInt(hex.slice(1), 16)
	const to = amount < 0 ? 0 : 255
	const k = Math.abs(amount)
	const c = [16, 8, 0].map((shift) => Math.round(((n >> shift) & 255) * (1 - k) + to * k))
	return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}
const XYLOPHONE_SHADES = XYLOPHONE_COLOURS.map((c) => ({ front: tint(c, -0.15), top: tint(c, 0.25), edge: tint(c, 0.6), dark: tint(c, -0.4) }))

const BLOCK = '#6b5847'
const BLOCK_LIGHT = '#8a7360'

export function createLevel() {
	// --- State -------------------------------------------------------------
	const platforms: Platform[] = []
	const walls: Wall[] = []
	const ceilings: Ceiling[] = []
	const ziplines: Zipline[] = []
	const ropes: Rope[] = []
	/** FOREST: ladders to climb. */
	const ladders: Ladder[] = []
	const enemies: Enemy[] = []
	// The slingshots: on the riser, and at the end of the demos
	const slings: Sling[] = [wx(SLINGSHOT.x), demos.SLINGSHOT_X /* DEMO */].map((x) => ({ x, ground: 0, fired: 99 }))
	/** The one he's in, or was in last. */
	let slingIn = slings[0]
	music.resetSong()
	if (forest.ON) music.collectEverything() // FOREST: its song's playing from the start
	let score = 0
	let tick = 0
	/** Ticks since a note played at the music bar's speaker, and whose. */
	let speakerHit = 99
	let speakerColour = art.PAPER
	let popupCount = 0
	/** Ticks of screen shake left, from a stomp. */
	let shake = 0
	const camera = { x: 0, y: 0 }
	/** DEMO: where the view is, shaking and all, as last set. */
	const viewAt = { x: 0, y: 0 }
	let groundY = wy(286.4)

	const player = {
		x: wx(PLAYER_START.x),
		y: wy(PLAYER_START.y),
		vx: 0,
		vy: 0,
		platform: null as Platform | null,
		jumps: 0,
		upHeld: false,
		facing: 1,
		blink: 0,
		safe: { x: wx(PLAYER_START.x), y: wy(286.4) },
		// Animation
		stride: 0,
		squash: 0,
		blinkIn: 120,
		/**
		 * Ticks he's been left alone, standing still: asleep from SLEEP_AFTER.
		 * He starts the level asleep (Zs not up yet).
		 */
		idle: SLEEP_AFTER,
		/** Passing the time, stood about: what he's doing, ticks into it, and the beat it starts on; and ticks till the next. */
		idleAct: null as null | { kind: IdleKind; age: number; beat: number; big?: boolean; hop?: number },
		idleWait: IDLE.after,
		/** Ticks still coming round, just woken, and whether he's ever been woken. */
		waking: 0,
		woken: false,
		/** The blink under way, as eye frames a tick each, and how far through. */
		blinkFrames: [] as number[],
		blinkAt: 0,
		/** The stem's sway, in pixels backwards, and how fast it's swaying. */
		lean: 0,
		leanSpeed: 0,
		/** Standing, crouched down, or sliding along on his bottom. */
		pose: 'stand' as 'stand' | 'crouch' | 'slide',
		/** The slide is from a stomp onto a slope: it carries on with down let go. */
		stompSlide: false,
		down: false,
		downHeld: false,
		/** Plunging down after pressing down in mid-air. */
		stomping: false,
		/** How far into a crouch and a slide he's got, 0 to 1, so he eases into them. */
		crouched: 0,
		slid: 0,
		/** The wall he last touched in the air (1 on his right, -1 his left), and how long ago. */
		wallSide: 0,
		wallTime: 99,
		/** Ticks left that pushing back at the wall he jumped off does nothing. */
		wallLock: 0,
		wallSliding: false,
		/** In the air pushing into a wall: his feet are on it. */
		wallHold: false,
		/** Where the face of the wall he last touched is. */
		wallX: 0,
		/**
		 * A wall jump under way, ticks since, and where his feet left the
		 * wall: they stay planted there a moment as he springs away.
		 */
		kick: null as { age: number; x: number; y: number } | null,
		/** The last tick a jump pressed too soon is still waiting to happen on. */
		jumpUntil: -1,
		/** The last tick he can still jump off a ledge he's walked off, as if from the ground. */
		coyoteUntil: -1,
		/** How fast the ground under him went up or down last tick, running over hills. */
		groundVy: 0,
		/** How far up he's drawn from where he stands: on a xylophone bar, back on the middle of its top, not its front edge. */
		perch: 0,
		/** The thin platform he's just dropped through, and till when he won't land on it. */
		dropFrom: null as Platform | null,
		dropUntil: -1,
		/** In the slingshot: pulled back in it, then flying back to the start. */
		/** Held up in the mime's hand: where it's holding him, and how many times he's wriggled to get free. */
		held: null as null | { x: number; y: number; wriggles: number },
		sling: null as null | { stage: 'load' | 'fly'; age: number; from: { x: number; y: number }; to: { x: number; y: number } },
		/** The jump he's pressed was on the beat, and the stomp he's in was. */
		jumpOnBeat: false,
		stompOnBeat: false,
		/** The zipline he's riding: where his hook is along it, and his speed along the wire. */
		zip: null as { line: Zipline; x: number; u: number; settle: number } | null,
		/** The rope he's swinging on, and how far down it he's got hold of it. */
		rope: null as { rope: Rope; at: number } | null,
		/** How far he's swung round his hook, feet first: from riding a zipline, easing back after. */
		swing: 0,
		/** His hearts, and ticks till he can be hurt again (he blinks till then). */
		hearts: HEARTS,
		hurt: 0,
		/** Ticks of the rainbow plectrum's power left. */
		power: 0,
		/** Ticks of the gold cape's power left: as many jumps as he likes. */
		flight: 0,
		/** Flung by an enemy: flying on, not slowing in the air, till he lands. */
		flung: false,
		/** Gone up since he was last on the ground: so the top of a jump hangs, and walking off a ledge doesn't. */
		rose: false,
		/** FOREST: wearing his cape: without it, one jump, none in the air. */
		caped: true,
		/** FOREST: on a ladder, climbing; and how far he's climbed, for his steps up its rungs. */
		ladder: null as Ladder | null,
		climbed: 0,
	}
	if (demos.START_THERE) demos.startAt(player) // DEMO
	if (dj.ON) dj.startAt(player) // DJ
	if (forest.ON) forest.startAt(player) // FOREST
	let lookAhead = player.facing * VIEW.w * LOOK_AHEAD
	/** Blip's speed, smoothed: which way he's been heading, for the camera. */
	const momentum = { x: 0, y: 0 }
	/** How far the camera has lifted Blip up the view to see below him, 0 to 1. */
	let lookDown = 0
	/** How far below him the ground is that the camera's making room for, smoothed, in pixels. */
	let ledge = 0
	/** How long down's been held, stood still, and how far he's looking down for it, 0 to 1. */
	let peekHeld = 0
	let peek = 0
	/** Ticks since a heart was lost, for the HUD. */
	let heartLost = 99
	/** When the hint about the keys goes, once Blip's been woken. */
	let hintUntil = 0
	camera.x = clamp(player.x - VIEW.w / 2 + lookAhead, WORLD_LEFT, WORLD_WIDTH - VIEW.w)
	camera.y = clamp(groundY - GROUND_ON_SCREEN, CAMERA_TOP, CAMERA_BOTTOM)

	// setup runs inside the constructor, so it hands the Scene over itself
	let scene!: Scene
	new Scene('silent-island', {
		width: VIEW.w,
		height: VIEW.h,
		frameRate: TICK,
		x: camera.x,
		y: camera.y,
		// Game state lives in plain objects, ported from the ActionScript, so
		// every Controller is read afresh each paint
		volatile: true,
		images: [...Object.values(PICKUP), ...PUFF, art.BLIP_FRAME, ...art.BLIP_EYES, art.BLIP_NO_EYES, ...art.BLIP_EYES_LOOK.flat(2), art.TOKEN_FLASH, art.RIFF_FLASH, art.CLEF, ...NPC_IMAGES],
		// The mimes over Blip: he's in their hands, or under their feet; and things just in front of him (a rope bridge's near rail)
		assetOrder: ['hud', 'popup', 'speech', 'mime', 'front', 'player', 'puff', 'enemy', 'token', 'riff', 'npc', 'zipline', 'sign', 'platform', 'scenery', 'background'],
		setup: (s) => {
			scene = s
			scene.addController(background(), speakerStack())
			for (const s of STAGES) addPlatform('stage', s)
			for (const s of SHELVES) addPlatform('shelf', s)
			scene.addController(riser(addPlatform('shelf', RISER)))
			// The xylophone's bars, all as wide, side by side (the SWF's
			// overlapped, and its last was narrower), each at its own height
			const keys = XYLOPHONE_KEYS.map((k) => {
				const p = addPlatform('key', k)
				p.n = k.n
				return p
			}).sort((a, b) => a.x - b.x)
			const left = Math.round(keys[0].x)
			const right = Math.round(keys[keys.length - 1].x + keys[keys.length - 1].w)
			const keyW = Math.floor((right - left - XYLOPHONE_GAP * (keys.length - 1)) / keys.length)
			keys.forEach((p, i) => {
				p.x = left + i * (keyW + XYLOPHONE_GAP)
				p.w = keyW
				// How much of its top shows: long low bars, shorter high ones
				p.depth = XYLOPHONE_TOP_DEEPEST - i * XYLOPHONE_TOP_LESS
			})
			scene.addController(xylophoneStand(keys))
			for (const m of MOVERS) {
				const legTicks = m.time * 2
				const p = addPlatform(m.kind, m)
				p.mover = {
					dx: ws(m.xmove) / legTicks,
					dy: ws(m.ymove) / legTicks,
					legTicks,
					count: 0,
				}
				if (m.floor !== undefined) p.standFloor = wy(m.floor)
				// Half way through its round: already over, on its way back
				if (m.phase) {
					p.x += ws(m.xmove)
					p.y += ws(m.ymove)
					p.mover.count = legTicks
				}
			}
			// The speaker stack is solid: a wall each side, and you can stand on it
			const sl = wx(SPEAKER.left)
			const sr = wx(SPEAKER.right)
			walls.push(
				{ x: sl, top: wy(SPEAKER.top), bottom: wy(SPEAKER.bottom), blocks: 'right' },
				{ x: sr, top: wy(SPEAKER.top), bottom: wy(SPEAKER.bottom), blocks: 'left' },
			)
			platforms.push({ id: 'speaker-top', kind: 'speaker', x: sl, y: wy(SPEAKER.top), w: sr - sl, hit: 99 })
			// The climb's column and cliff: walls each side to jump between, a
			// top to stand on and an underside to bump into
			for (const t of TOWERS) {
				const depth = wy(t.bottom) - wy(t.top)
				const p = addPlatform('tower', { x: t.x, w: t.w, y: t.top }, depth)
				walls.push(
					{ x: p.x, top: p.y, bottom: p.y + depth, blocks: 'right' },
					{ x: p.x + p.w, top: p.y, bottom: p.y + depth, blocks: 'left' },
				)
				ceilings.push({ y: p.y + depth, left: p.x, right: p.x + p.w })
			}
			// The left end of the level: a block like the climb's, from the
			// first stage's end off the left of the world, up out of sight and
			// down past the ground. Its face is a wall to wall-jump off.
			if (!dj.ON) {
				const face = Math.round(Math.min(...platforms.filter((q) => q.kind === 'stage').map((q) => q.x)))
				const left = WORLD_LEFT - 40
				const p: Platform = { id: 'left-wall', kind: 'tower', x: left, y: LEFT_WALL.top, w: face - left, hit: 99, depth: LEFT_WALL.bottom - LEFT_WALL.top }
				platforms.push(p)
				scene.addController(platformController(p))
				walls.push({ x: face, top: LEFT_WALL.top, bottom: LEFT_WALL.bottom, blocks: 'left' })
			}
			// The drum, standing on the stage (under anything over it), its top its head's middle
			{
				const w = ws(DRUM.w)
				const x = wx(DRUM.x)
				const ground = Math.min(
					...platforms.filter((q) => q.kind === 'stage' && x >= q.x && x <= q.x + q.w).map((q) => topAt(q, x)),
				)
				const p: Platform = {
					id: 'drum',
					kind: 'drum',
					x: x - w / 2,
					y: ground - DRUM_LEGS - DRUM_SHELL - DRUM_HEAD / 2,
					w,
					hit: 99,
				}
				platforms.push(p)
				scene.addController(platformController(p))
			}
			for (const z of ZIPLINES) {
				const line: Zipline = {
					x1: wx(Math.min(z.from[0], z.to[0])),
					y1: wy(z.from[0] < z.to[0] ? z.from[1] : z.to[1]),
					x2: wx(Math.max(z.from[0], z.to[0])),
					y2: wy(z.from[0] < z.to[0] ? z.to[1] : z.from[1]),
					sag: ws(z.sag),
					d: 0,
					dv: 0,
					t: 0.5,
					cool: 0,
				}
				ziplines.push(line)
				scene.addController(zipline(line, ziplines.length - 1))
			}
			scene.addController(worldBits(), ...slings.map(slingshot))

			TOKENS.forEach(([x, y], i) => scene.addController(token(i, wx(x), wy(y))))
			for (const def of forest.ON ? [] : RIFF_PICKUPS) scene.addController(riffPickup(def)) // FOREST: was every one; the forest's song has its own riffs
			NPCS.forEach((def, i) => scene.addController(npc(i, def)))
			// Signs: by the first zipline's high post, and behind the climb
			const firstZip = ziplines[0]
			scene.addController(zipSign(firstZip.x1 - 40))
			// Before the gap after the first zipline, a little back from its edge
			scene.addController(doubleJumpSign(wx(DOUBLE_JUMP_GAP.from) - 40))
			scene.addController(drumSign(wx(RISER.x - RISER.w / 2) - 48))
			scene.addController(cupSign(wx(CUP_GAP.from) - 46))
			const [, cliff] = TOWERS
			// On the face of the cliff, a little in from its edge
			scene.addController(wallJumpPoster(wx(cliff.x - cliff.w / 2) + 10, 34))
			ENEMIES.forEach(([x, y], i) => scene.addController(enemy('spearfish', i, wx(x), wy(y))))
			BIG_FISH.forEach(([x, y], i) => scene.addController(enemy('bigfish', i, wx(x), wy(y))))
			scene.addController(plectrum(wx(PLECTRUM.x), wy(PLECTRUM.y)))
			FLYING_CUPS.forEach((c, i) => {
				const x = wx(c.x)
				const ground = c.ground === undefined ? standingAt(x) : wy(c.ground)
				scene.addController(enemy('cup', i, x, ground - CUP_HOVER.over + 1, true, c.respawns))
			})
			// DEMO: the demos, carrying on from the end of the level
			const world: demos.DemoWorld = {
				player,
				platforms,
				addController: (...c) => scene.addController(...c),
				addStage: (x, w, y) => {
					const p: Platform = { id: `platform-${platforms.length}`, kind: 'stage', x, y, w, hit: 99 }
					platforms.push(p)
					scene.addController(platformController(p))
					return p
				},
				addWall: (x, top, bottom, blocks) => walls.push({ x, top, bottom, blocks }),
				addBlock: (x, w, y, depth, drawn = true) => {
					// One the demo draws itself is no ground to come back to, falling
					const p: Platform = { id: `platform-${platforms.length}`, kind: drawn ? 'tower' : 'demo', x, y, w, hit: 99, depth }
					platforms.push(p)
					if (drawn) scene.addController(platformController(p))
					walls.push({ x, top: y, bottom: y + depth, blocks: 'right' }, { x: x + w, top: y, bottom: y + depth, blocks: 'left' })
					ceilings.push({ y: y + depth, left: x, right: x + w })
					return p
				},
				view: () => ({ x: viewAt.x, y: viewAt.y, w: VIEW.w, h: VIEW.h }),
				topAt,
				takeNote: takeNoteFromBar,
				collectNote: collectToken,
				// With the plectrum's power, nothing hurts him
				hurt: (x) => player.power === 0 && hurt({ x } as Enemy),
				goldCape,
				dust,
				shake: (n) => {
					shake = Math.max(shake, n)
				},
				tick: () => tick,
			}
			demos.build(world)
			// DJ: with ?dj, the DJ set, its own level off past the demos
			if (dj.ON) dj.build({ ...world, addRope })
			// FOREST: with ?forest, the forest, one screen of its own
			if (forest.ON) {
				forest.build({
					...world,
					player,
					addLadder: (x, top, bottom) => ladders.push({ x, top, bottom }),
					say: (id, lines, at, may) => {
						const talk = talker(lines)
						scene.addController(speech(id, may ? { ...talk, update: (near) => talk.update(near && may()) } : talk, at))
						return talk
					},
					dropNotes,
					restoreBeat,
					wake: () => wake(),
					converse: (lines, done) => {
						conversation.open(lines, () => {
							hold()
							done?.()
						})
						hold()
					},
					awake: () => player.woken && player.waking === 0 && !STORY.out,
					giveCape: () => {
						player.caped = true
						hangCape()
						hintUntil = tick + 600
					},
					beat: () => music.groove(),
					addZipline: (from, to, sag) => {
						const left = from.x < to.x ? from : to
						const right = from.x < to.x ? to : from
						const line: Zipline = { x1: left.x, y1: left.y, x2: right.x, y2: right.y, sag, d: 0, dv: 0, t: 0.5, cool: 0 }
						ziplines.push(line)
						scene.addController(zipline(line, ziplines.length - 1))
					},
				})
				// Starting high up: the view there already
				groundY = player.y
				camera.x = clamp(player.x - VIEW.w / 2, WORLD_LEFT, WORLD_WIDTH - VIEW.w)
				camera.y = clamp(player.y - GROUND_ON_SCREEN, forest.CAMERA.top, forest.CAMERA.bottom)
			}
			addStageSides()
			scene.addController(blip(), hud(), beatManager())
		},
		afterEnterFrames: ({ $scene }) => {
			if (!$scene.isActive()) return
			// The camera reads where Blip's heading from his momentum, smoothed
			// so a single jump hardly moves it but a long run or a fall does.
			// On a zipline it knows already: it leans down the wire the moment
			// he hooks on, before he's up to speed.
			let headX = player.vx
			let headY = player.vy
			if (player.zip) {
				const a = Math.atan(zipSlope(player.zip.line, player.zip.x))
				const dir = Math.sign(player.zip.u) || player.facing
				const ahead = ZIP_MAX * 0.7
				if (Math.abs(ahead * Math.cos(a)) > Math.abs(headX)) headX = ahead * Math.cos(a) * dir
				headY = Math.max(headY, ahead * Math.sin(a) * dir)
			}
			momentum.x += (headX - momentum.x) * 0.06
			momentum.y += (headY - momentum.y) * (headY > momentum.y ? 0.05 : 0.03)

			// Looks ahead: Blip sits LOOK_AHEAD of the view behind its middle,
			// so there's more to see the way he's facing, and it pans across
			// when he turns. Going faster than a run it looks further still.
			// At the level's ends it stops.
			const fast = Math.max(0, Math.abs(momentum.x) - MAX_SPEED * 0.8) * 26
			const lead = clamp(player.facing * VIEW.w * LOOK_AHEAD + Math.sign(momentum.x) * fast, -VIEW.w * 0.32, VIEW.w * 0.32)
			lookAhead += (lead - lookAhead) * 0.04
			const targetX = player.x - VIEW.w / 2 + lookAhead
			camera.x += (targetX - camera.x) * 0.35
			camera.x = clamp(camera.x, WORLD_LEFT, WORLD_WIDTH - VIEW.w)

			// Up and down it follows the ground Blip last stood on, not every
			// jump, but drops with him once he's below it. Heading down for a
			// while (a fall, a zipline) he rises up the view, so there's room to
			// see where he's going, easing back down once he lands
			if (player.platform) groundY = player.y
			let wantDown = clamp((momentum.y - 1.5) / 3.5, 0, 1)
			if (player.zip) {
				// Down a zipline, he's going down: lift him early
				const a = Math.atan(zipSlope(player.zip.line, player.zip.x))
				const downhill = Math.sin(a) * (Math.sign(player.zip.u) || player.facing)
				if (downhill > 0) wantDown = Math.max(wantDown, 0.75 + 0.25 * clamp(downhill * 2, 0, 1))
			}
			// Lifting is quicker on a zipline, which is over in a moment
			lookDown += (wantDown - lookDown) * (wantDown > lookDown ? (player.zip ? 0.12 : 0.05) : 0.025)
			// Up high with ground below, he rises up the view to show it;
			// holding down stood still, further
			if (player.platform) {
				const drop = dropNear()
				const want = drop >= CAMERA_LOOK.from ? Math.min(drop, forest.ON ? forest.LOOK_DOWN : CAMERA_LOOK.most) : 0 // FOREST: was CAMERA_LOOK.most
				ledge += (want - ledge) * (want > ledge ? CAMERA_LOOK.ease : CAMERA_LOOK.back)
			}
			const still = player.platform && player.down && Math.abs(player.vx) < 0.3 && !player.zip && !player.sling
			peekHeld = still ? peekHeld + 1 : 0
			peek += ((peekHeld >= CAMERA_LOOK.peekAfter ? 1 : 0) - peek) * CAMERA_LOOK.peekEase
			const fallOnScreen = GROUND_ON_SCREEN + (FALL_ON_SCREEN - GROUND_ON_SCREEN) * lookDown
			const ledgeOnScreen = clamp(VIEW.h - HUD_H - CAMERA_LOOK.margin - ledge, CAMERA_LOOK.highest, GROUND_ON_SCREEN)
			let blipOnScreen = Math.min(fallOnScreen, ledgeOnScreen)
			blipOnScreen += (Math.min(blipOnScreen, CAMERA_LOOK.peekAt) - blipOnScreen) * peek
			const anchor = player.platform ? groundY : Math.max(groundY, player.y)
			let targetY = anchor - blipOnScreen
			targetY = Math.min(targetY, player.y - Math.min(VIEW.h * 0.3, blipOnScreen))
			targetY = Math.max(targetY, player.y - (VIEW.h - HUD_H - 30))
			// Quicker to follow when he's going down fast
			let follow = 0.12 + 0.13 * lookDown
			let top = CAMERA_TOP
			if (player.sling?.stage === 'fly') {
				// Slung home: high over everything, so it keeps him in the
				// middle of the view, up into the sky above the usual top
				targetY = player.y - (VIEW.h - HUD_H) * 0.45
				follow = 0.3
				top = -Infinity
				groundY = player.y
			}
			camera.y += (targetY - camera.y) * follow
			camera.y = forest.ON ? clamp(camera.y, forest.CAMERA.top, forest.CAMERA.bottom) : clamp(camera.y, top, CAMERA_BOTTOM) // FOREST: was clamp(camera.y, top, CAMERA_BOTTOM)
			// A stomp shakes the view a pixel or two, mostly up and down, dying away
			let shakeX = 0
			let shakeY = 0
			if (shake > 0) {
				shakeY = (shake % 2 ? 1 : -1) * Math.ceil(shake / 5)
				shakeX = shake > 6 ? Math.round(Math.random() * 2 - 1) : 0
				shake--
			}
			const view = $scene.canvas.get()
			viewAt.x = Math.round(camera.x) + shakeX
			viewAt.y = Math.round(camera.y) + shakeY
			view.setX(viewAt.x)
			view.setY(viewAt.y)
		},
	})

	// --- Platforms ---------------------------------------------------------

	function addPlatform(
		kind: PlatformKind,
		def: { x: number; w: number; y: number; hills?: [number, number][] },
		depth?: number,
	) {
		const w = ws(def.w)
		const hills = def.hills?.map(([x, y]) => ({ x: wx(x), y: wy(y) }))
		const p: Platform = {
			id: `platform-${platforms.length}`,
			kind,
			x: wx(def.x) - w / 2,
			// A hilly one's box starts at its highest point
			y: hills ? Math.min(...hills.map((h) => h.y)) : wy(def.y),
			w,
			hit: 99,
			depth,
			hills,
		}
		platforms.push(p)
		scene.addController(platformController(p))
		return p
	}

	/**
	 * Every stage's sides, where they show, are walls: he can't go through
	 * them, and he can wall-jump off them. A side shows from the stage's top
	 * down to the top of the ground beside it, if that's lower, or all the
	 * way down where there's a pit. A step up of a few pixels he still walks.
	 */
	function addStageSides() {
		const stages = platforms.filter((p) => p.kind === 'stage')
		for (const p of stages) {
			for (const side of [-1, 1] as const) {
				const edge = side < 0 ? p.x : p.x + p.w
				const top = topAt(p, edge - side)
				// The ground just past this side, its highest top there
				const out = edge + side * 2
				const beside = stages.filter((q) => q !== p && out >= q.x && out <= q.x + q.w).map((q) => topAt(q, out))
				const below = beside.length ? Math.min(...beside) : STAGE_SIDE_BOTTOM
				if (below - top <= STAGE_STEP) continue
				walls.push({ x: edge, top, bottom: below, blocks: side < 0 ? 'right' : 'left' })
			}
		}
	}

	function platformController(p: Platform) {
		const height = {
			stage: 5,
			shelf: 4,
			key: 7,
			lift: 5,
			paper: 5,
			speaker: 0,
			tower: p.depth ?? 5,
			drum: DRUM_HEAD / 2 + DRUM_SHELL + DRUM_LEGS,
			demo: 0, // DEMO
		}[p.kind]
		return createController({
			init: () => ({
				id: p.id,
				type: 'platform',
				x: () => Math.round(p.x),
				y: () => Math.round(p.y),
				width: () => Math.round(p.w),
				height: () => (p.kind === 'key' ? XYLOPHONE_THICK + 1 : height),
			}),
			drawReach:
				p.kind === 'key'
					? { top: XYLOPHONE_TOP_DEEPEST + 2, bottom: 2 }
					: p.kind === 'lift'
						? { top: MUSIC_STAND_DESK + 2, bottom: 320, left: 30, right: 30 }
						: p.kind === 'drum'
							? { top: DRUM_HEAD / 2 + 2, bottom: DRUM_HEAD / 2 + 2, left: 2, right: 2 }
						: { bottom: p.kind === 'stage' ? 300 + hillDepth(p) : 2 },
			onEnterFrame: () => {
				p.hit++
				const m = p.mover
				if (!m) return
				// As the SWF: there for legTicks, back for legTicks, then a tick's rest
				let dx = 0
				let dy = 0
				if (m.count < m.legTicks) {
					dx = m.dx
					dy = m.dy
				} else if (m.count < m.legTicks * 2) {
					dx = -m.dx
					dy = -m.dy
				}
				m.count = m.count > m.legTicks * 2 - 1 ? 0 : m.count + 1
				p.x += dx
				p.y += dy
				if (player.platform === p) {
					player.x += dx
					player.y += dy
				}
				for (const e of enemies) {
					if (e.platform === p) {
						e.x += dx
						e.y += dy
					}
				}
			},
			draw: ({ ctx }) => drawPlatform(ctx, p),
		})
	}

	/**
	 * The drum, its top at its head's middle: a red shell with chrome lugs
	 * and hoops on little legs, its head seen from a little above. Just hit,
	 * the head gives in the middle and the shell jumps.
	 */
	function drawDrum(ctx: CanvasRenderingContext2D, p: Platform) {
		const w = Math.round(p.w)
		const cx = w / 2
		const R = w / 2
		const half = DRUM_HEAD / 2
		const hit = p.hit < 10 ? 1 - p.hit / 10 : 0
		const jolt = p.hit < 3 ? 1 : 0
		/** How far round the front of the head the shell's top is at column x. */
		const rim = (x: number) => half * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - cx) / R) ** 2))
		ctx.save()
		ctx.translate(0, -half + jolt)
		// Its legs, splayed out from under the shell, its feet on the ground's
		// top line as Blip's are
		ctx.fillStyle = art.INK
		const legTop = half + DRUM_SHELL - 2
		const floor = DRUM_HEAD + DRUM_SHELL + DRUM_LEGS - jolt
		art.drawLine(ctx, 7, legTop, 3, floor - 1, 2)
		art.drawLine(ctx, w - 8, legTop, w - 4, floor - 1, 2)
		ctx.fillRect(1, floor, 5, 1)
		ctx.fillRect(w - 6, floor, 5, 1)
		ctx.fillStyle = CHROME
		ctx.fillRect(2, floor - 1, 3, 1)
		ctx.fillRect(w - 5, floor - 1, 3, 1)
		// The shell, column by column: lit to the left of its middle, dark at its edges
		for (let x = 0; x < w; x++) {
			const top = Math.round(half + rim(x))
			const bottom = Math.round(half + DRUM_SHELL + rim(x))
			const t = (x + 0.5) / w
			const colour = t < 0.1 || t > 0.86 ? DRUM_RED_DARK : t > 0.2 && t < 0.34 ? DRUM_RED_LIGHT : DRUM_RED
			ctx.fillStyle = x === 0 || x === w - 1 ? art.INK : colour
			ctx.fillRect(x, top, 1, bottom - top)
			// Its bottom hoop, and the ink under it
			ctx.fillStyle = t < 0.25 ? CHROME : CHROME_DARK
			if (x > 0 && x < w - 1) ctx.fillRect(x, bottom - 3, 1, 2)
			ctx.fillStyle = art.INK
			ctx.fillRect(x, bottom - 1, 1, 1)
		}
		// Lugs round it, holding the hoops on
		for (const a of [-0.78, -0.42, 0, 0.42, 0.78]) {
			const lx = Math.round(cx + a * R) - 1
			const ly = Math.round(half + rim(lx) + DRUM_SHELL * 0.32)
			ctx.fillStyle = art.INK
			ctx.fillRect(lx - 1, ly - 1, 4, 9)
			ctx.fillStyle = a < -0.2 ? CHROME : CHROME_DARK
			ctx.fillRect(lx, ly, 2, 7)
			ctx.fillStyle = art.PAPER
			ctx.fillRect(lx, ly + 1, 1, 2)
		}
		// The head: ink round its hoop, chrome, and the skin inside, giving in the middle when hit
		for (let y = -1; y <= DRUM_HEAD + 1; y++) {
			for (let x = 0; x < w; x++) {
				const dx = x + 0.5 - cx
				const dy = y + 0.5 - half
				const at = (r: number, e: number) => (dx / r) ** 2 + (dy / e) ** 2
				let colour: string | null = null
				if (at(R - 2.5, half - 1.4) <= 1) {
					colour = hit > 0 && at((R - 2.5) * (0.35 + 0.3 * hit), (half - 1.4) * (0.35 + 0.3 * hit)) <= 1 ? DRUM_SKIN_SHADE : DRUM_SKIN
				} else if (at(R, half) <= 1) colour = dx < 0 ? CHROME : CHROME_DARK
				else if (at(R + 1, half + 1) <= 1) colour = art.INK
				if (colour) {
					ctx.fillStyle = colour
					ctx.fillRect(x, y, 1, 1)
				}
			}
		}
		ctx.restore()
	}

	function drawPlatform(ctx: CanvasRenderingContext2D, p: Platform) {
		const w = Math.round(p.w)
		const f = (c: string, x: number, y: number, fw: number, fh: number) => {
			ctx.fillStyle = c
			ctx.fillRect(x, y, fw, fh)
		}
		switch (p.kind) {
			case 'drum':
				drawDrum(ctx, p)
				break
			case 'stage':
				if (p.hills) {
					ctx.drawImage(drawHills(p), 0, 0)
					break
				}
				// A plain block down to the floor
				f(art.INK, 0, 0, w, 300)
				f(BLOCK, 1, 1, w - 2, 299)
				f(BLOCK_LIGHT, 1, 1, w - 2, 1)
				break
			case 'shelf':
				f(art.INK, 0, 0, w, 4)
				f(BLOCK_LIGHT, 1, 1, w - 2, 2)
				break
			case 'key': {
				// A bar, seen a little from above: its top going back behind
				// its front edge, where Blip stands, and its front below it.
				// A pin through the top near each end, front and back, where
				// the cord holds it. It dips and flashes as it's struck.
				const n = p.n ?? 1
				const back = Math.round(p.depth ?? 6)
				const down = p.hit < 8 ? 1 : 0
				const shade = XYLOPHONE_SHADES[8 - n]
				const struck = p.hit < 4
				const t = -back + down
				f(art.INK, 1, t - 1, w - 2, back + XYLOPHONE_THICK + 2)
				f(art.INK, 0, t, w, back + XYLOPHONE_THICK)
				f(struck ? art.PAPER : shade.top, 1, t, w - 2, back)
				f(struck ? art.PAPER : shade.edge, 1, down - 1, w - 2, 1)
				f(struck ? art.PAPER : shade.front, 1, down, w - 2, XYLOPHONE_THICK - 1)
				if (!struck) f(shade.dark, 1, down + XYLOPHONE_THICK - 2, w - 2, 1)
				const cx = Math.floor(w / 2)
				const pins = back >= 8 ? [t + 2, down - 4] : [t + Math.floor(back / 2) - 1]
				for (const y of pins) {
					f(shade.dark, cx - 1, y, 3, 2)
					f(XYLOPHONE_PIN_COLOUR, cx - 1, y, 2, 1)
				}
				break
			}
			case 'lift': {
				// A music stand: its ledge is what Blip stands on, and behind
				// it the desk with an open book of music on it. Under it, a
				// rod sliding out of a sleeve on a tripod, so it's always on
				// the floor however high the desk's gone.
				const mid = Math.round(w / 2)
				// From where the ledge is drawn, so the feet stay put as it moves
				const floor = (p.standFloor ?? MUSIC_STAND_FLOOR) - Math.round(p.y)
				const sleeve = floor - MUSIC_STAND_SLEEVE
				// The tripod: legs splayed from the bottom of the sleeve
				ctx.fillStyle = art.INK
				for (const spread of [-26, 26]) art.drawLine(ctx, mid, floor - 14, mid + spread, floor, 3)
				art.drawLine(ctx, mid, floor - 14, mid, floor, 3)
				ctx.fillStyle = STAND_METAL_LIGHT
				for (const spread of [-25, 25]) art.drawLine(ctx, mid, floor - 13, mid + spread, floor - 1, 1)
				// The rod, then the sleeve it slides into
				if (sleeve > 4) {
					f(art.INK, mid - 2, 4, 4, sleeve - 4)
					f(STAND_METAL_LIGHT, mid - 1, 4, 2, sleeve - 4)
				}
				const sleeveTop = Math.max(4, sleeve)
				f(art.INK, mid - 3, sleeveTop, 6, floor - 14 - sleeveTop)
				f(STAND_METAL, mid - 2, sleeveTop + 1, 4, floor - 16 - sleeveTop)
				f(STAND_METAL_LIGHT, mid - 2, sleeveTop + 1, 1, floor - 16 - sleeveTop)
				f(art.INK, mid - 4, sleeveTop, 8, 2)
				// The desk, a little narrower than the ledge, and the book on it
				const desk = { x: 4, y: -MUSIC_STAND_DESK, w: w - 8, h: MUSIC_STAND_DESK }
				f(art.INK, desk.x + 1, desk.y, desk.w - 2, desk.h)
				f(art.INK, desk.x, desk.y + 1, desk.w, desk.h - 1)
				f(STAND_METAL, desk.x + 1, desk.y + 1, desk.w - 2, desk.h - 1)
				const page = { y: desk.y + 4, h: desk.h - 7 }
				const half = Math.floor((desk.w - 10) / 2)
				for (const px of [desk.x + 4, desk.x + 6 + half]) {
					f(art.INK, px, page.y, half, page.h)
					f(art.PAPER, px + 1, page.y + 1, half - 2, page.h - 2)
					// Three staves, a few notes on each
					for (let row = 0; row < 3; row++) {
						const sy = page.y + 4 + row * 9
						for (let line = 0; line < 3; line++) f('#b9b2a4', px + 3, sy + line * 2, half - 6, 1)
						for (let note = 0; note < 4; note++) {
							const nx = px + 5 + note * Math.floor((half - 10) / 3)
							const ny = sy + ((note * 3 + row * 2 + (px > mid ? 1 : 0)) % 4) + 0
							f(art.INK, nx, ny, 2, 2)
							f(art.INK, nx + 1, ny - 3, 1, 3)
						}
					}
				}
				// The ledge
				f(art.INK, 0, 0, w, 5)
				f(STAND_METAL, 1, 1, w - 2, 3)
				f(STAND_METAL_LIGHT, 1, 1, w - 2, 1)
				break
			}
			case 'paper':
				f(art.INK, 0, 0, w, 5)
				f(art.PAPER, 1, 1, w - 2, 3)
				break
			case 'speaker':
				break
			case 'tower': {
				// A plain block like a stage's, with an underside
				const h = Math.round(p.depth ?? 5)
				f(art.INK, 0, 0, w, h)
				f(BLOCK, 1, 1, w - 2, h - 2)
				f(BLOCK_LIGHT, 1, 1, w - 2, 1)
				break
			}
		}
	}

	// --- Scenery -----------------------------------------------------------

	function background() {
		const scenery = backdrop(VIEW.w, VIEW.h)
		return createController({
			init: () => ({
				id: 'background',
				type: 'background',
				x: () => 0,
				y: () => 0,
				width: () => VIEW.w,
				height: () => VIEW.h,
				parallax: () => 0,
			}),
			draw: ({ ctx }) => {
				const day = clamp(camera.x / (LEVEL_WIDTH - VIEW.w), 0, 1)
				scenery.draw(ctx, camera.x, CAMERA_BOTTOM - camera.y, day)
			},
		})
	}

	/**
	 * Under the xylophone's bars: a wooden rail along under their fronts, a
	 * brass resonator tube hanging under each, long under the low notes and
	 * short under the high, and a crossed stand down into the pit.
	 */
	function xylophoneStand(keys: Platform[]) {
		const last = keys[keys.length - 1]
		const left = keys[0].x - 6
		const right = last.x + last.w + 6
		const top = Math.min(...keys.map((k) => k.y))
		const floor = wy(XYLOPHONE_FRAME.bottom)
		const a = { x: keys[0].x + keys[0].w / 2, y: keys[0].y + XYLOPHONE_THICK + 1 }
		const b = { x: last.x + last.w / 2, y: last.y + XYLOPHONE_THICK + 1 }
		const railAt = (x: number) => a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x)
		return createController({
			init: () => ({
				id: 'xylophone-stand',
				type: 'scenery',
				x: () => left,
				y: () => top,
				width: () => right - left,
				height: () => floor - top,
			}),
			draw: ({ ctx }) => {
				const f = (c: string, x: number, y: number, w: number, h: number) => {
					ctx.fillStyle = c
					ctx.fillRect(Math.round(x - left), Math.round(y - top), w, h)
				}
				const line = (c: string, x0: number, y0: number, x1: number, y1: number, t: number) => {
					ctx.fillStyle = c
					art.drawLine(ctx, Math.round(x0 - left), Math.round(y0 - top), Math.round(x1 - left), Math.round(y1 - top), t)
				}
				// The stand: two legs crossed, from under the rail's ends
				for (const [from, to] of [
					[left + 16, right - 46],
					[right - 16, left + 46],
				]) {
					line(art.INK, from - 1, railAt(from) + 3, to - 1, floor, 5)
					line(XYLOPHONE_WOOD, from, railAt(from) + 3, to, floor, 3)
				}
				// The tubes: brass, open at the top, a rounded end
				keys.forEach((k, i) => {
					const cx = Math.round(k.x + k.w / 2)
					const from = Math.round(railAt(cx)) + 3
					const length = XYLOPHONE_TUBE - i * XYLOPHONE_TUBE_LESS
					f(art.INK, cx - 5, from, 10, length)
					f(art.INK, cx - 4, from + length, 8, 1)
					f(XYLOPHONE_BRASS, cx - 4, from, 8, length)
					f(XYLOPHONE_BRASS_LIGHT, cx - 3, from + 1, 2, length - 2)
					f(XYLOPHONE_BRASS_DARK, cx + 2, from + 1, 2, length - 1)
					f(XYLOPHONE_BRASS_DARK, cx - 4, from + length - 1, 8, 1)
				})
				// The rail the bars sit on, sloping up with them
				for (let x = left; x < right; x++) {
					const y = Math.round(railAt(x))
					f(art.INK, x, y - 1, 1, 6)
					if (x > left && x < right - 1) {
						f(XYLOPHONE_WOOD, x, y, 1, 4)
						f(XYLOPHONE_WOOD_LIGHT, x, y, 1, 1)
					}
				}
			},
		})
	}

	// --- The slingshot ------------------------------------------------------
	// A big wooden Y at the end of the level. Jump up into its pouch (it
	// hangs above his head, so walking past does nothing) and it pulls back,
	// stretching its bands, and flings Blip up in a huge arc all the way back
	// to the start. Its bands twang back and wobble after.

	/** Which way out from the middle an arm is, at a height off the ground: none on the trunk, two across for every one up. */
	const armOut = (up: number) => Math.max(0, Math.floor((up - SLING_SPLIT) / 2))

	/**
	 * The frame, a Y, painted once: its wood worked out column by column on
	 * each row, a light left edge and a dark right on each limb, inked round,
	 * with the bands' wraps tied round the arms. Its top left is SLING_HALF
	 * left of the middle and a pixel above the tips.
	 */
	const slingFrame = (() => {
		const w = SLING_HALF * 2
		const h = SLING_FORK + 1
		const canvas = document.createElement('canvas')
		canvas.width = w
		canvas.height = h
		const g = canvas.getContext('2d')
		if (!g) throw new Error('No 2D canvas')
		// Each row's runs of wood, from the middle, as [from, to)
		const runs = (up: number): [number, number][] => {
			if (up < 1 || up > SLING_FORK) return []
			if (up <= 2) return [[-6 + up - 1, 6 - up + 1]]
			if (up <= SLING_SPLIT) return [[-4, 4]]
			const o = armOut(up)
			const cap = up === SLING_FORK ? 1 : 0
			const left: [number, number] = [-4 - o + cap, 3 - o - cap]
			const right: [number, number] = [-3 + o + cap, 4 + o - cap]
			return left[1] >= right[0] ? [[left[0], right[1]]] : [left, right]
		}
		const wood = (x: number, up: number) => runs(up).some(([a, b]) => x >= a && x < b)
		for (let row = 0; row < h; row++) {
			const up = SLING_FORK + 1 - row
			for (let x = -SLING_HALF; x < SLING_HALF; x++) {
				let c: string | undefined
				if (wood(x, up)) {
					const run = runs(up).find(([a, b]) => x >= a && x < b)!
					const tied = up <= SLING_FORK - SLING_TIE + 1 && up >= SLING_FORK - SLING_TIE && up > SLING_SPLIT
					c = tied ? (up === SLING_FORK - SLING_TIE ? SLING_BAND_DARK : SLING_BAND) : x === run[0] ? SLING_WOOD_LIGHT : x === run[1] - 1 ? SLING_WOOD_DARK : SLING_WOOD
					// A knot in the trunk
					if ((up === 22 || up === 23) && x === 1) c = SLING_WOOD_DARK
				} else if (wood(x - 1, up) || wood(x + 1, up) || wood(x, up - 1) || wood(x, up + 1)) {
					if (up >= 1) c = art.INK
				}
				if (!c) continue
				g.fillStyle = c
				g.fillRect(x + SLING_HALF, row, 1, 1)
			}
		}
		return canvas
	})()

	/** Where a slingshot's pouch is now, its middle: at rest, pulled back with Blip in it, or wobbling after. */
	function pouchAt(sling: Sling) {
		const rest = { x: sling.x, y: sling.ground - SLING_FORK + SLING_SAG }
		const s = player.sling
		if (s?.stage === 'load' && sling === slingIn) {
			const t = Math.min(1, s.age / SLING_LOAD)
			const pull = 1 - (1 - t) ** 3
			return { x: rest.x + SLING_PULL * pull, y: rest.y + 6 * pull }
		}
		const wobble = Math.cos(sling.fired * 0.7) * Math.exp(-sling.fired * 0.12)
		return { x: rest.x - SLING_PULL * 0.6 * wobble, y: rest.y - 4 * wobble }
	}

	function slingshot(sling: Sling, i: number) {
		return createController({
			init: () => ({
				id: `slingshot-${i}`,
				type: 'zipline',
				x: () => sling.x - SLING_HALF - 4,
				y: () => sling.ground - SLING_FORK - 6,
				width: () => SLING_HALF * 2 + 12 + SLING_PULL,
				height: () => SLING_FORK + 8,
			}),
			drawReach: 20,
			onEnterFrame: () => {
				sling.fired++
				if (!sling.ground) {
					const under = platforms.filter((p) => (p.kind === 'stage' || p.kind === 'tower' || p.kind === 'shelf') && sling.x >= p.x && sling.x <= p.x + p.w)
					sling.ground = under.length ? Math.round(Math.min(...under.map((p) => topAt(p, sling.x)))) : wy(300)
				}
				// Jump (or fall) into the pouch: in he goes. Only in the air,
				// so walking past under it never sets it off.
				if (player.sling || player.zip || player.platform) return
				const pouch = pouchAt(sling)
				if (Math.abs(player.x - pouch.x) < 12 && player.y > pouch.y - 4 && player.y - BODY_H < pouch.y + 5) {
					slingIn = sling
					player.sling = { stage: 'load', age: 0, from: { x: player.x, y: player.y }, to: { x: 0, y: 0 } }
					player.vx = 0
					player.vy = 0
					player.platform = null
					player.stomping = false
					player.pose = 'stand'
					player.facing = -1
				}
			},
			draw: ({ ctx }) => {
				const ox = Math.round(sling.x) - SLING_HALF - 4
				const oy = sling.ground - SLING_FORK - 6
				const band = (x0: number, y0: number, x1: number, y1: number) => {
					const a = [Math.round(x0 - ox), Math.round(y0 - oy)] as const
					const b = [Math.round(x1 - ox), Math.round(y1 - oy)] as const
					ctx.fillStyle = SLING_BAND_DARK
					art.drawLine(ctx, a[0], a[1] + 1, b[0], b[1] + 1, 1)
					ctx.fillStyle = SLING_BAND
					art.drawLine(ctx, a[0], a[1], b[0], b[1], 1)
				}
				const g = sling.ground
				// The bands are tied round the inside of each arm
				const tieUp = SLING_FORK - SLING_TIE
				const tieOut = armOut(tieUp) + 4
				const ties = [sling.x - tieOut, sling.x + tieOut]
				const pouch = pouchAt(sling)
				const cupW = SLING_CUP[0].length
				const ends = [pouch.x - cupW / 2 + 1, pouch.x + cupW / 2 - 1]
				// The back band, behind the frame
				band(ties[1], g - tieUp, ends[1], pouch.y - 1)
				// The frame
				ctx.drawImage(slingFrame, 4, 6 - 1)
				// The pouch, and the front band over it
				const cx = Math.round(pouch.x - cupW / 2 - ox)
				const cy = Math.round(pouch.y - 2 - oy)
				const cupColours: Record<string, string> = { '#': art.INK, p: SLING_POUCH, l: SLING_POUCH_LIGHT, d: SLING_WOOD_DARK }
				SLING_CUP.forEach((row, y) =>
					[...row].forEach((c, x) => {
						if (c === '.') return
						ctx.fillStyle = cupColours[c]
						ctx.fillRect(cx + x, cy + y, 1, 1)
					}),
				)
				band(ties[0], g - tieUp, ends[0], pouch.y - 1)
			},
		})
	}

	/** In the slingshot: pulled back with it, then flying home in a high arc. */
	function flySling() {
		const s = player.sling
		if (!s) return
		s.age++
		player.facing = -1
		if (s.stage === 'load') {
			// Held in the pouch by his middle, pulled back with it
			const pouch = pouchAt(slingIn)
			const x = pouch.x
			const y = pouch.y + 16
			player.vx = x - player.x
			player.vy = y - player.y
			player.x = x
			player.y = y
			if (s.age >= SLING_LOAD) {
				// Let go: twang
				s.stage = 'fly'
				s.age = 0
				s.from = { x: player.x, y: player.y }
				// Down on the ground just short of the start, to skid onto it
				const startX = wx(PLAYER_START.x)
				const toX = startX + SLING_SKID * Math.sign(player.x - startX)
				s.to = { x: toX, y: standingAt(toX) }
				slingIn.fired = 0
				music.playNote('pluck', 'A2', 0.25, 0.4)
				music.playNote('bass', 'E2', 0.12, 0.25)
				popup('wheee!', player.x, player.y - 50, art.GOLD_LIGHT)
				player.leanSpeed += 2
			}
			return
		}
		// Up fast and away over everything, a long way down to the start.
		// Across, it slows as it goes, so he comes down going no faster than
		// a run: part of the way at a steady speed, the rest easing out
		const t = Math.min(1, s.age / SLING_FLIGHT)
		const across = s.to.x - s.from.x
		const steady = clamp((SLING_ARRIVE * SLING_FLIGHT) / Math.abs(across), 0, 1)
		const eased = steady * t + (1 - steady) * (1 - (1 - t) ** 2)
		const x = s.from.x + across * eased
		const y = s.from.y + (s.to.y - s.from.y) * t - SLING_HEIGHT * Math.sin(Math.PI * t ** 0.6)
		player.vx = x - player.x
		player.vy = y - player.y
		player.x = x
		player.y = y
		if (t >= 1) {
			// Home, a pixel over the ground: he lands going as he was, and
			// skids to a stop
			player.sling = null
			player.y = y - 1
			player.jumps = 1
		}
	}

	/**
	 * The speaker stack under the shelf: two cabinets, one on the other, in
	 * black tolex with steel corners. The top one has a horn tweeter and a
	 * woofer, the bottom one two bigger woofers, a badge and a bass port.
	 * The cabinets are drawn once; the cones each paint, punching out on
	 * the kicks, snares and bass notes and easing back, and the tweeter's
	 * throat glows on the hats.
	 */
	function speakerStack() {
		const x = wx(SPEAKER.left)
		const y = wy(SPEAKER.top)
		const w = wx(SPEAKER.right) - x
		const h = wy(SPEAKER.bottom) - y
		const mid = w / 2
		const SPLIT = 56
		const woofers = [
			{ cy: 38, r: 15 },
			{ cy: SPLIT + 23, r: 18 },
			{ cy: SPLIT + 69, r: 18 },
		]
		const horn = { y: 6, w: 30, h: 14 }
		const TOLEX = '#26262a'
		const STEEL = '#a7a9b0'
		const BASKET = '#6f7076'
		const cabinet = document.createElement('canvas')
		cabinet.width = w
		cabinet.height = h
		const g = cabinet.getContext('2d')
		if (g) {
			const f = (colour: string, x: number, y: number, w: number, h: number) => {
				g.fillStyle = colour
				g.fillRect(x, y, w, h)
			}
			const disc = (cx: number, cy: number, r: number, colour: string) => {
				g.fillStyle = colour
				art.drawDisc(g, cx, cy, r)
			}
			f(art.INK, 0, 0, w, h)
			// Each cabinet: tolex with a fine grain, a lit top edge, steel corners
			for (const [top, bottom] of [
				[0, SPLIT],
				[SPLIT + 1, h],
			]) {
				f(TOLEX, 1, top + 1, w - 2, bottom - top - 2)
				g.fillStyle = '#2f2f34'
				for (let yy = top + 1; yy < bottom - 1; yy++)
					for (let xx = 1; xx < w - 1; xx++) if ((xx * 7 + yy * 13) % 11 === 0) g.fillRect(xx, yy, 1, 1)
				f('#3b3b41', 1, top + 1, w - 2, 1)
				for (const [cx, cy, sx, sy] of [
					[1, top + 1, 1, 1],
					[w - 2, top + 1, -1, 1],
					[1, bottom - 2, 1, -1],
					[w - 2, bottom - 2, -1, -1],
				]) {
					f(STEEL, sx > 0 ? cx : cx - 3, cy, 4, 1)
					f(STEEL, cx, sy > 0 ? cy : cy - 3, 1, 4)
					f('#d8dade', cx, cy, 1, 1)
				}
			}
			// The horn: a flared mouth narrowing to a slit
			const hx = Math.round(mid - horn.w / 2)
			f(art.INK, hx, horn.y, horn.w, horn.h)
			f('#55565c', hx + 1, horn.y + 1, horn.w - 2, horn.h - 2)
			f('#45464c', hx + 4, horn.y + 3, horn.w - 8, horn.h - 6)
			f('#36373c', hx + 8, horn.y + 5, horn.w - 16, horn.h - 10)
			for (const [sx, sy] of [
				[hx + 1, horn.y + 1],
				[hx + horn.w - 2, horn.y + 1],
				[hx + 1, horn.y + horn.h - 2],
				[hx + horn.w - 2, horn.y + horn.h - 2],
			])
				f(STEEL, sx, sy, 1, 1)
			// Each woofer's frame: an inked ring of metal, four screws
			for (const { cy, r } of woofers) {
				disc(mid, cy, r + 1, art.INK)
				disc(mid, cy, r, BASKET)
				disc(mid, cy, r - 1, '#5a5b61')
				for (const a of [0.25, 0.75, 1.25, 1.75]) f(STEEL, Math.round(mid + Math.cos(a * Math.PI) * (r - 0.5)), Math.round(cy + Math.sin(a * Math.PI) * (r - 0.5)), 1, 1)
			}
			// A badge, and the bass port's slot at the bottom
			f(art.INK, mid - 8, SPLIT + 44, 16, 5)
			f(STEEL, mid - 7, SPLIT + 45, 14, 3)
			for (let i = 0; i < 4; i++) f('#55565c', mid - 5 + i * 3, SPLIT + 46, 2, 1)
			f(art.INK, mid - 12, h - 9, 24, 5)
			f('#0c0c0e', mid - 11, h - 8, 22, 3)
		}
		// The parts that push the woofers, and that light the tweeter
		const thumps = (hit: music.Hit) => (hit.part === 'drums' ? hit.voice === 'kick' || hit.voice === 'snare' || hit.voice === 'clap' : hit.part === 'bass')
		const ticks = (hit: music.Hit) => hit.part === 'drums' && (hit.voice === 'hat' || hit.voice === 'openHat')
		/** How far out a cone is, 0 to 1: right out on a hit, easing back over half a beat. */
		const push = (since: number) => (since < 0.5 ? (1 - since / 0.5) ** 2 : 0)
		return createController({
			init: () => ({
				id: 'speaker-stack',
				type: 'scenery',
				x: () => x,
				y: () => y,
				width: () => w,
				height: () => h,
			}),
			draw: ({ ctx }) => {
				ctx.drawImage(cabinet, 0, 0)
				const out = push(music.groove(1, 0, thumps).since)
				const glow = push(music.groove(1, 0, ticks).since)
				const disc = (cx: number, cy: number, r: number, colour: string) => {
					ctx.fillStyle = colour
					art.drawDisc(ctx, cx, cy, r)
				}
				for (const { cy, r } of woofers) {
					// The rubber surround, then the cone: pushed out, it's bigger
					// and catches the light, its dust cap swelling
					const e = out * (r > 16 ? 2 : 1.5)
					disc(mid, cy, r - 2, '#151517')
					disc(mid, cy, r - 3.5 + e, e > 0.4 ? '#414147' : '#38383d')
					disc(mid - 1 - e, cy - 1 - e, r * 0.55 + e * 1.5, e > 0.4 ? '#4b4b52' : '#404046')
					disc(mid, cy, r * 0.42 + e, '#3a3a40')
					disc(mid, cy, r * 0.28 + e * 1.5, '#5d5e65')
					disc(mid - 1 - Math.round(e), cy - 1 - Math.round(e), 1.4 + e, '#8a8b93')
				}
				// The tweeter's throat, glowing on the hats
				if (glow > 0.05) {
					ctx.globalAlpha = glow
					ctx.fillStyle = '#6a6b73'
					ctx.fillRect(Math.round(mid - horn.w / 2) + 8, horn.y + 5, horn.w - 16, horn.h - 10)
					ctx.globalAlpha = 1
				}
			},
		})
	}

	// --- Helper signs --------------------------------------------------------
	// Little pictures that show what to do where: a signpost by the first
	// zipline, a poster on the wall behind the wall-jump climb.

	const SIGN_WOOD = '#a8703a'
	const SIGN_POST = '#7a4e26'
	const SIGN_PANEL = '#f6efdc'
	const SIGN_FADED = '#9a8e7c'

	/** The top of the highest solid ground at x, for things standing there. */
	/**
	 * How far down from where Blip's stood the ground is near him, the most
	 * of where the camera looks: under him, ahead and a little behind. Only
	 * what's below his feet; over a pit, with nothing under, as far down as
	 * the lowest floor, so it shows the drop.
	 */
	function dropNear() {
		let most = 0
		for (const d of CAMERA_LOOK.probes) {
			const x = player.x + d * player.facing
			let below = Infinity
			for (const p of platforms) {
				if (p.mover || x < p.x || x > p.x + p.w) continue
				const top = topAt(p, x)
				if (top > player.y + 4 && top < below) below = top
			}
			if (below === Infinity) below = wy(300)
			most = Math.max(most, below - player.y)
		}
		return most
	}

	function standingAt(x: number) {
		const tops = platforms.filter((p) => !p.mover && x >= p.x && x <= p.x + p.w).map((p) => topAt(p, x))
		return tops.length ? Math.min(...tops) : wy(300)
	}

	/**
	 * A sign, its top left at (x, y), `w` by `h`, painted by `paint` at that
	 * size; `onWall` hangs it on the front of a wall, over the platforms.
	 */
	function sign(
		id: string,
		x: number,
		y: number,
		w: number,
		h: number,
		paint: (ctx: CanvasRenderingContext2D) => void,
		onWall = false,
	) {
		return createController({
			init: () => ({
				id,
				type: onWall ? 'sign' : 'scenery',
				x: () => x,
				y: () => y,
				width: () => w,
				height: () => h,
			}),
			draw: ({ ctx }) => paint(ctx),
		})
	}

	/** A little Blip for a sign: a round body, his stem up from its back, a flag off its top. */
	function tinyBlip(ctx: CanvasRenderingContext2D, x: number, y: number, flagOut: number) {
		ctx.fillStyle = art.INK
		art.drawDisc(ctx, x, y, 3.2)
		ctx.fillRect(x + 1, y - 8, 1, 7)
		ctx.fillRect(x + 2, y - 8, 1, 1)
		ctx.fillRect(x + 2 + (flagOut > 0 ? 0 : -1), y - 7, 2, 1)
		ctx.fillStyle = art.PAPER
		ctx.fillRect(x - 2, y - 1, 1, 1)
	}

	/** A sign's board, `w` by `h`: ink, a wooden frame, a pale panel inside it. */
	function signBoard(ctx: CanvasRenderingContext2D, w: number, h: number) {
		ctx.fillStyle = art.INK
		ctx.fillRect(1, 0, w - 2, h)
		ctx.fillRect(0, 1, w, h - 2)
		ctx.fillStyle = SIGN_WOOD
		ctx.fillRect(1, 1, w - 2, h - 2)
		// A lighter edge along the top and left of the wood, a darker one along the bottom and right
		ctx.fillStyle = '#c48a4e'
		ctx.fillRect(1, 1, w - 2, 1)
		ctx.fillRect(1, 1, 1, h - 2)
		ctx.fillStyle = SIGN_POST
		ctx.fillRect(1, h - 2, w - 2, 1)
		ctx.fillRect(w - 2, 1, 1, h - 2)
		ctx.fillStyle = art.INK
		ctx.fillRect(3, 3, w - 6, h - 6)
		ctx.fillStyle = SIGN_PANEL
		ctx.fillRect(4, 4, w - 8, h - 8)
	}

	/** A signpost standing on the ground at x: jump up to the wire, hook on by your flag, and down it you go. */
	function zipSign(x: number) {
		const W = 40
		const H = 52
		const ground = standingAt(x)
		return sign('zip-sign', x - W / 2, ground - H, W, H, (ctx) => {
			// The post, into the ground
			ctx.fillStyle = art.INK
			ctx.fillRect(17, 26, 6, H - 26)
			ctx.fillStyle = SIGN_POST
			ctx.fillRect(18, 27, 4, H - 27)
			signBoard(ctx, W, 30)
			// The wire, high on the left, and the post it's tied to
			ctx.fillStyle = art.INK
			ctx.fillRect(6, 6, 1, 18)
			art.drawLine(ctx, 7, 7, 34, 20, 1)
			// Blip hooked on it, out in front of a dotted jump up to it
			tinyBlip(ctx, 18, 20, 1)
			ctx.fillStyle = SIGN_FADED
			for (let y = 15; y <= 24; y += 2) ctx.fillRect(11, y, 1, 1)
			ctx.fillRect(10, 15, 3, 1)
			ctx.fillRect(9, 16, 1, 1)
			ctx.fillRect(13, 16, 1, 1)
			// And down the wire, quick
			ctx.fillStyle = art.RED
			for (const cx of [25, 29]) {
				const cy = Math.round(7 + ((cx - 7) * 13) / 27) + 3
				ctx.fillRect(cx, cy - 2, 1, 1)
				ctx.fillRect(cx + 1, cy - 1, 1, 1)
				ctx.fillRect(cx + 2, cy, 1, 1)
				ctx.fillRect(cx + 1, cy + 1, 1, 1)
				ctx.fillRect(cx, cy + 2, 1, 1)
			}
		})
	}

	/** A keycap on a sign, its top left at (x, y), 9 by 9, with an arrow on it, up or down. */
	function signKey(ctx: CanvasRenderingContext2D, x: number, y: number, down: boolean) {
		const ARROW = ['..#..', '.###.', '#####', '..#..', '..#..']
		ctx.fillStyle = art.INK
		ctx.fillRect(x + 1, y, 7, 9)
		ctx.fillRect(x, y + 1, 9, 7)
		ctx.fillStyle = art.PAPER
		ctx.fillRect(x + 1, y + 1, 7, 6)
		ctx.fillStyle = SIGN_FADED
		ctx.fillRect(x + 1, y + 7, 7, 1)
		ctx.fillStyle = art.INK
		ARROW.forEach((row, r) => {
			for (let c = 0; c < 5; c++) if (row[c] === '#') ctx.fillRect(x + 2 + c, y + 2 + (down ? 4 - r : r), 1, 1)
		})
	}

	/**
	 * A signpost standing on the ground at x, before the gap too wide to
	 * jump once: Blip jumping off one ledge, jumping again at the top of
	 * it (a red kick under him), and over onto the other; and under it,
	 * the keys: up to jump, up again in the air.
	 */
	function doubleJumpSign(x: number) {
		const W = 68
		const BOARD = 44
		const H = BOARD + 20
		const ground = standingAt(x)
		return sign('double-jump-sign', x - W / 2, ground - H, W, H, (ctx) => {
			const f = (colour: string, x: number, y: number, w: number, h: number) => {
				ctx.fillStyle = colour
				ctx.fillRect(x, y, w, h)
			}
			const dots = (points: number[][]) => {
				ctx.fillStyle = SIGN_FADED
				for (const [dx, dy] of points) ctx.fillRect(dx, dy, 1, 1)
			}
			// The post, into the ground
			f(art.INK, W / 2 - 3, BOARD - 4, 6, H - BOARD + 4)
			f(SIGN_POST, W / 2 - 2, BOARD - 3, 4, H - BOARD + 3)
			signBoard(ctx, W, BOARD)
			// Two ledges with a gap between them
			for (const lx of [4, 49]) {
				f(art.INK, lx, 24, 15, 6)
				f(BLOCK, lx, 25, 15, 5)
				f(BLOCK_LIGHT, lx, 25, 15, 1)
			}
			// Blip on the near one; up he goes...
			tinyBlip(ctx, 9, 20, 1)
			dots([
				[13, 15],
				[15, 13],
				[17, 12],
				[19, 12],
			])
			// ...and at the top, jumping again off nothing, a red kick under him...
			tinyBlip(ctx, 24, 12, 1)
			f(art.RED, 21, 18, 1, 1)
			f(art.RED, 22, 19, 1, 1)
			f(art.RED, 24, 18, 1, 2)
			f(art.RED, 26, 19, 1, 1)
			f(art.RED, 27, 18, 1, 1)
			// ...on up and over, down onto the far one
			dots([
				[29, 8],
				[31, 6],
				[33, 5],
				[35, 5],
				[37, 6],
				[39, 7],
				[41, 9],
				[43, 12],
				[45, 15],
				[47, 18],
			])
			// The keys: up, jump; up again, in the air
			signKey(ctx, 5, 31, false)
			art.drawText(ctx, 'JUMP', 16, 33, art.INK, 1, false)
			signKey(ctx, 34, 31, false)
			art.drawText(ctx, 'AGAIN', 45, 33, art.RED, 1, false)
		})
	}

	/**
	 * A signpost standing on the ground at x, by the drum, for someone who's
	 * never stomped: Blip jumping, then slamming down onto a drum, and off
	 * it, high, up onto a riser; and under it, the keys: up to jump, then
	 * down in the air to stomp.
	 */
	function drumSign(x: number) {
		const W = 72
		const BOARD = 48
		const H = BOARD + 22
		const ground = standingAt(x)
		return sign('drum-sign', x - W / 2, ground - H, W, H, (ctx) => {
			const f = (colour: string, x: number, y: number, w: number, h: number) => {
				ctx.fillStyle = colour
				ctx.fillRect(x, y, w, h)
			}
			const dots = (points: number[][]) => {
				ctx.fillStyle = SIGN_FADED
				for (const [dx, dy] of points) ctx.fillRect(dx, dy, 1, 1)
			}
			// The post, into the ground
			f(art.INK, W / 2 - 3, BOARD - 4, 6, H - BOARD + 4)
			f(SIGN_POST, W / 2 - 2, BOARD - 3, 4, H - BOARD + 3)
			signBoard(ctx, W, BOARD)
			// The ground in the picture
			f(SIGN_FADED, 5, 31, W - 10, 1)
			// Blip jumping up off the ground...
			tinyBlip(ctx, 9, 27, 1)
			dots([
				[12, 22],
				[13, 19],
				[15, 16],
				[17, 13],
				[19, 11],
				[21, 9],
			])
			// ...then slammed down onto the drum, a red arrow down under him
			tinyBlip(ctx, 28, 11, 1)
			f(art.RED, 27, 15, 2, 4)
			f(art.RED, 25, 19, 6, 1)
			f(art.RED, 26, 20, 4, 1)
			f(art.RED, 27, 21, 2, 1)
			f(art.INK, 21, 23, 16, 8)
			f(DRUM_SKIN, 22, 24, 14, 1)
			f(CHROME, 22, 25, 14, 1)
			f(DRUM_RED, 22, 26, 14, 5)
			f(DRUM_RED_LIGHT, 23, 26, 1, 5)
			f(CHROME_DARK, 28, 27, 1, 3)
			// ...and off it, high, up onto the riser
			dots([
				[38, 20],
				[39, 17],
				[40, 14],
				[42, 11],
				[44, 9],
				[46, 7],
				[48, 6],
			])
			// The riser: its deck, on a truss leg braced in a zigzag
			f(art.INK, 49, 8, 15, 2)
			f(art.INK, 52, 10, 1, 21)
			f(art.INK, 59, 10, 1, 21)
			ctx.fillStyle = CHROME_DARK
			for (let i = 0, y = 11; y + 4 <= 30; i++, y += 4) art.drawLine(ctx, i % 2 ? 58 : 53, y, i % 2 ? 53 : 58, y + 4, 1)
			// The keys: up, jump; down, stomp
			signKey(ctx, 5, 33, false)
			art.drawText(ctx, 'JUMP', 16, 35, art.INK, 1, false)
			signKey(ctx, 35, 33, true)
			art.drawText(ctx, 'STOMP', 46, 35, art.RED, 1, false)
		})
	}

	/**
	 * A signpost standing on the ground at x, before the gap the flying cup
	 * hovers over: Blip jumping off one ledge, landing on the cup's head (red
	 * marks where he hits it), and bouncing off it over onto the other; and
	 * under it, the keys: up to jump, onto the cup.
	 */
	function cupSign(x: number) {
		const W = 68
		const BOARD = 44
		const H = BOARD + 20
		const ground = standingAt(x)
		return sign('cup-sign', x - W / 2, ground - H, W, H, (ctx) => {
			const f = (colour: string, x: number, y: number, w: number, h: number) => {
				ctx.fillStyle = colour
				ctx.fillRect(x, y, w, h)
			}
			const dots = (points: number[][]) => {
				ctx.fillStyle = SIGN_FADED
				for (const [dx, dy] of points) ctx.fillRect(dx, dy, 1, 1)
			}
			// The post, into the ground
			f(art.INK, W / 2 - 3, BOARD - 4, 6, H - BOARD + 4)
			f(SIGN_POST, W / 2 - 2, BOARD - 3, 4, H - BOARD + 3)
			signBoard(ctx, W, BOARD)
			// Two ledges with a wide gap between them
			for (const lx of [4, 49]) {
				f(art.INK, lx, 24, 15, 6)
				f(BLOCK, lx, 25, 15, 5)
				f(BLOCK_LIGHT, lx, 25, 15, 1)
			}
			// The cup hovering over the gap: its wings, its mug with a red
			// band, coffee in the top, and two cross little eyes
			f(art.INK, 30, 17, 7, 6)
			f(art.CUP_CHINA, 31, 18, 5, 4)
			f(art.CUP_COFFEE, 31, 18, 5, 1)
			f(art.CUP_BAND, 31, 21, 5, 1)
			f(art.INK, 32, 19, 1, 1)
			f(art.INK, 34, 19, 1, 1)
			for (const [wx, wy] of [
				[29, 18],
				[28, 17],
				[27, 17],
				[37, 18],
				[38, 17],
				[39, 17],
			])
				f(art.INK, wx, wy, 1, 1)
			// Blip jumping off the near ledge...
			tinyBlip(ctx, 9, 20, 1)
			dots([
				[13, 15],
				[15, 12],
				[18, 10],
				[21, 9],
				[24, 9],
				[27, 10],
			])
			// ...down on the cup's head, red marks either side where he hits...
			tinyBlip(ctx, 33, 13, 1)
			f(art.RED, 28, 14, 1, 1)
			f(art.RED, 27, 13, 1, 1)
			f(art.RED, 26, 12, 1, 1)
			f(art.RED, 38, 14, 1, 1)
			f(art.RED, 39, 13, 1, 1)
			f(art.RED, 40, 12, 1, 1)
			// ...and bounced off it, up and over onto the far one
			dots([
				[38, 8],
				[40, 6],
				[42, 5],
				[44, 5],
				[46, 6],
				[48, 8],
				[50, 11],
				[52, 14],
				[54, 18],
			])
			// The keys: up, jump; on the cup
			signKey(ctx, 5, 31, false)
			art.drawText(ctx, 'JUMP', 16, 33, art.INK, 1, false)
			art.drawText(ctx, 'ON CUP', 37, 33, art.RED, 1, false)
		})
	}

	/**
	 * The riser at the end: a deck on truss legs, from its plank (the
	 * platform, drawn over this) down to the floor, drawn once. Not solid:
	 * Blip goes in front of the legs, and up through the deck from under it.
	 */
	function riser(p: Platform) {
		const x = Math.round(p.x)
		const y = Math.round(p.y)
		const w = Math.round(p.w)
		const floor = Math.round(Math.max(...platforms.filter((q) => q.kind === 'stage' && x + w / 2 >= q.x && x + w / 2 <= q.x + q.w).map((q) => topAt(q, x + w / 2))))
		const h = floor - y
		const SKIRT = 12
		const canvas = document.createElement('canvas')
		canvas.width = w
		canvas.height = h
		const g = canvas.getContext('2d')
		if (g) {
			const f = (colour: string, x: number, y: number, w: number, h: number) => {
				g.fillStyle = colour
				g.fillRect(x, y, w, h)
			}
			// The legs: two chrome rails each, braced in a zigzag, on a foot plate
			const LEG = 12
			const legs = Math.max(2, Math.round(w / 110) + 1)
			for (let i = 0; i < legs; i++) {
				const lx = Math.round(6 + ((w - 12 - LEG) * i) / (legs - 1))
				for (const rx of [lx, lx + LEG - 3]) {
					f(art.INK, rx, SKIRT, 3, h - SKIRT)
					f(CHROME, rx + 1, SKIRT, 1, h - SKIRT - 1)
				}
				g.fillStyle = art.INK
				for (let by = SKIRT + 2, i = 0; by + 10 < h - 2; by += 10, i++) {
					const a = i % 2 ? lx + 2 : lx + LEG - 3
					const b = i % 2 ? lx + LEG - 3 : lx + 2
					art.drawLine(g, a, by, b, by + 10, 1)
				}
				f(art.INK, lx - 2, h - 2, LEG + 4, 2)
				f(CHROME_DARK, lx - 1, h - 2, LEG + 2, 1)
			}
			// The deck's front, under its plank: a dark skirt
			f(art.INK, 0, 3, w, SKIRT - 2)
			f(BLOCK, 1, 4, w - 2, SKIRT - 4)
			f(BLOCK_LIGHT, 1, 4, w - 2, 1)
		}
		return createController({
			init: () => ({ id: 'riser', type: 'scenery', x: () => x, y: () => y, width: () => w, height: () => h }),
			draw: ({ ctx }) => ctx.drawImage(canvas, 0, 0),
		})
	}

	/**
	 * A framed sign hung on the face of the wall at the foot of the climb,
	 * its left edge at x, its foot `lift` over the floor: two walls, and Blip
	 * zigzagging up between them, a jump off each.
	 */
	function wallJumpPoster(x: number, lift: number) {
		// The picture, and the frame round it
		const W = 44
		const H = 66
		const FRAME = 3
		// The floor out in front of the wall it's on
		const floor = standingAt(x - 20)
		const paint = (ctx: CanvasRenderingContext2D) => {
			signBoard(ctx, W + FRAME * 2, H + FRAME * 2)
			ctx.save()
			ctx.translate(FRAME, FRAME)
			paintPicture(ctx)
			ctx.restore()
		}
		return sign('wall-jump-sign', x, floor - lift - H - FRAME * 2, W + FRAME * 2, H + FRAME * 2, paint, true)
		function paintPicture(ctx: CanvasRenderingContext2D) {
			// The two walls
			ctx.fillStyle = art.INK
			ctx.fillRect(5, 8, 6, H - 14)
			ctx.fillRect(W - 11, 8, 6, H - 14)
			ctx.fillStyle = BLOCK
			ctx.fillRect(6, 9, 4, H - 16)
			ctx.fillRect(W - 10, 9, 4, H - 16)
			// The path: up off one wall, across to the other, and up again
			const path: [number, number][] = [
				[22, 54],
				[12, 46],
				[W - 13, 35],
				[12, 24],
				[W - 13, 13],
				[W - 22, 7],
			]
			ctx.fillStyle = SIGN_FADED
			for (let i = 0; i < path.length - 1; i++) {
				const [x0, y0] = path[i]
				const [x1, y1] = path[i + 1]
				const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
				for (let k = 0; k <= steps; k += 3) {
					ctx.fillRect(Math.round(x0 + ((x1 - x0) * k) / steps), Math.round(y0 + ((y1 - y0) * k) / steps), 1, 1)
				}
			}
			// Off each wall, a jump: a burst where he kicks off, and the key
			for (const [bx, by] of path.slice(1, 5)) {
				const side = bx < W / 2 ? 1 : -1
				ctx.fillStyle = art.GOLD
				ctx.fillRect(bx - side, by - 2, 1, 1)
				ctx.fillRect(bx - side, by + 2, 1, 1)
				ctx.fillRect(bx - side * 2, by, 1, 1)
				art.drawText(ctx, '^', bx + side * 3 - (side < 0 ? 2 : 0), by - 2, art.GOLD_LIGHT)
			}
			// Out the top
			ctx.fillStyle = art.INK
			const [tx, ty] = path[path.length - 1]
			ctx.fillRect(tx - 1, ty, 3, 1)
			ctx.fillRect(tx, ty - 1, 1, 1)
			// Blip at the foot of it
			tinyBlip(ctx, 22, 57, 1)
		}
	}

	// --- Score -------------------------------------------------------------

	function popup(text: string, x: number, y: number, colour = art.PAPER) {
		const id = `popup-${popupCount++}`
		const w = art.textWidth(text)
		let age = 0
		scene.addController(
			createController({
				init: () => ({
					id,
					type: 'popup',
					x: () => Math.round(x - w / 2),
					y: () => Math.round(y - 12 - age / 4),
					width: () => w,
					height: () => 5,
				}),
				drawReach: 1,
				onEnterFrame: ({ $scene }) => {
					age++
					if (age > 50) $scene.removeController(id)
				},
				draw: ({ ctx }) => {
					if (age > 40 && age % 4 < 2) return
					art.drawText(ctx, text, 0, 0, colour)
				},
			}),
		)
	}

	function addScore(points: number, x: number, y: number) {
		score += points
		popup(`+${points}`, x, y)
	}

	/** A puff of dust round x; or, given `out`, spreading out from x that way only: off a wall, not over it. */
	function dust(x: number, y: number, out?: -1 | 1) {
		const id = `puff-${popupCount++}`
		const left = out === undefined ? x - 8 : out > 0 ? x : x - 16
		scene.addController(
			createController({
				frames: PUFF,
				init: () => ({
					id,
					type: 'puff',
					x: () => Math.round(left),
					y: () => Math.round(y - 5),
					width: () => 16,
					height: () => 5,
					state: () => 'play' as const,
					frameInterval: () => 70,
				}),
				onEnterFrame: ({ $age, $scene }) => {
					if ($age > 16) $scene.removeController(id)
				},
			}),
		)
	}

	/** Bits flying about the world: chips from a stomp, sparks off a zipline. */
	interface Bit {
		x: number
		y: number
		vx: number
		vy: number
		life: number
		colour: string
		/** The ground it bounces off, if any. */
		floor?: number
	}
	let bits: Bit[] = []
	/** Rings bursting out from something done on the beat. */
	let rings: { x: number; y: number; age: number; size: number }[] = []
	const RING_LIFE = 16
	/** A shockwave running out along the ground both ways from a stomp, following its hills. */
	let waves: { x: number; ground: Platform; age: number; reach: number }[] = []
	const WAVE_LIFE = 26
	/**
	 * Little music notes, in the parts' colours: streaming out behind Blip
	 * when he's going really fast, bursting off the drum. They float, slow,
	 * and fade.
	 */
	let notes: { x: number; y: number; vx: number; vy: number; age: number; life: number; shape: number; colour: string }[] = []
	/** The notes' shapes, a row of pixels at a time: a quaver, a pair joined, a crotchet. */
	const NOTE_SHAPES = [
		['.X..', '.XX.', '.X.X', '.X..', 'XX..', 'XX..'],
		['.XXXX', '.X..X', '.X..X', 'XX.XX', 'XX.XX'],
		['.X', '.X', '.X', 'XX', 'XX'],
	]
	const NOTE_COLOURS = Object.values(art.PART_COLOUR)

	function addNote(x: number, y: number, vx: number, vy: number, life: number) {
		notes.push({
			x,
			y,
			vx,
			vy,
			age: 0,
			life,
			shape: Math.floor(Math.random() * NOTE_SHAPES.length),
			colour: NOTE_COLOURS[Math.floor(Math.random() * NOTE_COLOURS.length)],
		})
	}

	/** Notes bursting up and out from (x, y). */
	function noteBurst(x: number, y: number, count: number) {
		for (let i = 0; i < count; i++) {
			const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2
			const speed = 1.6 + Math.random() * 2.2
			addNote(x + (Math.random() - 0.5) * 16, y - 2, Math.cos(a) * speed, Math.sin(a) * speed, 26 + Math.floor(Math.random() * 16))
		}
	}

	/** Every tick: notes trail behind Blip if he's fast enough, and all of them drift and fade. */
	function moveNotes() {
		const speed = Math.hypot(player.vx, player.vy)
		const strength = clamp((speed - SPEED_NOTES.from) / (SPEED_NOTES.full - SPEED_NOTES.from), 0, 1)
		if (speed > SPEED_NOTES.from && Math.random() < 0.2 + 0.45 * strength) {
			// Off his back, somewhere about his middle, left behind him
			const back = { x: -player.vx / speed, y: -player.vy / speed }
			const side = (Math.random() - 0.5) * 26
			addNote(
				player.x + back.x * (8 + Math.random() * 10) - back.y * side,
				player.y - 22 + back.y * (8 + Math.random() * 10) + back.x * side,
				player.vx * 0.12 + (Math.random() - 0.5) * 0.6,
				player.vy * 0.12 - 0.3,
				20 + Math.floor(Math.random() * 14),
			)
		}
		for (const n of notes) {
			n.age++
			n.x += n.vx
			n.y += n.vy
			n.vx *= 0.93
			n.vy = n.vy * 0.93 - 0.02
		}
		notes = notes.filter((n) => n.age < n.life)
	}

	/** Zs floating up off Blip asleep: drifting, swaying, growing, fading. */
	const zs: { x: number; y: number; age: number; side: number }[] = []
	function moveZs() {
		const snoozing = player.idle - SLEEP_AFTER - ZZZ_AFTER
		if (snoozing >= 0 && snoozing % ZZZ_EVERY === 0) zs.push({ x: player.x + player.facing * 6, y: player.y - 34, age: 0, side: player.facing })
		for (const z of zs) {
			z.age++
			z.x += z.side * 0.22 + Math.sin(z.age * 0.08) * 0.25
			z.y -= 0.3
		}
		while (zs.length && zs[0].age > 130) zs.shift()
	}
	function drawZs(ctx: CanvasRenderingContext2D, ox: number, oy: number) {
		for (const z of zs) {
			ctx.globalAlpha = Math.min(1, (130 - z.age) / 30, z.age / 8)
			const size = z.age < 45 ? 1 : 2
			art.drawText(ctx, 'Z', Math.round(z.x) - ox, Math.round(z.y) - oy, art.PAPER, size)
		}
		ctx.globalAlpha = 1
	}

	function drawNotes(ctx: CanvasRenderingContext2D, ox: number, oy: number) {
		for (const n of notes) {
			const left = n.life - n.age
			ctx.globalAlpha = Math.min(1, left / 10) * 0.9
			ctx.fillStyle = n.colour
			const rows = NOTE_SHAPES[n.shape]
			const x0 = Math.round(n.x) - ox
			const y0 = Math.round(n.y) - oy - rows.length
			rows.forEach((row, y) => {
				for (let x = 0; x < row.length; x++) if (row[x] === 'X') ctx.fillRect(x0 + x, y0 + y, 1, 1)
			})
		}
		ctx.globalAlpha = 1
	}

	/** Chips flying up from a stomp, bouncing once off the ground and gone. */
	function debris(x: number, y: number, colours: string[]) {
		for (let i = 0; i < 14; i++) {
			const side = i % 2 ? 1 : -1
			bits.push({
				x: x + side * (2 + Math.random() * 8),
				y: y - 1,
				vx: side * (0.6 + Math.random() * 2.4),
				vy: -(1.2 + Math.random() * 2.8),
				life: 18 + Math.floor(Math.random() * 14),
				colour: colours[i % colours.length],
				floor: y,
			})
		}
	}

	/** Every bit, drawn over the view wherever it is. */
	function worldBits() {
		return createController({
			init: () => ({
				id: 'bits',
				type: 'puff',
				x: () => Math.round(camera.x),
				y: () => Math.round(camera.y),
				width: () => VIEW.w,
				height: () => VIEW.h,
			}),
			onEnterFrame: () => {
				moveNotes()
				moveZs()
				for (const b of bits) {
					b.vy += 0.3
					b.x += b.vx
					b.y += b.vy
					// Bounce off the ground, losing most of it
					if (b.floor !== undefined && b.y > b.floor) {
						b.y = b.floor
						b.vy *= -0.35
						b.vx *= 0.6
					}
					b.life--
				}
				bits = bits.filter((b) => b.life > 0)
				for (const r of rings) r.age++
				rings = rings.filter((r) => r.age < RING_LIFE)
				for (const w of waves) {
					w.age++
					// It kicks up sparkles as it goes
					if (w.age % 2 || w.age > WAVE_LIFE * 0.8) continue
					const out = waveOut(w)
					for (const side of [-1, 1]) {
						const x = w.x + side * out
						if (x < w.ground.x || x > w.ground.x + w.ground.w) continue
						bits.push({
							x,
							y: topAt(w.ground, x) - 2,
							vx: side * (0.3 + Math.random() * 0.8),
							vy: -(1 + Math.random() * 2),
							life: 8 + Math.floor(Math.random() * 6),
							colour: Math.random() < 0.5 ? art.GOLD : art.GOLD_LIGHT,
						})
					}
				}
				waves = waves.filter((w) => w.age < WAVE_LIFE)
			},
			draw: ({ ctx }) => {
				const ox = Math.round(camera.x)
				const oy = Math.round(camera.y)
				drawNotes(ctx, ox, oy)
				drawZs(ctx, ox, oy)
				for (const b of bits) {
					ctx.fillStyle = b.colour
					const size = b.life > 14 ? 2 : 1
					ctx.fillRect(Math.round(b.x) - ox, Math.round(b.y) - oy - size, size, size)
				}
				for (const w of waves) {
					const t = w.age / WAVE_LIFE
					const out = waveOut(w)
					const onGround = (x: number) => x >= w.ground.x && x <= w.ground.x + w.ground.w
					const ground = (x: number) => Math.round(topAt(w.ground, x)) - oy
					// The ground glows gold just over its edge where it's passed
					ctx.globalAlpha = 1 - t
					ctx.fillStyle = art.GOLD_LIGHT
					for (let x = Math.round(w.x - out); x <= w.x + out; x++) {
						if (onGround(x)) ctx.fillRect(x - ox, ground(x) - 1, 1, 1)
					}
					ctx.globalAlpha = 1
					if (t > 0.8 && w.age % 2) continue
					// A crest each way: a gold wave, outlined, leaning out the
					// way it's going, smaller the further it's got
					const tall = Math.max(3, Math.round(11 * (1 - t)))
					for (const side of [-1, 1]) {
						const fx = Math.round(w.x + side * out)
						if (!onGround(fx)) continue
						const gy = ground(fx)
						for (const pass of [0, 1]) {
							for (let k = 0; k < tall; k++) {
								const width = Math.max(1, Math.round((tall - k) * 0.45))
								const lean = Math.round(k * 0.55)
								const x0 = fx - ox + side * lean - (side < 0 ? width - 1 : 0)
								if (pass === 0) {
									ctx.fillStyle = art.INK
									ctx.fillRect(x0 - 1, gy - 2 - k, width + 2, 3)
								} else {
									ctx.fillStyle = k >= tall - 2 ? art.GOLD_LIGHT : art.GOLD
									ctx.fillRect(x0, gy - 1 - k, width, 1)
								}
							}
						}
					}
				}
				for (const r of rings) {
					// Fast out, slowing, flickering away at the end
					const t = r.age / RING_LIFE
					if (t > 0.7 && r.age % 2) continue
					const radius = r.size * (1 - (1 - t) ** 3)
					ctx.fillStyle = r.age < 3 ? art.PAPER : art.GOLD
					const cx = r.x - ox
					const cy = r.y - oy
					const steps = Math.max(24, Math.round(radius * 3))
					for (let i = 0; i < steps; i++) {
						const a = (i / steps) * Math.PI * 2
						ctx.fillRect(Math.round(cx + Math.cos(a) * radius), Math.round(cy + Math.sin(a) * radius), 2, 2)
					}
				}
			},
		})
	}

	// --- Ziplines ----------------------------------------------------------
	// A wire between two posts. Blip hooks on with the crook of his flag and
	// rides it down. A slack one is pulled into a V under him, deepest in the
	// middle, bouncing as he lands on it and wobbling when he lets go.

	/** How far a slack wire hangs with nobody on it, in the middle. */
	const ZIP_IDLE = 3

	/** Where the wire is at x: the straight line, its own slack, and Blip's weight. */
	function zipY(z: Zipline, x: number) {
		const t = clamp((x - z.x1) / (z.x2 - z.x1), 0, 1)
		const straight = z.y1 + (z.y2 - z.y1) * t
		const idle = z.sag > 0 ? ZIP_IDLE * 4 * t * (1 - t) : 0
		// The V his weight pulls it into, from each post down to him
		const v = t < z.t ? (z.t > 0 ? t / z.t : 0) : z.t < 1 ? (1 - t) / (1 - z.t) : 0
		return straight + idle + z.d * v
	}

	/**
	 * The slope Blip rides down at x: as if the wire sagged fully under him
	 * there, so he speeds up into the dip and slows coming out of it. But
	 * never so much that it's uphill: he'd be stuck in the middle.
	 */
	function zipSlope(z: Zipline, x: number) {
		const len = z.x2 - z.x1
		const t = clamp((x - z.x1) / len, 0, 1)
		const idle = z.sag > 0 ? ZIP_IDLE : 0
		const straight = (z.y2 - z.y1) / len
		const dip = ((idle + z.sag) * 4) / len
		const give = dip > 0 ? Math.min(1, (0.65 * Math.abs(straight)) / dip) : 0
		return straight + dip * give * (1 - 2 * t)
	}

	/** A post's foot: the top of what's under it, or a way down if nothing is. */
	function groundUnder(x: number, y: number) {
		let best = Infinity
		for (const p of platforms) {
			if (p.mover || x < p.x || x > p.x + p.w || topAt(p, x) < y) continue
			best = Math.min(best, topAt(p, x))
		}
		return best === Infinity ? y + 80 : best
	}

	function zipline(z: Zipline, i: number) {
		const top = Math.min(z.y1, z.y2) - 8
		const feet = [groundUnder(z.x1 - 2, z.y1), groundUnder(z.x2 + 2, z.y2)]
		const bottom = Math.max(...feet, z.y1 + z.sag + 10, z.y2 + z.sag + 10)
		return createController({
			init: () => ({
				id: `zipline-${i}`,
				type: 'zipline',
				x: () => z.x1 - 4,
				y: () => top,
				width: () => z.x2 - z.x1 + 8,
				height: () => bottom - top,
			}),
			onEnterFrame: () => {
				if (z.cool > 0) z.cool--
				// Nobody on it: the sag springs back, wobbling
				if (player.zip?.line !== z) {
					z.dv += -z.d * 0.1
					z.dv *= 0.86
					z.d += z.dv
				}
			},
			draw: ({ ctx }) => {
				const ox = z.x1 - 4
				ctx.fillStyle = art.INK
				// The posts, a cap on each
				const posts: [number, number, number][] = [
					[z.x1 - 2, z.y1, feet[0]],
					[z.x2 + 1, z.y2, feet[1]],
				]
				for (const [px, py, foot] of posts) {
					ctx.fillRect(px - ox - 1, py - top - 2, 2, foot - py + 2)
					ctx.fillRect(px - ox - 2, py - top - 3, 4, 2)
				}
				// The wire, a pixel thick, joined up where it's steep
				let lastY = Math.round(zipY(z, z.x1))
				for (let x = z.x1; x <= z.x2; x++) {
					const y = Math.round(zipY(z, x))
					const from = Math.min(y, lastY + (y > lastY ? 1 : 0))
					const to = Math.max(y, lastY - (y < lastY ? 1 : 0))
					ctx.fillRect(x - ox, from - top, 1, to - from + 1)
					lastY = y
				}
			},
		})
	}

	// --- Pickups -----------------------------------------------------------

	const bodyBox = () => ({ l: player.x - HALF, r: player.x + HALF, t: player.y - BODY_H, b: player.y })

	function token(i: number, x: number, y: number) {
		const id = `token-${i}`
		const { w, h } = art.TOKEN_SIZE
		return createController({
			frames: [art.TOKEN],
			init: () => ({
				id,
				type: 'token',
				x: () => x - Math.floor(w / 2),
				y: () => y - Math.floor(h / 2) + (Math.floor((tick + i * 7) / 20) % 2),
				width: () => w,
				height: () => h,
			}),
			onEnterFrame: ({ $scene }) => {
				if (overlaps(bodyBox(), { l: x - 5, r: x + 5, t: y - 7, b: y + 7 })) {
					// scoreToken
					addScore(100, x, y)
					collectToken(x, y)
					$scene.removeController(id)
				}
			},
		})
	}

	function riffPickup(def: RiffDef) {
		const riff = RIFF.get(def.riff)
		if (!riff) throw new Error(`No riff ${def.riff}`)
		const { part } = riff
		const id = `riff-${def.riff}`
		const x = wx(def.x)
		const y = wy(def.y)
		const size = art.PICKUP_SIZE
		const half = Math.floor(size / 2)
		return createController({
			frames: [PICKUP[part]],
			init: () => ({
				id,
				type: 'riff',
				x: () => x - half,
				y: () => y - half + (Math.floor(tick / 24) % 2),
				width: () => size,
				height: () => size,
			}),
			drawReach: 14,
			onEnterFrame: ({ $scene }) => {
				if (overlaps(bodyBox(), { l: x - half, r: x + half, t: y - half, b: y + half })) {
					popup(`${part}!`, x, y, art.PART_COLOUR[part])
					// It flies to the bar, and plays next
					collectRiff(def.riff, x, y)
					$scene.removeController(id)
				}
			},
			draw: ({ ctx, drawDefault }) => {
				drawDefault()
				// It pulses with its notes while its ghost goes by on the bar
				const age = music.sinceNote(def.riff) * 4
				if (age < 16) {
					ctx.fillStyle = art.PART_COLOUR[part]
					ctx.globalAlpha = 1 - age / 16
					art.drawRing(ctx, half + 0.5, half + 0.5, 8 + age / 3)
				}
			},
		})
	}

	// --- Characters who move to the music ------------------------------------

	function npc(i: number, def: (typeof NPCS)[number]) {
		const kind = NPC_KINDS[def.kind]
		const x = wx(def.x)
		// Standing on the highest ground there
		const tops = platforms.filter((p) => !p.mover && x >= p.x && x <= p.x + p.w).map((p) => topAt(p, x))
		const y = tops.length ? Math.min(...tops) : wy(300)
		// It looks at Blip: turns once he's a little way past it, a moment
		// after, so it doesn't flicker as he goes over its head
		let facing = def.facing
		let turning = 0
		const feetX = () => (facing > 0 ? kind.feet.x : kind.size.w - kind.feet.x)
		const headX = () => x - feetX() + (facing > 0 ? kind.head.x : kind.size.w - kind.head.x)
		const talk = talker(def.says ?? [])
		if (def.says || def.bounced) {
			scene.addController(speech(`npc-${i}`, talk, () => ({ x: headX(), y: y - kind.feet.y + kind.head.y })))
		}
		// Greeting Blip as he comes near, 0 to 1, and a nod when he bounces on it
		let greet = 0
		let nod = 0
		let lastFeet = player.y
		// Bounced on once, it won't bounce him again till he's been back on the ground
		let bounced = false
		return createController({
			// Facing right, then the same facing left
			frames: [...kind.right, ...kind.left],
			init: () => ({
				id: `npc-${i}`,
				type: 'npc',
				x: () => x - feetX(),
				y: () => y - kind.feet.y,
				width: () => kind.size.w,
				height: () => kind.size.h,
				state: () => 'pause' as const,
				frame: () => {
					const g = music.groove(kind.every, kind.offset, kind.on)
					// Bounced on, it nods with him: as if a hit had just come
					const nodding = nod > 0 ? { ...g, since: Math.min(g.since, 1 - nod), until: g.until } : g
					return kind.frame(nodding, greet) + (facing > 0 ? 0 : kind.right.length)
				},
			}),
			onEnterFrame: () => {
				const near = Math.abs(player.x - x) < NPC_GREET.x && Math.abs(player.y - y) < NPC_GREET.y
				greet = clamp(greet + (near ? 0.12 : -0.06), 0, 1)
				nod = Math.max(0, nod - 0.05)
				// Coming down on its head: a little bounce off, and it's into it
				const spot = kind.bounce
				if (player.platform) bounced = false
				if (spot && !bounced && !player.platform && !player.zip && player.vy > 0) {
					const top = y - kind.feet.y + spot.y
					const middle = x - feetX() + (facing > 0 ? spot.x : kind.size.w - spot.x)
					if (lastFeet <= top && player.y >= top && Math.abs(player.x - middle) < spot.half) {
						bounced = true
						player.y = top
						player.vy = JUMP * NPC_BOUNCE
						player.jumps = 1
						player.stomping = false
						player.squash = Math.max(player.squash, 6)
						nod = 1
						music.playNote('pluck', 'E3', 0.2, 0.25)
						if (def.bounced) talk.say(def.bounced[Math.floor(Math.random() * def.bounced.length)])
					}
				}
				lastFeet = player.y
				const want = player.x > x + NPC_TURN ? 1 : player.x < x - NPC_TURN ? -1 : facing
				turning = want === facing ? 0 : turning + 1
				if (turning > NPC_TURN_TICKS) {
					facing = want
					turning = 0
				}
			},
		})
	}

	// --- Background dialog ---------------------------------------------------

	/**
	 * What a character says when Blip comes near, in a bubble over its head
	 * (`at`): typed out a line at a time, without stopping play. The bubble
	 * keeps on screen, its tail still pointing at the speaker. One hanging
	 * upside down (`below`) has it under it instead, its tail up.
	 */
	function speech(id: string, talk: Talker, at: () => { x: number; y: number; below?: boolean }) {
		let size = { w: 0, h: 0 }
		// Over the speaker, but kept on screen (where the camera is as it paints)
		const left = () => {
			const x = at().x - size.w / 2
			return Math.round(clamp(x, Math.round(camera.x) + 4, Math.round(camera.x) + VIEW.w - size.w - 4))
		}
		return createController({
			drawReach: { top: TAIL + 1, bottom: TAIL + 1, left: 1, right: 1 },
			init: () => ({
				id: `${id}-speech`,
				type: 'speech',
				x: left,
				y: () => {
					const p = at()
					return Math.round(p.below ? p.y + SPEECH_GAP + TAIL : p.y - SPEECH_GAP - TAIL - size.h)
				},
				width: () => size.w,
				height: () => size.h,
			}),
			onEnterFrame: () => {
				const p = at()
				talk.update(Math.abs(player.x - p.x) < SPEECH_REACH.x && Math.abs(player.y - p.y) < SPEECH_REACH.y)
				const now = talk.showing()
				size = now ? bubbleSize(now.rows) : { w: 0, h: 0 }
			},
			draw: ({ ctx }) => {
				const now = talk.showing()
				if (!now || !size.w || conversation.active()) return // FOREST: was without conversation.active()
				const p = at()
				drawBubble(ctx, now.rows, now.shown, now.age, size.w, size.h, p.x - left(), p.below)
			},
		})
	}

	// --- Spearfish ---------------------------------------------------------

	function enemy(kind: EnemyKind, i: number, x: number, y: number, hovers = false, respawns = false) {
		const k = ENEMY_KINDS[kind]
		const e: Enemy = {
			id: `${kind}-${i}`,
			kind,
			hp: k.hp,
			flash: 0,
			x,
			y: y - 1,
			vx: -k.speed,
			vy: 0,
			platform: null,
			awake: false,
			dead: false,
			spin: 0,
			hover: hovers ? { x, y, t: 0 } : undefined,
			respawns,
			deadFor: 0,
		}
		enemies.push(e)
		const { w, h } = k.size
		return createController({
			frames: k.frames,
			init: () => ({
				id: e.id,
				type: 'enemy',
				x: () => Math.round(e.x - w / 2),
				y: () => Math.round(e.y - h),
				width: () => w,
				height: () => h,
				// The art faces left
				xScale: () => (e.vx > 0 ? -1 : 1),
				rotation: () => e.spin,
				state: () => 'pause' as const,
				// Stepping, two frames in turn; flashing white (blinking) just stomped
				frame: () => (e.dead ? 0 : Math.floor((tick * TICK) / 140) % 2) + (e.flash > 0 && e.flash % 4 < 2 ? 2 : 0),
			}),
			onEnterFrame: ({ $scene }) => {
				// It waited till it was near the screen
				if (!e.awake) {
					if (Math.abs(e.x - (camera.x + VIEW.w / 2)) > VIEW.w * 0.75) return
					e.awake = true
				}
				if (e.flash > 0) e.flash--
				if (e.dead) {
					if (e.y < FALL_LIMIT + 200) {
						e.vy += G
						e.x += e.vx
						e.y += e.vy
						e.spin += 8
					} else if (!e.respawns) {
						$scene.removeController(e.id)
						return
					}
					// One that comes back: a while on, if Blip's not right there, it
					// pops back where it hovered
					const h = e.hover
					if (e.respawns && h && ++e.deadFor >= CUP_RESPAWN && Math.hypot(player.x - h.x, player.y - 16 - h.y) > 50) {
						Object.assign(e, { dead: false, hp: ENEMY_KINDS[e.kind].hp, x: h.x, y: h.y, vx: 0, vy: 0, spin: 0, flash: 0, deadFor: 0 })
						h.t = 0
						dust(e.x, e.y - 6)
						noteBurst(e.x, e.y - 10, 5)
						music.playNote('pluck', 'E5', 0.08, 0.2)
					}
					return
				}
				if (e.hover) {
					// Hovering up and down on the spot, turned to face Blip
					e.hover.t++
					e.y = e.hover.y + Math.sin((e.hover.t / CUP_HOVER.ticks) * Math.PI * 2) * CUP_HOVER.amp
					e.vx = player.x < e.x ? -0.001 : 0.001
					return
				}
				const p = e.platform
				if (p) {
					// Turn round at the edge
					if (e.x + e.vx - 6 < p.x || e.x + e.vx + 6 > p.x + p.w) e.vx = -e.vx
				} else {
					e.vy = Math.min(e.vy + G, MAX_FALL)
				}
				const oldX = e.x
				const oldY = e.y
				e.x += e.vx
				e.y += e.vy
				// Up and down hills
				if (p) e.y = topAt(p, e.x)
				if (e.vy > 0) {
					const landed = landing(oldX, oldY, e.x, e.y, 3)
					if (landed) {
						e.y = topAt(landed, e.x)
						e.vy = 0
						e.platform = landed
					}
				}
				if (e.y > FALL_LIMIT) $scene.removeController(e.id)
			},
		})
	}

	/** The platform crossed going down from (oldX, oldY) to (x, y), if any: from the SWF's landing loop. */
	function landing(oldX: number, oldY: number, x: number, y: number, foot: number, ignore?: Platform | null) {
		for (const p of platforms) {
			if (p === ignore) continue
			// A hill's top is where he is along it, and it can rise to meet him
			const was = topAt(p, oldX)
			const top = topAt(p, x)
			if (oldY > was + LAND_TOLERANCE + Math.abs(top - was) || y < top) continue
			const ratio = y === oldY ? 0 : clamp((top - oldY) / (y - oldY), 0, 1)
			const midX = oldX + (x - oldX) * ratio
			if (midX + foot > p.x && midX - foot < p.x + p.w) return p
		}
		return undefined
	}

	// --- Hills -------------------------------------------------------------
	// A hilly stage's top eases from each of its points to the next, so its
	// slope changes smoothly and there's level ground at every point.

	/** The top of a platform at x: its hills there, or its flat top. */
	function topAt(p: Platform, x: number) {
		const h = p.hills
		if (!h) return p.y
		if (x <= h[0].x) return h[0].y
		for (let i = 1; i < h.length; i++) {
			if (x > h[i].x) continue
			const a = h[i - 1]
			const b = h[i]
			const t = (x - a.x) / (b.x - a.x)
			if (p.straight) return a.y + (b.y - a.y) * t // FOREST
			return a.y + ((b.y - a.y) * (1 - Math.cos(Math.PI * t))) / 2
		}
		return h[h.length - 1].y
	}

	/** How steep a platform's top is at x: how far down it goes for each pixel right. */
	function slopeAt(p: Platform, x: number) {
		const h = p.hills
		if (!h || x <= h[0].x) return 0
		for (let i = 1; i < h.length; i++) {
			if (x > h[i].x) continue
			const a = h[i - 1]
			const b = h[i]
			const t = (x - a.x) / (b.x - a.x)
			if (p.straight) return (b.y - a.y) / (b.x - a.x) // FOREST
			return ((b.y - a.y) * Math.PI * Math.sin(Math.PI * t)) / (2 * (b.x - a.x))
		}
		return 0
	}

	/** How far a hilly stage's lowest point is below its highest. */
	function hillDepth(p: Platform) {
		return p.hills ? Math.max(...p.hills.map((h) => h.y)) - p.y : 0
	}

	/** A hilly stage, drawn column by column once: an inked top, a light edge, the block. */
	function drawHills(p: Platform) {
		if (p.drawn) return p.drawn
		const w = Math.round(p.w)
		const left = Math.round(p.x)
		const top = Math.round(p.y)
		const canvas = document.createElement('canvas')
		canvas.width = w
		canvas.height = hillDepth(p) + 300
		const g = canvas.getContext('2d')
		if (!g) throw new Error('No 2D canvas')
		let last = Math.round(topAt(p, left)) - top
		for (let i = 0; i < w; i++) {
			const y = Math.round(topAt(p, left + i + 0.5)) - top
			// The ink joins up where it's steep
			const from = Math.min(y, last + (y > last ? 1 : 0))
			g.fillStyle = art.INK
			g.fillRect(i, from, 1, canvas.height - from)
			if (i > 0 && i < w - 1) {
				g.fillStyle = BLOCK_LIGHT
				g.fillRect(i, y + 1, 1, 1)
				g.fillStyle = BLOCK
				g.fillRect(i, y + 2, 1, canvas.height - y - 2)
			}
			last = y
		}
		p.drawn = canvas
		return canvas
	}

	// --- Blip --------------------------------------------------------------

	/**
	 * Draws Blip turned round his hook: drawn upright onto a canvas at art
	 * size (with room round him), then each pixel turned, nearest pixel, so
	 * every one stays on the art grid, and painted where he'd be.
	 */
	const RAINBOW_RGB = RAINBOW.map((c) => [1, 3, 5].map((i) => Number.parseInt(c.slice(i, i + 2), 16)))
	const swingCanvas = (() => {
		const ROOM = 26
		const w = art.BLIP_SIZE.w + ROOM * 2
		const h = art.BLIP_SIZE.h + ROOM * 2
		const upright = document.createElement('canvas')
		const turned = document.createElement('canvas')
		upright.width = turned.width = w
		upright.height = turned.height = h
		const from = upright.getContext('2d', { willReadFrequently: true })!
		const to = turned.getContext('2d')!
		const out = to.createImageData(w, h)
		return {
			begin() {
				from.setTransform(1, 0, 0, 1, 0, 0)
				from.clearRect(0, 0, w, h)
				from.setTransform(1, 0, 0, 1, ROOM, ROOM)
				return from
			},
			/**
			 * Onto the screen, turned by `angle` round the hook (or, given
			 * `footX`, round that point on the ground across his art); given
			 * `rainbow` (a tick), everything but the whites in rainbow
			 * stripes running across him.
			 */
			end(screen: CanvasRenderingContext2D, angle: number, rainbow?: number, footX?: number) {
				const src = from.getImageData(0, 0, w, h).data
				const dst = out.data
				const px = (footX ?? HOOK.x) + ROOM + 0.5
				const py = (footX !== undefined ? art.BLIP_FEET.y - 1 : HOOK.y) + ROOM + 0.5
				const cos = Math.cos(angle)
				const sin = Math.sin(angle)
				for (let y = 0; y < h; y++) {
					for (let x = 0; x < w; x++) {
						// Where this pixel comes from, turned back
						const dx = x + 0.5 - px
						const dy = y + 0.5 - py
						const sx = Math.floor(px + dx * cos + dy * sin)
						const sy = Math.floor(py - dx * sin + dy * cos)
						const o = (y * w + x) * 4
						if (sx < 0 || sy < 0 || sx >= w || sy >= h) {
							dst[o + 3] = 0
							continue
						}
						const i = (sy * w + sx) * 4
						dst[o] = src[i]
						dst[o + 1] = src[i + 1]
						dst[o + 2] = src[i + 2]
						dst[o + 3] = src[i + 3]
						if (rainbow !== undefined && src[i + 3] > 0 && src[i] + src[i + 1] + src[i + 2] < 600) {
							const [r, g, b] = RAINBOW_RGB[(((Math.floor((x + y - rainbow * 1.5) / 4) % 6) + 6) % 6)]
							// Darker where he's dark (his ink), lighter where he's lit (his cape)
							const lit = src[i] > 150 ? 1 : 0.8
							dst[o] = r * lit
							dst[o + 1] = g * lit
							dst[o + 2] = b * lit
						}
					}
				}
				to.putImageData(out, 0, 0)
				screen.drawImage(turned, -ROOM, -ROOM)
			},
		}
	})()

	function blip() {
		const { w, h } = art.BLIP_SIZE
		const body = art.BLIP_BODY
		const hips = art.BLIP_HIPS
		const ground = h - 1
		return createController({
			frames: [art.BLIP_FRAME],
			// The cape can stream out past the Sprite's box, and he swings on a zipline
			drawReach: 26,
			init: () => ({
				id: 'blip',
				type: 'player',
				x: () => Math.round(player.x) - art.BLIP_FEET.x,
				y: () => Math.round(player.y) - art.BLIP_FEET.y - player.perch,
				width: () => w,
				height: () => h,
				origin: () => art.BLIP_FEET,
				// The art faces left
				xScale: () => (player.facing > 0 ? -1 : 1),
			}),
			onEnterFrame: () => {
				movePlayer()
				animatePlayer()
			},
			draw: ({ ctx: screen, image }) => {
				// Blinking: dropped back in, or just hurt
				if (player.blink > 0 && player.blink % 8 < 4) return
				if (player.hurt > 0 && player.hurt % 8 < 4) return
				// Swung round his hook, he's drawn upright at art size and turned
				// a pixel at a time, so he stays on the grid
				// Painted before he's first moved, the cape's not hung yet
				if (!capeHung) hangCape()
				const swung = Math.abs(player.swing) > 0.02
				// With the plectrum's power he shimmers rainbow, flickering as it runs out
				const rainbow = player.power > POWER_WARN || (player.power > 0 && player.power % 12 < 7)
				// Passing the time: leaning, nodding, kicking, his eyes going
				const idle = idlePose()
				const offscreen = swung || rainbow || Math.abs(idle.angle) > 0.005
				const ctx = offscreen ? swingCanvas.begin() : screen
				const grounded = player.platform !== null
				const sliding = player.slid > 0.5
				const running = grounded && Math.abs(player.vx) > 0.3 && !sliding
				const theta = player.stride
				const pose = poseShape()

				// Squash on landing, pressed flat on a wall kicking off it,
				// stretch going up, and breathe when still
				let bw = body.w + pose.widen
				let bh = body.h - pose.shrink
				/** Pixels narrower, pressed against the wall he's kicking off. */
				const pressed = !pose.shrink && player.kick ? (WALL_PRESS.narrow[player.kick.age] ?? 0) : 0
				/** Pixels his legs bend, landing. */
				let sink = 0
				if (pose.shrink > 0) {
					// Already squashed down
				} else if (pressed > 0) {
					// Flat against the wall, a little taller for it
					bw -= pressed
					bh += Math.ceil(pressed / 2)
				} else if (player.stomping) {
					// Stretched long, plunging
					bw -= 4
					bh += 3
				} else if (player.squash > 0) {
					// Down and out, easing back a pixel at a time
					bw += Math.min(LAND_SQUASH.out, Math.ceil(player.squash / 2))
					bh -= Math.min(LAND_SQUASH.down, Math.ceil(player.squash / 3))
					sink = Math.min(LAND_SQUASH.sink, Math.floor(player.squash / 3))
				} else if (!grounded && player.vy < -2) {
					bw -= 2
					bh += 2
				} else if (!running && grounded && tick % 100 < 50) {
					bh -= 1
				}
				// Asleep, slow deep breaths
				if (asleep() && Math.sin(tick * 0.035) > 0) {
					bw += 1
					bh -= 1
				}
				// Bobs up as each foot passes under it
				const bob = running && Math.cos(2 * theta) < -0.4 ? -1 : 0

				const img = image(art.BLIP_FRAME)
				// FOREST: climbing a ladder, Blip's seen from behind: no eyes
				const fromBehind = player.ladder !== null
				const eyes = image(fromBehind ? art.BLIP_NO_EYES : art.blipEyes(eyeFrame(), idle.lx, idle.ly))
				if (!img || !eyes) return
				// Squashed round his feet; pressed on a wall, round its side of him (his back)
				const across = (w: number) => Math.round(art.BLIP_FEET.x - (art.BLIP_FEET.x * w) / body.w)
				let dx = pressed > 0 ? across(bw + pressed) + pressed : across(bw)
				// Kicking off, his body's kept back against the wall a moment,
				// as his feet are, then springs off after him
				const stick = pressed > 0 && player.kick ? (WALL_PRESS.stick[player.kick.age] ?? 0) : 0
				if (stick > 0 && player.kick) {
					const wallAt = art.BLIP_FEET.x + (player.kick.x - Math.round(player.x)) * -player.facing
					// Where his back's last column is just short of the wall
					const flat = wallAt - Math.round(((BLIP_BACK + 1) * bw) / body.w)
					dx = Math.round(dx + (flat - dx) * stick)
				}
				const sy = bh / body.h
				const sx = bw / body.w
				// Only the round body squashes; the stem rides on top of it at its
				// own size, so no row of it is ever squeezed out
				const NECK = art.BLIP_NECK
				const bodyH = Math.round((body.h - NECK) * sy)
				const bodyTop = body.h + bob + pose.drop + sink - bodyH
				const rowY = (row: number) => (row < NECK ? bodyTop - (NECK - row) : bodyTop + (row - NECK) * sy)
				// Leaning back in a slide: the body shifts back whole, so his eyes
				// keep their shape, and the stem tilts back above it

				// The cape, behind everything: its neck and corner move with the
				// squashed body, the rest is wherever the simulation left it
				const { neck, corner } = art.BLIP_CAPE
				const local = (q: { x: number; y: number }) => ({
					x: art.BLIP_FEET.x + (q.x - Math.round(player.x)) * -player.facing,
					y: art.BLIP_FEET.y + (q.y - Math.round(player.y)),
				})
				const neckY = rowY(neck.y)
				const outer = [
					{ x: dx + neck.x * sx + pose.back, y: neckY },
					...cape.slice(1).map(local),
				]
				const cornerY = rowY(corner.y)
				const inner = { x: dx + corner.x * sx + pose.back, y: cornerY }
				// Blip squashed to this size, made at art resolution so every pixel
				// stays on the grid
				const sprite = squashedBlip(img.image, eyes.image, fromBehind ? 'behind' : `${eyeFrame()}:${idle.lx}:${idle.ly}`, bw, bodyH)
				const spriteTop = bodyTop - NECK
				// The body covers what's under it, so a gap against it is a hole too
				const onBody = (x: number, y: number) => sprite.covers(x - dx - pose.back, y - spriteTop)
				// Gold in the gold cape, a glint running over it now and then, flickering back to red as it runs out
				const gold = player.flight > FLIGHT_WARN || (player.flight > 0 && player.flight % 12 < 7)
				ctx.fillStyle = gold ? (tick % 40 < 4 ? art.GOLD_LIGHT : art.GOLD) : art.RED
				if (player.caped) art.drawCloth(ctx, [...outer, inner], outer, onBody) // FOREST: was unconditional

				// The stem bends row by row: its tip sways most, easing to nothing
				// where it meets the body, which doesn't sway at all
				for (let row = 0; row < NECK; row++) {
					const y = spriteTop + row
					// Hooked on a zipline, it holds still: he swings from its top instead
					const sway = player.zip ? 0 : Math.round(player.lean * ((NECK - row) / NECK) ** 1.6)
					const tilt = player.zip ? 0 : Math.round(pose.tilt * ((NECK - row) / NECK))
					ctx.drawImage(sprite.canvas, 0, row, bw, 1, dx + pose.back + sway + tilt, y, bw, 1)
				}
				ctx.drawImage(sprite.canvas, 0, NECK, bw, bodyH, dx + pose.back, bodyTop, bw, bodyH)

				// Legs
				ctx.fillStyle = art.INK
				const hipY = hips.y + bob + pose.drop + sink
				const legs: [number, number][] = [
					[hips.left, theta],
					[hips.right, theta + Math.PI],
				]
				const crouching = player.crouched > 0.5
				// Where a point in the world is on Blip's sprite
				const toLocal = (x: number, y: number) => ({
					x: art.BLIP_FEET.x + (x - Math.round(player.x)) * -player.facing,
					y: art.BLIP_FEET.y + (y - Math.round(player.y)),
				})
				const kick = player.kick
				// On a slope each foot is on the ground where it is: higher uphill
				const groundSlope = player.platform ? slopeAt(player.platform, player.x) : 0
				const onSlope = (fx: number) => Math.round(groundSlope * (fx - art.BLIP_FEET.x) * -player.facing)
				for (const [hx, phase] of legs) {
					const front = hx === hips.left
					let fx = hx
					let lift = 0
					// Feet flat on a wall: a sole against it, a pixel out from the leg
					const onWall = (fx: number, fy: number, side: number) => {
						art.drawLine(ctx, hx, hipY, fx, fy, 2)
						ctx.fillRect(fx + (side < 0 ? -1 : 1), fy - 2, 1, 4)
					}
					if (player.wallHold && !grounded) {
						// Reaching to the wall in front of him, one foot high and
						// one low, scuffing as he slides down
						const scuff = player.wallSliding && (tick >> 2) % 2 === (front ? 0 : 1) ? 1 : 0
						// The sole on the wall's face: he's HALF from it, the leg's end a pixel off
						onWall(art.BLIP_FEET.x - HALF + 1, (front ? 46 : 50) + pose.drop - scuff, -1)
						continue
					}
					if (kick && kick.age < 3) {
						// Springing away, feet still planted where they were
						const at = toLocal(kick.x, kick.y - (front ? 1 : 6))
						const side = Math.sign(at.x - hx) || 1
						onWall(at.x - side, at.y, side)
						continue
					}
					if (sliding) {
						// Stuck out in front along the ground, toes up
						fx = hx - (front ? 15 : 11)
						const fy = ground + onSlope(fx)
						art.drawLine(ctx, hx + pose.back, hipY, fx, fy, 2)
						ctx.fillRect(fx - 1, fy - 2, 2, 3)
						continue
					}
					if (running) {
						const p = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
						// The faster he goes the longer his stride, till his feet
						// cross under him, and the higher his back foot kicks up.
						// Crouched, short shuffling steps that barely leave the ground
						const pace = runPace()
						const reach = crouching ? 2 : 3 + 4.5 * pace
						if (p < Math.PI) {
							// On the ground, pushing back
							fx = hx - reach + Math.round((2 * reach * p) / Math.PI)
						} else {
							// Swinging forward, lifted: highest early, kicking up behind
							const s = (p - Math.PI) / Math.PI
							fx = hx + reach - Math.round(2 * reach * s)
							lift = Math.round(Math.sin(Math.PI * s ** 0.7) * (crouching ? 1 : 2 + 2 * pace))
						}
						fx = Math.round(fx)
					} else if (player.zip) {
						// Feet first, out ahead of him with speed
						fx = hx - (Math.abs(player.zip.u) > 2 ? 3 : 1)
					} else if (kick && kick.age < 12) {
						// Just off the wall: legs stretched back at it, then
						// gathering under him
						const t = (kick.age - 3) / 9
						fx = Math.round(hx + (front ? 6 : 5) * (1 - t) + (front ? -1 : 1) * t)
						lift = Math.round(2 * t)
					} else if (player.ladder) {
						// FOREST: climbing, a foot up on the rung above, then the other, the one on the rung under him
						// (his feet in on the rungs, between its rails, so they show)
						const up = Math.floor(player.climbed / LADDER.rung) % 2 === (front ? 0 : 1)
						fx = front ? hx + 3 : hx - 3
						lift = up ? 5 : 0
					} else if (player.stomping) {
						// Legs together, feet first
						fx = front ? hx + 2 : hx - 2
					} else if (!grounded) {
						fx = front ? hx - 1 : hx + 1
						// Holding down in the air he tucks up, feet just showing
						lift = crouching ? 0 : player.vy < 0 ? 2 : 0
						// Fast through the air, the air pulls his legs back behind
						// him, fluttering
						const speed = Math.hypot(player.vx, player.vy)
						const drag = crouching ? 0 : clamp((speed - AIR_TRAIL.from) / (AIR_TRAIL.full - AIR_TRAIL.from), 0, 1)
						if (drag > 0) {
							const bx = fx - hx
							const by = ground - lift - hipY
							const len = Math.hypot(bx, by) + 2 * drag
							// The way the air goes past him, here where he faces
							// left; swept back no more than about 55° from straight down
							let tx = player.vx * player.facing
							let ty = -player.vy
							const tl = Math.hypot(tx, ty) || 1
							tx /= tl
							ty /= tl
							if (ty < 0.55) {
								ty = 0.55
								tx = (Math.sign(tx) || 1) * Math.sqrt(1 - ty * ty)
							}
							const pull = drag * (front ? 0.6 : 0.75)
							const flutter = Math.sin(tick * 0.8 + (front ? 0 : 2.2)) * drag
							const footX = Math.round(hx + bx + (tx * len - bx) * pull - ty * flutter)
							const footY = Math.round(hipY + by + (ty * len - by) * pull + tx * flutter)
							art.drawLine(ctx, hx, hipY, footX, footY, 2)
							// Toes pointed, or the foot flat under him
							if (pull > 0.5) ctx.fillRect(footX - 1, footY - 1, 2, 2)
							else ctx.fillRect(footX - 2, footY, 4, 1)
							continue
						}
					} else if (idle.kick && front === idle.kick.front) {
						// Dancing: a foot kicked out, the front one ahead, the back one behind
						fx = hx + (front ? -idle.kick.out : idle.kick.out)
						lift = idle.kick.lift
					} else if (crouching) {
						// Knees out, feet planted wide
						fx = front ? hx - 2 : hx + 2
					}
					const fy = ground - lift + (grounded ? onSlope(fx) : 0)
					// Two pixels thick, starting inside the body so they're joined to it
					art.drawLine(ctx, hx, Math.min(hipY, fy - 1), fx, fy, 2)
					// The foot points forward
					ctx.fillRect(fx - 2, fy, 4, 1)
				}
				// The art faces left and is flipped facing right, which turns it the other way
				if (offscreen) swingCanvas.end(screen, swung ? player.swing * (player.facing > 0 ? -1 : 1) : idle.angle, rainbow ? tick : undefined, swung ? undefined : (idle.pivot ?? art.BLIP_FEET.x))
			},
		})
	}

	// --- The cape ----------------------------------------------------------
	// A chain of points hanging from Blip's neck, moved in world space with
	// inertia and air drag, so it trails when running, whips round on a turn,
	// streams down on a jump and up on a fall, and flutters faster the faster
	// Blip goes. A weak pull back to its drape keeps it from going limp.

	const CAPE_LINKS = 8
	const CAPE_LINK = 3.3
	const cape = Array.from({ length: CAPE_LINKS + 1 }, () => ({ x: 0, y: 0, px: 0, py: 0 }))
	let capeHung = false
	let capeFacing = 0

	/**
	 * How Blip's body sits for his pose: shrunk and widened into a crouch,
	 * dropped lower, and in a slide shifted back with the stem tilted back
	 * (pixels at its tip).
	 */
	function poseShape() {
		const c = player.crouched
		const s = player.slid
		return {
			shrink: Math.round(5 * c + s),
			widen: 4 * Math.round(c),
			drop: Math.round(3 * c + 3 * s) + idlePose().drop,
			// Sliding he leans back; running flat out, into it
			back: Math.round(2 * s - 2 * runPace() * (1 - s)),
			tilt: Math.round(6 * s),
		}
	}

	/** How near flat out he's running, 0 to 1: 0 standing, crouched or off the ground. */
	function runPace() {
		if (!player.platform || player.pose !== 'stand') return 0
		return clamp((Math.abs(player.vx) - 1) / (MAX_SPEED - 1), 0, 1)
	}

	function capeNeck() {
		const { neck } = art.BLIP_CAPE
		const pose = poseShape()
		const y = neck.y + pose.drop + pose.shrink
		return {
			x: player.x + (neck.x - art.BLIP_FEET.x + pose.back) * -player.facing,
			y: player.y + y - art.BLIP_FEET.y,
		}
	}

	/** Where link i rests: draped over the round back, flaring out a little. */
	function capeDrape(i: number) {
		const neck = capeNeck()
		const t = i / CAPE_LINKS
		return { x: neck.x - player.facing * (1 + 16 * t ** 1.3) * Math.min(1, t * 4), y: neck.y + 20 * t }
	}

	/** Hangs the cape fresh, draped over his back as he is now. */
	function hangCape() {
		cape.forEach((q, i) => {
			const d = capeDrape(i)
			q.x = q.px = d.x
			q.y = q.py = d.y
		})
		capeHung = true
		capeFacing = player.facing
	}

	function moveCape() {
		const neck = capeNeck()
		// Hang it fresh at the start and after a respawn
		if (!capeHung || Math.hypot(cape[0].x - neck.x, cape[0].y - neck.y) > 40) {
			hangCape()
		}
		// Blip flips round in one frame, and his back with him: mirror the cape
		// to the new back so it stays on him, but keep how it's moving through
		// the world, so it whips round as he slows and sets off the other way
		if (player.facing !== capeFacing) {
			capeFacing = player.facing
			cape.forEach((q, i) => {
				const vx = q.x - q.px
				q.x = 2 * player.x - q.x
				q.px = q.x - vx
				// and a little flick up as it goes
				q.py += (i / CAPE_LINKS) * 1.2
			})
		}
		const air = Math.min(1, Math.hypot(player.vx, player.vy) / MAX_SPEED)
		for (let i = 1; i <= CAPE_LINKS; i++) {
			const q = cape[i]
			const t = i / CAPE_LINKS
			// Inertia, less a little for drag
			// Lots of drag and a soft pull: it drifts back into shape rather
			// than bouncing
			let vx = (q.x - q.px) * 0.84
			let vy = (q.y - q.py) * 0.84
			vy += 0.05
			const d = capeDrape(i)
			vx += (d.x - q.x) * 0.018
			vy += (d.y - q.y) * 0.018
			// Flutter: a ripple running down the cloth, across the chain
			const prev = cape[i - 1]
			const len = Math.hypot(q.x - prev.x, q.y - prev.y) || 1
			// Barely a stir when Blip is still
			const flap = Math.sin(tick * (0.08 + air * 0.42) - i * 1.1) * (0.006 + air * 0.24) * t
			vx += (-(q.y - prev.y) / len) * flap
			vy += ((q.x - prev.x) / len) * flap
			q.px = q.x
			q.py = q.y
			q.x += vx
			q.y += vy
		}
		// Keep the links their length, from the neck down
		cape[0].x = cape[0].px = neck.x
		cape[0].y = cape[0].py = neck.y
		const ground = player.platform
		const floorAt = (x: number) => (ground ? topAt(ground, x) - 1 : Infinity)
		const solids = platforms.filter((p) => p.kind === 'tower' && Math.abs(p.x + p.w / 2 - player.x) < p.w / 2 + 60)
		// How far behind Blip's feet the cape must stay at a given height:
		// against his round back, so it drapes over it, and a little way behind
		// his middle above and below it, so it never comes round to his front
		const back = -player.facing
		const pose = poseShape()
		const behind = (y: number) => {
			const fromFeet = y - player.y + art.BLIP_FEET.y
			// Crouched or sliding the body's lower and leaning back, so the cape is too
			const row = fromFeet - pose.drop
			const lean = pose.back
			const v = (row - 34.5) / 11.5
			// Above the body: behind the stem
			if (row < 23) return 13 + lean
			if (Math.abs(v) >= 1) return 10 + lean
			// The body's edge, from art.ts, less a pixel so the cape tucks under it
			return Math.max(10, 15.5 * Math.sqrt(1 - v * v)) + lean
		}
		for (let i = 1; i <= CAPE_LINKS; i++) {
			const q = cape[i]
			const prev = cape[i - 1]
			const len = Math.hypot(q.x - prev.x, q.y - prev.y) || 1
			q.x = prev.x + ((q.x - prev.x) / len) * CAPE_LINK
			q.y = prev.y + ((q.y - prev.y) / len) * CAPE_LINK
			// It doesn't go through the floor, or round to Blip's front: pushed
			// at his back, it lies flat behind him
			const floor = floorAt(q.x)
			if (q.y > floor) q.y = floor
			const min = behind(q.y)
			if ((q.x - player.x) * back < min) q.x = player.x + back * min
			// Nor into a wall: pushed out of the side it's nearest
			for (const p of solids) {
				if (q.x <= p.x || q.x >= p.x + p.w || q.y <= p.y || q.y >= p.y + (p.depth ?? 0)) continue
				q.x = q.x - p.x < p.x + p.w - q.x ? p.x : p.x + p.w
			}
		}
	}

	/**
	 * Blip with his eyes, squashed to a size, made at art resolution and
	 * kept: drawn straight onto the 2× canvas, a stretched sprite would land
	 * on half pixels and leave slivers. Only the body squashes; the stem keeps
	 * its height.
	 */
	/** His two eyes in his art: the columns each takes up, and its middle. */
	const SQUASH_EYES = [
		{ from: 0, to: 11, x: 5, y: 34.5 },
		{ from: 11, to: art.BLIP_BODY.w, x: 17.5, y: 34.5 },
	]
	const squashCache = new Map<string, { canvas: HTMLCanvasElement; covers: (x: number, y: number) => boolean }>()
	function squashedBlip(body: CanvasImageSource, eyes: CanvasImageSource, eye: string, w: number, bodyH: number) {
		const key = `${w}x${bodyH}:${eye}`
		const cached = squashCache.get(key)
		if (cached) return cached
		const { w: bw0, h: bh0 } = art.BLIP_BODY
		const NECK = art.BLIP_NECK
		const canvas = document.createElement('canvas')
		canvas.width = w
		canvas.height = NECK + bodyH
		const g = canvas.getContext('2d', { willReadFrequently: true })
		if (!g) throw new Error('No 2D canvas')
		g.imageSmoothingEnabled = false
		g.drawImage(body, 0, 0, bw0, NECK, 0, 0, w, NECK)
		g.drawImage(body, 0, NECK, bw0, bh0 - NECK, 0, NECK, w, bodyH)
		// His eyes keep their own shape, stretched they'd lose or double a
		// row or column: each one only moves, to where its middle's squashed to
		const sy = bodyH / (bh0 - NECK)
		for (const eye of SQUASH_EYES) {
			const x = Math.round(eye.x * (w / bw0 - 1))
			const y = Math.round((eye.y - NECK) * (sy - 1))
			g.drawImage(eyes, eye.from, NECK, eye.to - eye.from, bh0 - NECK, eye.from + x, NECK + y, eye.to - eye.from, bh0 - NECK)
		}
		const alpha = g.getImageData(0, 0, canvas.width, canvas.height).data
		const covers = (x: number, y: number) =>
			x >= 0 && y >= NECK && x < canvas.width && y < canvas.height && alpha[(y * canvas.width + x) * 4 + 3] > 0
		const made = { canvas, covers }
		squashCache.set(key, made)
		return made
	}

	/** Asleep: left alone long enough. */
	function asleep() {
		return player.idle >= SLEEP_AFTER
	}

	/** Woken by a key: eyes open, a start, a moment to come round. */
	function wake() {
		player.idle = 0
		player.waking = WAKE_TICKS
		blink([3, 2, 2, 1, 1])
		player.squash = Math.max(player.squash, 6)
		player.leanSpeed += 2
		popup('!', player.x, player.y - 52, art.GOLD_LIGHT)
		if (!player.woken) hintUntil = tick + 600
		player.woken = true
		zs.length = 0
	}

	/** Where he last peeked over an edge, so it's once each time he stops there. */
	let peekedAt = -Infinity

	/**
	 * Stood at the edge of his ground, facing it, how far down it goes past
	 * it: to the ground below, or Infinity, a pit. 0 if he's not at an edge,
	 * or there's ground beside it about as high, or higher.
	 */
	function edgeDrop() {
		const on = player.platform
		if (!on) return 0
		const f = player.facing
		const edge = f > 0 ? on.x + on.w : on.x
		const near = (edge - player.x) * f
		// (He can stand a little way out over it, on the edge of his feet)
		if (near < -FOOT || near > PEEK.near) return 0
		const x = edge + f * 10
		let below = Infinity
		for (const p of platforms) {
			if (p.mover || x < p.x || x > p.x + p.w) continue
			const top = topAt(p, x)
			if (top < player.y + PEEK.least) return 0
			below = Math.min(below, top)
		}
		return below - player.y
	}

	/** Stood about, left alone: now and then something to pass the time, till he's moved or nods off. */
	function passTime() {
		const calm = player.platform !== null && !asleep() && player.waking === 0 && player.idle > 0 && Math.abs(player.vx) < 0.05 && player.pose === 'stand' && !player.held && !player.sling && !player.zip && player.hurt === 0
		if (!calm) {
			player.idleAct = null
			player.idleWait = IDLE.after
			return
		}
		const a = player.idleAct
		if (!a) {
			// Stopped at the edge of a drop: a peek over it, once here
			if (player.idle >= PEEK.after && Math.abs(player.x - peekedAt) > 4) {
				const drop = edgeDrop()
				if (drop > 0) {
					peekedAt = player.x
					player.idleAct = { kind: 'peek', age: 0, beat: 0, big: drop >= PEEK.big }
					return
				}
			}
			if (--player.idleWait > 0) return
			// A dance or a look round; left alone a long while, now and then a nod
			const kinds: IdleKind[] = ['dance', 'look']
			const kind = player.idle >= IDLE.nodAfter && Math.random() < IDLE.nodChance ? 'nod' : kinds[Math.floor(Math.random() * kinds.length)]
			// Nods and dances start on the next beat
			player.idleAct = { kind, age: 0, beat: music.groove(1).count + 1 }
			return
		}
		a.age++
		if (a.kind === 'peek' && player.platform) {
			const on = player.platform
			const f = player.facing
			// The edges of the ground he's on now (it may be carrying him), and
			// how far he can go back from it still with his feet on it
			const edge = f > 0 ? on.x + on.w : on.x
			const far = f > 0 ? on.x : on.x + on.w
			const room = () => (player.x - f * FOOT - far) * f - PEEK.footing
			const moving = !!(on.mover || on.moves || on.leaving !== undefined)
			// His back foot, the one he stands on, on the ground: shuffled back to it
			const back = player.x - f * (art.BLIP_HIPS.right - art.BLIP_FEET.x)
			if (a.age < PEEK.lean && (edge - back) * f < PEEK.footing && room() >= 0.5) player.x -= f * 0.5
			if (a.big && a.age === PEEK.scareAt) {
				popup('!', player.x, player.y - 52, art.PAPER)
				// Back from it, far enough his front foot's on the ground too; on
				// ground that moves he holds still, and never steps off the far side
				const front = player.x + f * (art.BLIP_FEET.x - art.BLIP_HIPS.left)
				a.hop = moving ? 0 : Math.min(Math.max(0, room()), Math.max(PEEK.hop, (front - edge) * f + PEEK.footing))
			}
			// Scared, a step back from it
			if (a.big && a.hop && a.age >= PEEK.scareAt && a.age < PEEK.scareAt + 6) player.x -= (f * a.hop) / 6
			peekedAt = player.x
		}
		const done =
			a.kind === 'peek'
				? a.age >= (a.big ? PEEK.scareAt + PEEK.scared : PEEK.lean + PEEK.look + PEEK.back)
				: a.kind === 'look'
					? a.age >= IDLE.look
					: music.groove(1).count - a.beat >= (a.kind === 'nod' ? IDLE.nodBeats : IDLE.danceBeats)
		if (done) {
			player.idleAct = null
			player.idleWait = IDLE.gapLeast + Math.floor(Math.random() * (IDLE.gapMost - IDLE.gapLeast))
		}
	}

	/** Through keyframes ([when, value], when 0 to 1, in order), eased between them. */
	function keyed(t: number, keys: [number, number][]) {
		if (t <= keys[0][0]) return keys[0][1]
		for (let i = 1; i < keys.length; i++) {
			const [t1, v1] = keys[i]
			if (t > t1) continue
			const [t0, v0] = keys[i - 1]
			const k = (t - t0) / (t1 - t0 || 1)
			return v0 + (v1 - v0) * k * k * (3 - 2 * k)
		}
		return keys[keys.length - 1][1]
	}

	/**
	 * How he's passing the time now: turned round his feet (back, up, is
	 * more), dropped down (pixels), where his pupils look, and a foot kicked
	 * out, front or back, and how far out and up.
	 */
	function idlePose(): IdlePose {
		const a = player.idleAct
		if (!a) return STILL
		if (a.kind === 'peek') {
			const t = a.age
			if (a.big && t >= PEEK.scareAt) {
				// Snapped back from it, leaning away, trembling, looking anywhere else
				const s = t - PEEK.scareAt
				const snap = Math.min(1, s / 7)
				const shake = s < 24 ? Math.sin(s * 2.4) * 0.015 : 0
				return { angle: -0.2 * (1 - snap) + 0.05 * snap * (1 - clamp((s - 30) / 25, 0, 1)) + shake, drop: 0, lx: 1, ly: 0, kick: null, pivot: art.BLIP_HIPS.right }
			}
			// On his back foot, his front one up out over the edge, leaning out over it from his back foot, looking down
			const ease = (k: number) => {
				const c = clamp(k, 0, 1)
				return c * c * (3 - 2 * c)
			}
			const k = ease(t / PEEK.lean) * (a.big ? 1 : 1 - ease((t - PEEK.lean - PEEK.look) / PEEK.back))
			return { angle: -0.2 * k, drop: 0, lx: k > 0.3 ? -1 : 0, ly: Math.round(2 * k), kick: { front: true, out: Math.round(4 * k), lift: Math.round(4 * k) }, pivot: art.BLIP_HIPS.right }
		}
		if (a.kind === 'look') {
			// Up, leaning back; down, leaning over; round behind him, and ahead again
			const t = a.age / IDLE.look
			return {
				angle: keyed(t, [[0, 0], [0.12, 0.13], [0.32, 0.13], [0.46, -0.11], [0.62, -0.11], [0.72, 0], [1, 0]]),
				drop: 0,
				lx: Math.round(keyed(t, [[0.7, 0], [0.74, 1], [0.84, 1], [0.87, -1], [0.95, -1], [0.98, 0]])),
				ly: Math.round(keyed(t, [[0, 0], [0.08, -2], [0.34, -2], [0.42, 0], [0.47, 2], [0.62, 2], [0.7, 0]])),
				kick: null,
			}
		}
		const g = music.groove(1)
		const n = g.count - a.beat
		if (n < 0) return STILL
		const p = g.phase
		if (a.kind === 'nod') {
			// Down sharp on the beat, back up through most of it, his eyes down with it
			const k = p < 0.15 ? p / 0.15 : Math.max(0, 1 - (p - 0.15) / 0.6)
			return { angle: -0.12 * k, drop: Math.round(2 * k), lx: 0, ly: k > 0.4 ? 1 : 0, kick: null }
		}
		// Dancing: a foot kicked out on each beat, the front one out in front,
		// leaning back, then the back one out behind, leaning over; low, as any
		// higher it's lost against his body
		const k = p < 0.5 ? Math.sin((Math.PI * p) / 0.5) : 0
		const front = n % 2 === 0
		return { angle: (front ? 0.07 : -0.07) * k, drop: -Math.round(k), lx: 0, ly: 0, kick: { front, out: Math.round(12 * k), lift: Math.round(4 * k) } }
	}

	function blink(frames: number[]) {
		player.blinkFrames = frames
		player.blinkAt = 0
	}

	function eyeFrame() {
		return player.blinkFrames[player.blinkAt] ?? 0
	}

	function animatePlayer() {
		const grounded = player.platform !== null
		// On a xylophone bar, drawn back on the middle of its top; easing there, and back off it
		const perch = player.platform?.kind === 'key' ? Math.round((player.platform.depth ?? 0) / 2) : 0
		player.perch += Math.max(-PERCH_EASE, Math.min(PERCH_EASE, perch - player.perch))
		const speed = Math.abs(player.vx)
		if (grounded && speed > 0.3 && player.pose !== 'slide') {
			// Crouched, little quick steps
			const before = Math.floor(player.stride / Math.PI)
			player.stride += player.pose === 'crouch' ? 0.2 + speed * 0.06 : 0.13 + speed * 0.07
			// Flat out, a little dust kicks up behind each foot as it lands
			if (Math.floor(player.stride / Math.PI) > before && runPace() > 0.7) {
				for (let i = 0; i < 3; i++) {
					bits.push({
						x: player.x + player.facing * (2 + Math.random() * 4),
						y: player.y - 1,
						vx: -player.facing * (0.6 + Math.random() * 1.4),
						vy: -0.6 - Math.random() * 1.2,
						life: 8 + Math.floor(Math.random() * 8),
						colour: i % 2 ? BLOCK_LIGHT : art.PAPER,
						floor: player.y,
					})
				}
			}
		} else player.stride = 0
		// Ease into a pose and out of it: quick to get down, a touch slower up
		const ease = (from: number, to: number) => from + (to - from) * (to > from ? 0.4 : 0.25)
		// Holding down in the air he tucks up, but not flying fast (flung, or
		// bounced high): then the air has his legs, down or not
		const tucked = !grounded && player.down && !player.stomping && !player.sling && !player.ladder && Math.hypot(player.vx, player.vy) < AIR_TRAIL.from // FOREST: was without !player.ladder
		player.crouched = ease(player.crouched, player.pose === 'crouch' || asleep() || tucked ? 1 : 0)
		player.slid = ease(player.slid, player.pose === 'slide' ? 1 : 0)
		moveCape()
		if (player.squash > 0) player.squash--
		if (player.kick && (++player.kick.age > 12 || player.platform || player.zip)) player.kick = null
		// The stem trails behind with speed, on a spring, so it wobbles when
		// Blip stops; each step jolts it a little
		// (on a zipline the stem's hooked on, so it holds still)
		// (asleep, his stem droops forward)
		const trail = player.zip ? 0 : asleep() ? -2.5 : speed * 0.45 + (player.vy < -1 ? 1 : 0)
		player.leanSpeed += (trail - player.lean) * 0.18
		player.leanSpeed *= 0.78
		player.lean += player.leanSpeed
		if (player.blinkAt < player.blinkFrames.length) player.blinkAt++
		player.blinkIn--
		if (player.blinkIn < 0) {
			// Now and then a double blink
			blink(Math.random() < 0.2 ? [...BLINK, ...BLINK] : BLINK)
			player.blinkIn = 150 + Math.floor(Math.random() * 150)
		}
		passTime()
		// Asleep, eyes shut
		if (asleep()) {
			player.blinkFrames = [3]
			player.blinkAt = 0
			player.blinkIn = 90
		}
	}

	function movePlayer() {
		let right = isDown('ArrowRight', 'd', 'D')
		let left = isDown('ArrowLeft', 'a', 'A')
		let up = isDown('ArrowUp', ' ', 'w', 'W')
		let down = isDown('ArrowDown', 's', 'S')
		// FOREST: held still, for the story; knocked out
		if (forest.ON && STORY.locked) right = left = up = down = false
		if (forest.ON && STORY.out) player.idle = SLEEP_AFTER
		// Left alone and still on the ground he nods off; a key wakes him.
		// He starts the level asleep, and wakes by himself soon after.
		if (!player.woken && asleep() && tick >= WAKE_AT_START) wake()
		if (right || left || up || down) {
			if (asleep()) wake()
			player.idle = 0
		} else if (player.platform && Math.abs(player.vx) < 0.05) player.idle++
		// Coming round, he doesn't do as he's told yet
		if (player.waking > 0) {
			player.waking--
			right = left = up = down = false
		}
		player.down = down
		if (player.blink > 0) player.blink--
		if (player.hurt > 0) player.hurt--
		if (player.flight > 0) {
			player.flight--
			if (player.flight === 0) {
				music.playNote('bell', 'G5', 0.12, 0.3)
				music.playNote('bell', 'C5', 0.12, 0.4, 0.1)
			}
		}
		if (player.power > 0) {
			player.power--
			// A trail of notes off him all the while
			if (tick % 3 === 0) addNote(player.x + (Math.random() - 0.5) * 20, player.y - 10 - Math.random() * 20, -player.vx * 0.1, -0.6, 24)
			if (player.power === 0) {
				// Worn off: back to the song's own time, winding down
				music.setTempo(1)
				music.playNote('xylophone', 'C6', 0.18, 0.2)
				music.playNote('xylophone', 'G5', 0.18, 0.2, 0.08)
				music.playNote('xylophone', 'C5', 0.2, 0.3, 0.16)
			}
		}
		// Off a zipline or a rope he swings back upright
		if (!player.zip && !player.rope) player.swing *= 0.8
		if (player.sling) {
			flySling()
			player.upHeld = up
			player.downHeld = down
			return
		}
		// In the mime's hand he goes where it goes; every jump's a wriggle to get free.
		// Asleep, being grabbed wakes him
		if (player.held) {
			if (asleep()) wake()
			if (up && !player.upHeld) {
				player.held.wriggles++
				player.squash = Math.max(player.squash, 4)
			}
			player.x = player.held.x
			player.y = player.held.y
			player.flung = false
			player.vx = 0
			player.vy = 0
			player.platform = null
			player.stomping = false
			player.upHeld = up
			player.downHeld = down
			return
		}
		if (player.zip) {
			rideZip(up, down)
			player.upHeld = up
			player.downHeld = down
			return
		}
		if (player.rope) {
			swingRope(left, right, up, down)
			player.upHeld = up
			player.downHeld = down
			return
		}
		// FOREST: on a ladder, or getting on one
		if (player.ladder || grabLadder(up, down)) {
			climbLadder(left, right, up, down)
			player.upHeld = up
			player.downHeld = down
			return
		}
		// Down on a thin platform drops through it
		if (down && !player.downHeld && player.platform && DROP_THROUGH.has(player.platform.kind)) {
			player.dropFrom = player.platform
			player.dropUntil = tick + DROP_TICKS
			player.platform = null
			player.vy = 1
			player.jumps = 1
			player.pose = 'stand'
			// Held, it's not a stomp as well
			player.downHeld = true
		}
		// Pressing down in mid-air (not holding it from before) stomps
		if (down && !player.downHeld && !player.platform && !player.stomping) {
			player.stomping = true
			player.stompOnBeat = music.onBeat()
			player.vy = Math.max(player.vy, STOMP_START * (player.stompOnBeat ? BEAT_STOMP : 1))
			player.vx *= 0.4
			if (player.stompOnBeat) onTheBeat(player.x, player.y - 20)
		}
		player.downHeld = down

		// The slope under him, as how much it pulls him to the right, and how
		// much he's going downhill (more than 0) or uphill (less than 0)
		const slope = player.platform ? slopeAt(player.platform, player.x) : 0
		const pull = slope / Math.hypot(1, slope)
		const downhill = pull * (Math.sign(player.vx) || player.facing)

		// Down on the ground: a slide if he's going fast, a crouch if not. A
		// slide runs on till it's too slow, then he's crouched; let go of down
		// and he stands up. Downhill it takes less to get a slide going
		if (!player.platform) player.stompSlide = false
		if (player.stompSlide && player.pose === 'slide') {
			// Stomped into a slide: it runs on till it's spent, down held or not
			if (Math.abs(player.vx) < SLIDE_END) {
				player.stompSlide = false
				player.pose = down ? 'crouch' : 'stand'
			}
		} else if (!player.platform || !down) player.pose = 'stand'
		else if (player.pose === 'stand') {
			if (Math.abs(player.vx) > SLIDE_SPEED * (1 - clamp(downhill * 1.5, 0, 0.6))) {
				player.pose = 'slide'
				player.vx = clamp(player.vx * SLIDE_PUSH, -MAX_SPEED * SLIDE_PUSH, MAX_SPEED * SLIDE_PUSH)
				player.squash = Math.max(player.squash, 4)
				dust(player.x, player.y)
			} else player.pose = 'crouch'
		} else if (player.pose === 'slide' && Math.abs(player.vx) < SLIDE_END) player.pose = 'crouch'

		// Against a wall in the air: he can slide down it and jump off it
		const wall = player.platform ? 0 : touchingWall()
		if (wall) {
			player.wallSide = wall
			player.wallTime = 0
			player.wallX = player.x + wall * HALF
		} else player.wallTime++
		if (player.wallLock > 0) player.wallLock--
		// Just after a wall jump, pushing back at that wall does nothing
		const pushRight = right && !(player.wallLock > 0 && player.wallSide === 1)
		const pushLeft = left && !(player.wallLock > 0 && player.wallSide === -1)

		const facing = player.facing
		if (player.pose === 'slide') {
			// No running in a slide, it just glides; pushing against it brakes
			const against = (right && player.vx < 0) || (left && player.vx > 0)
			player.vx *= against ? 0.94 : SLIDE_FRICTION
			// Downhill a slide picks up speed, uphill it soon runs out
			player.vx = clamp(player.vx + G * SLOPE_PULL_SLIDE * pull, -SLIDE_MAX, SLIDE_MAX)
			if (tick % 6 === 0 && Math.abs(player.vx) > 2) dust(player.x + player.facing * 6, player.y)
		} else if (pushRight && !pushLeft) {
			player.vx += ACCEL + G * SLOPE_PULL_RUN * pull
			player.facing = 1
		} else if (pushLeft && !pushRight) {
			player.vx -= ACCEL - G * SLOPE_PULL_RUN * pull
			player.facing = -1
		} else if (player.wallLock === 0 && !player.flung) {
			player.vx *= FRICTION
			if (Math.abs(player.vx) < 0.1) player.vx = 0
		}
		// A little squish on turning round
		if (player.facing !== facing && player.platform) player.squash = Math.max(player.squash, 4)
		if (player.pose === 'crouch') {
			// Crouched he waddles: whatever speed he had drains off to a slow walk
			if (Math.abs(player.vx) > CROUCH_SPEED) player.vx *= 0.88
		} else if (player.stomping) {
			// Straight down, with only a little steering
			player.vx = clamp(player.vx, -1.2, 1.2)
		} else if (player.pose !== 'slide' && !player.flung) {
			// Faster downhill, slower up. Faster than he can run, off a
			// zipline say, it wears off rather than stopping dead
			const most = MAX_SPEED * (1 + downhill * (downhill > 0 ? SLOPE_FAST : SLOPE_SLOW))
			if (Math.abs(player.vx) > most) player.vx = Math.sign(player.vx) * Math.max(most, Math.abs(player.vx) - 0.25)
		}

		// Walked off the end
		const on = player.platform
		if (on && (player.x + FOOT < on.x || player.x - FOOT > on.x + on.w)) {
			player.platform = null
			// FOREST: onto what carries on from it there, at his feet (a deck's end onto its bridge)
			const next = forest.ON && platforms.find((q) => q !== on && !q.mover && player.x >= q.x && player.x <= q.x + q.w && Math.abs(topAt(q, player.x) - player.y) < 4)
			if (next) {
				player.platform = next
				player.y = topAt(next, player.x)
			}
		}
		if (on && !player.platform) {
			// Off the end of a slope he carries on the way it was going
			player.vy = player.groundVy
			// For a moment he can still jump as if he were on it
			player.coyoteUntil = tick + COYOTE
		}
		// Too late: the jump off the ground is gone, his air jump is left
		if (player.coyoteUntil >= 0 && tick > player.coyoteUntil) {
			if (!player.platform) player.jumps = Math.max(player.jumps, 1)
			player.coyoteUntil = -1
		}
		if (!player.platform) {
			// Jumping up into a wall he keeps going, sliding up it; once
			// he's over the top of a jump he comes down quicker than he went up
			const rising = wall !== 0 && player.vy < 0 && !player.stomping
			if (player.vy < -APEX.below) player.rose = true
			const apex = player.rose && Math.abs(player.vy) < APEX.below
			const gravity = player.stomping
				? G * 2.5
				: rising
					? G * WALL_RISE_GRAVITY
					: apex
						? G * APEX.gravity
						: player.vy >= 0
							? G * FALL_GRAVITY
							: G
			player.vy = Math.min(player.vy + gravity, player.stomping ? STOMP_FALL : MAX_FALL)
			if (rising && tick % 6 === 0) dust(player.x + wall * HALF, player.y - 4, -wall as -1 | 1)
		}
		// Pushing into a wall in the air his feet go on it, and on the way
		// down he slides down it slowly
		player.wallHold = wall !== 0 && !player.stomping && ((wall === 1 && right) || (wall === -1 && left))
		player.wallSliding = player.wallHold && player.vy > 0
		if (player.wallSliding) {
			player.vy = Math.min(player.vy, WALL_SLIDE)
			if (tick % 10 === 0) dust(player.x + wall * HALF, player.y - 6, -wall as -1 | 1)
		}

		// A jump pressed a moment too soon, just before landing or reaching a
		// wall, is kept, and happens as soon as it can
		if (up && !player.upHeld) {
			player.jumpUntil = tick + JUMP_BUFFER
			// Judged as it's pressed, even if it happens a moment later
			player.jumpOnBeat = music.onBeat()
		}
		const jumped = tick <= player.jumpUntil
		if (jumped && !player.platform && player.wallTime <= WALL_GRACE) {
			player.jumpUntil = -1
			// A wall jump: kicked up and away, with his air jump back, and
			// as many again off the next wall
			player.vy = jumpSpeed()
			player.vx = -player.wallSide * WALL_KICK
			player.facing = -player.wallSide
			player.jumps = 1
			player.wallLock = WALL_LOCK
			player.wallTime = 99
			player.stomping = false
			player.wallHold = false
			player.wallSliding = false
			// His feet stay on the wall a moment as he springs off it, his
			// stem whips, and the wall puffs where he kicked
			player.kick = { age: 0, x: player.wallX, y: player.y }
			player.squash = 0
			player.leanSpeed += 1.6
			dust(player.wallX, player.y - 3, -player.wallSide as -1 | 1)
			for (let i = 0; i < 6; i++) {
				bits.push({
					x: player.wallX - player.wallSide,
					y: player.y - 2 - Math.random() * 8,
					vx: -player.wallSide * (0.4 + Math.random() * 1.4),
					vy: -0.5 - Math.random() * 1.5,
					life: 10 + Math.floor(Math.random() * 8),
					colour: i % 2 ? BLOCK_LIGHT : art.PAPER,
				})
			}
		} else if (jumped && (player.jumps < (player.caped ? 2 : 1) || player.flight > 0)) {
			// (Without his cape, only off the ground)
			// Two jumps before landing again; in the gold cape, as many as he likes, a glint off it each time
			if (player.jumps >= 2) {
				music.playNote('bell', FLAP_NOTES[player.jumps % FLAP_NOTES.length], 0.05, 0.15)
				for (let i = 0; i < 5; i++)
					bits.push({ x: player.x - player.facing * 8, y: player.y - 20 - Math.random() * 10, vx: -player.facing * Math.random() * 1.2, vy: 0.4 + Math.random() * 1.2, life: 10 + Math.floor(Math.random() * 8), colour: i % 2 ? art.GOLD : art.GOLD_LIGHT })
			}
			player.jumpUntil = -1
			player.vy = jumpSpeed()
			player.jumps++
			player.platform = null
			player.pose = 'stand'
			player.stomping = false
		}
		player.upHeld = up

		const oldX = player.x
		const oldY = player.y
		player.x += player.vx
		player.y += player.vy

		// On the ground he follows it up and down hills, unless it drops
		// away over a crest faster than he can follow: then he's off it
		if (player.platform) {
			const p = player.platform
			const top = topAt(p, player.x)
			if (p.hills && !p.clings && top - oldY - player.groundVy > G * 1.5) { // FOREST: was without !p.clings
				player.platform = null
				player.vy = player.groundVy
				player.y = oldY + player.vy
				player.coyoteUntil = tick + COYOTE
			} else {
				player.groundVy = top - oldY
				player.y = top
			}
		}

		let stomped: Enemy | null = null
		if (player.vy > 0) {
			// Landing on a spearfish bounces off it
			// (a stomp moves so far each tick that it checks the whole way down)
			const reach = player.stomping ? player.vy : 0
			const feet = { l: player.x - 11, r: player.x + 11, t: player.y - 7 - reach, b: player.y }
			for (const e of enemies) {
				if (e.dead || !e.awake) continue
				const k = ENEMY_KINDS[e.kind]
				if (overlaps(feet, { l: e.x - k.half + 1, r: e.x + k.half - 1, t: e.y - k.tall, b: e.y })) {
					player.vy = Math.min(-player.vy, JUMP * 0.6)
					// Off it, his air jump's back
					player.jumps = 1
					stomped = e
					e.hp--
					if (e.hp > 0) {
						// Not beaten yet: it flinches, flashing, and comes on faster, cross
						e.flash = 30
						e.vx *= 1.6
						player.y = e.y - k.tall
						music.playNote('kick', 'C4', 0.5)
						addScore(100, e.x, e.y - k.tall - 3)
						break
					}
					e.dead = true
					e.vx = 0
					e.vy = -2
					addScore(k.points, e.x, e.y - 15)
					if (player.stomping) {
						player.stomping = false
						shake = Math.max(shake, 6)
						debris(e.x, e.y - 4, [art.INK, art.PAPER, art.RED])
					}
					break
				}
			}
		}
		// Run into an enemy any other way and it hurts; with the plectrum's
		// power, it's the enemy that goes flying
		if (!player.sling && (player.hurt === 0 || player.power > 0)) {
			const body = { l: player.x - 10, r: player.x + 10, t: player.y - 32, b: player.y - 2 }
			for (const e of enemies) {
				if (e.dead || !e.awake || e === stomped) continue
				const k = ENEMY_KINDS[e.kind]
				if (overlaps(body, { l: e.x - k.half, r: e.x + k.half, t: e.y - k.tall, b: e.y })) {
					if (player.power > 0) {
						knockOut(e)
						continue
					}
					hurt(e)
					break
				}
			}
		}
		if (player.vy > 0) {
			const p = landing(oldX, oldY, player.x, player.y, FOOT, tick < player.dropUntil ? player.dropFrom : null)
			if (p) land(p)
		}
		// Coming down just past the top corner of a block, his body over its
		// edge but his feet not on it, he's nudged over onto it
		if (player.vy > 0 && !player.platform) {
			for (const w of walls) {
				const side = w.blocks === 'right' ? 1 : -1
				const past = (player.x - (w.x - side * HALF)) * side
				if (past <= 0 || past >= HALF * 2 || oldY - 1 > w.top) continue
				for (let dx = 1; dx <= HALF - FOOT + 1; dx++) {
					const p = landing(oldX + side * dx, oldY, player.x + side * dx, player.y, FOOT)
					if (!p) continue
					player.x += side * dx
					land(p)
					break
				}
				if (player.platform) break
			}
		}

		// Walls: stopped HALF short of the face, whether he comes at it from
		// the side or down past its top
		for (const w of walls) {
			const overlapsWall = player.y - HEAD_H < w.bottom && player.y - 1 > w.top
			if (!overlapsWall) continue
			const fromAbove = oldY - 1 <= w.top
			if (w.blocks === 'right' && (player.x > oldX || fromAbove)) {
				const stop = w.x - HALF
				if (player.x > stop && (oldX <= stop || (fromAbove && player.x < w.x))) {
					player.x = stop
					player.vx = 0
				}
			}
			if (w.blocks === 'left' && (player.x < oldX || fromAbove)) {
				const stop = w.x + HALF
				if (player.x < stop && (oldX >= stop || (fromAbove && player.x > w.x))) {
					player.x = stop
					player.vx = 0
				}
			}
		}

		// Bumping his head on the underside of something. Only just under its
		// corner, he's nudged out from under it instead and carries on up.
		if (player.vy < 0) {
			const under = (x: number, c: Ceiling) => x + HEAD_HALF > c.left && x - HEAD_HALF < c.right
			const hits = (x: number) =>
				ceilings.filter((c) => under(x, c) && oldY - HEAD_H >= c.y && player.y - HEAD_H < c.y)
			const hit = hits(player.x)
			if (hit.length) {
				const c = hit[0]
				const nudges = [c.right + HEAD_HALF - player.x, c.left - HEAD_HALF - player.x]
					.filter((dx) => Math.abs(dx) <= CORNER_NUDGE && !hits(player.x + dx).length && !walled(player.x, player.x + dx))
					.sort((a, b) => Math.abs(a) - Math.abs(b))
				if (nudges.length) {
					player.x += nudges[0]
				} else {
					player.y = Math.max(...hit.map((h) => h.y)) + HEAD_H
					player.vy = 0
				}
			}
		}

		// Coming down with his flag over a zipline hooks him onto it
		if (!player.platform) tryHook(oldX, oldY, facing)
		// And over a rope, catches it
		if (!player.platform && !player.zip) tryRope()

		// Fell off the world: back to the last solid ground, dropping in from above
		if (player.y > FALL_LIMIT) dropIn(player.safe.x, player.safe.y)
	}

	/** Back on the ground at (x, y), dropping in from above, blinking. */
	function dropIn(x: number, y: number) {
		player.x = x
		player.y = y - 110
		player.vx = 0
		player.vy = 0
		player.platform = null
		player.zip = null
		player.rope = null
		player.ladder = null
		player.blink = 90
		player.stomping = false
	}

	/** Run into by Blip with the plectrum's power: knocked flying, spinning, for all its points. */
	function knockOut(e: Enemy) {
		const k = ENEMY_KINDS[e.kind]
		e.dead = true
		e.hp = 0
		e.vx = (Math.sign(e.x - player.x) || player.facing) * 3
		e.vy = -5
		addScore(k.points, e.x, e.y - 15)
		shake = Math.max(shake, 6)
		music.playNote('kick', 'C4', 0.6)
		music.playNote('crash', 'C4', 0.2, 0.8)
		debris(e.x, e.y - 6, RAINBOW)
		noteBurst(e.x, e.y - 8, 8)
	}

	/** The gold cape, put on: his cape gold, flying, for a while. */
	function goldCape() {
		player.flight = FLIGHT_TICKS
		;['G4', 'C5', 'E5', 'G5', 'C6'].forEach((note, i) => music.playNote('bell', note, 0.14, 0.4, i * 0.06))
		popup('FLY!', player.x, player.y - 50, art.GOLD_LIGHT)
		noteBurst(player.x, player.y - 16, 12)
	}

	/** The rainbow plectrum, picked up: the power, and double time. */
	function powerUp() {
		player.power = POWER_TICKS
		player.hurt = 0
		music.setTempo(POWER_TEMPO)
		;['C5', 'E5', 'G5', 'C6', 'E6', 'G6'].forEach((note, i) => music.playNote('xylophone', note, 0.2, 0.25, i * 0.05))
		music.playNote('crash', 'C4', 0.18, 1.2)
		popup('ROCK OUT!', player.x, player.y - 50, art.GOLD_LIGHT)
		noteBurst(player.x, player.y - 16, 16)
		shake = Math.max(shake, 6)
	}

	/**
	 * The rainbow plectrum, floating, bobbing, glinting: its stripes run
	 * through it. Gone once it's picked up; back when the power's worn off
	 * and it's out of sight, for another go.
	 */
	function plectrum(x: number, y: number) {
		const { w, h } = PLECTRUM_SIZE
		let taken = false
		// Each pixel of it: 0 outside, 1 its ink edge, 2 inside
		const shape = Array.from({ length: h }, (_, py) =>
			Array.from({ length: w }, (_, px) => {
				const inside = (ix: number, iy: number) => {
					const cx = ix + 0.5 - w / 2
					const cy = iy + 0.5
					if (cy < 0 || cy > h - 0.5) return false
					// Round across the top, narrowing in a curve to a blunt point
					const half = cy < 4 ? (w / 2) * Math.sqrt(Math.max(0, 1 - ((4 - cy) / 4.6) ** 2)) : (w / 2) * (1 - ((cy - 4) / (h - 3.2)) ** 1.4)
					return Math.abs(cx) < half
				}
				if (!inside(px, py)) return 0
				return [-1, 1].some((d) => !inside(px + d, py) || !inside(px, py + d)) ? 1 : 2
			}),
		)
		return createController({
			init: () => ({
				id: 'plectrum',
				type: 'token',
				x: () => x - w / 2,
				y: () => Math.round(y - h / 2 + Math.sin(tick * 0.08) * 2.5),
				width: () => w,
				height: () => h,
			}),
			drawReach: 6,
			onEnterFrame: () => {
				if (taken) {
					if (player.power === 0 && Math.abs(x - (camera.x + VIEW.w / 2)) > VIEW.w) taken = false
					return
				}
				const by = y + Math.sin(tick * 0.08) * 2.5
				if (!player.sling && Math.hypot(player.x - x, player.y - 16 - by) < 18) {
					taken = true
					powerUp()
				}
			},
			draw: ({ ctx }) => {
				if (taken) return
				for (let py = 0; py < h; py++) {
					for (let px = 0; px < w; px++) {
						const at = shape[py][px]
						if (!at) continue
						// Stripes slanting across it, running down through it
						const band = Math.floor((px + py * 1.5 - tick * 0.25) / 3)
						ctx.fillStyle = at === 1 ? art.INK : RAINBOW[((band % RAINBOW.length) + RAINBOW.length) % RAINBOW.length]
						ctx.fillRect(px, py, 1, 1)
					}
				}
				// A glint at its top left, and now and then a sparkle off it
				ctx.fillStyle = art.PAPER
				ctx.fillRect(3, 2, 2, 1)
				ctx.fillRect(2, 3, 1, 2)
				const s = tick % 50
				if (s < 8) {
					const sx = [w + 2, -3, w][Math.floor(tick / 50) % 3]
					const sy = [1, 6, h - 3][Math.floor(tick / 50) % 3]
					const r = s < 4 ? s >> 1 : (8 - s) >> 1
					ctx.fillRect(sx, sy - r, 1, r * 2 + 1)
					ctx.fillRect(sx - r, sy, r * 2 + 1, 1)
				}
			},
		})
	}

	/**
	 * Hurt by an enemy: a heart gone, knocked back away from it, and a while
	 * blinking that he can't be hurt again. With none left, he's back at the
	 * start, hearts full.
	 */
	function hurt(e: Enemy) {
		player.flung = false
		player.hearts--
		player.hurt = HURT_TICKS
		heartLost = 0
		shake = Math.max(shake, 8)
		music.playNote('bass', 'E2', 0.3, 0.25)
		music.playNote('square', 'A#2', 0.08, 0.18)
		if (player.hearts <= 0) {
			player.hearts = HEARTS
			const home = forest.ON ? forest.HOME : dj.ON ? dj.START_AT.x : wx(PLAYER_START.x) // DJ, FOREST: was wx(PLAYER_START.x)
			dropIn(home, standingAt(home))
			popup('ouch!', player.x, player.y + 70, art.RED)
			return
		}
		const away = Math.sign(player.x - e.x) || -player.facing
		player.vx = away * 4.5
		player.vy = JUMP * 0.75
		player.platform = null
		player.zip = null
		player.rope = null
		player.ladder = null
		player.stomping = false
		player.jumps = 1
		player.squash = 6
		blink(BLINK_HARD)
		popup('ouch!', player.x, player.y - 50, art.RED)
	}

	/** Whether a wall's in the way of his body going from x to `to`, where he is up and down. */
	function walled(x: number, to: number) {
		return walls.some((w) => {
			if (!(player.y - HEAD_H < w.bottom && player.y - 1 > w.top)) return false
			const stop = w.blocks === 'right' ? w.x - HALF : w.x + HALF
			return w.blocks === 'right' ? x <= stop && to > stop : x >= stop && to < stop
		})
	}

	/** The wall he's up against: 1 on his right, -1 on his left, 0 none. */
	function touchingWall() {
		for (const w of walls) {
			if (!(player.y - HEAD_H < w.bottom && player.y - 1 > w.top)) continue
			if (w.blocks === 'right' && Math.abs(player.x - (w.x - HALF)) < 1) return 1
			if (w.blocks === 'left' && Math.abs(player.x - (w.x + HALF)) < 1) return -1
		}
		return 0
	}

	/** Where a point of Blip's art (his hook, say) is in the world, when his feet are at (x, y) facing that way. */
	function hookAt(x: number, y: number, facing: number, point = HOOK) {
		return { x: x - (point.x - art.BLIP_FEET.x) * facing, y: y + point.y - art.BLIP_FEET.y }
	}

	/**
	 * Hooks him onto a zipline if it's come into the hook of his flag this
	 * tick: the top of the notch was over the wire, and the gap under it is
	 * on it or under it now.
	 */
	function tryHook(oldX: number, oldY: number, oldFacing: number) {
		const was = hookAt(oldX, oldY, oldFacing)
		const now = hookAt(player.x, player.y, player.facing, CATCH)
		for (const z of ziplines) {
			if (z.cool > 0 || now.x < z.x1 + 4 || now.x > z.x2 - 4) continue
			if (!(was.y < zipY(z, was.x) && now.y >= zipY(z, now.x))) continue
			// His speed carries on along the wire
			const slope = zipSlope(z, now.x)
			const a = Math.atan(slope)
			const u = player.vx * Math.cos(a) + player.vy * Math.sin(a)
			player.facing = Math.abs(u) > 0.5 ? Math.sign(u) : Math.sign(slope) || player.facing
			// Hung from the notch, from where he caught it, settling up
			const top = hookAt(player.x, player.y, player.facing)
			const settle = Math.max(0, zipY(z, top.x) - top.y)
			player.zip = { line: z, x: top.x, u, settle }
			// A jump pressed on the way down isn't saved up to throw him off
			player.jumpUntil = -1
			z.t = (now.x - z.x1) / (z.x2 - z.x1)
			// A slack wire bounces under him
			if (z.sag > 0) z.dv += Math.max(0, player.vy) * 0.45
			player.jumps = 0
			player.stomping = false
			player.pose = 'stand'
			player.platform = null
			player.squash = Math.max(player.squash, 4)
			return
		}
	}

	/** On a zipline: down it with the slope, till he lets go or runs out of wire. */
	function rideZip(up: boolean, down: boolean) {
		const ride = player.zip
		if (!ride) return
		const z = ride.line
		const a = Math.atan(zipSlope(z, ride.x))
		ride.u = clamp(ride.u + G * ZIP_PULL * Math.sin(a) - ride.u * ZIP_DRAG, -ZIP_MAX, ZIP_MAX)
		ride.x += ride.u * Math.cos(a)
		const t = clamp((ride.x - z.x1) / (z.x2 - z.x1), 0, 1)
		z.t = t
		if (z.sag > 0) {
			// The wire gives under him, most in the middle, on a spring
			z.dv += (z.sag * 4 * t * (1 - t) - z.d) * 0.12
			z.dv *= 0.8
			z.d += z.dv
		}
		const hookY = zipY(z, ride.x)
		const oldX = player.x
		const oldY = player.y
		player.x = ride.x + (HOOK.x - art.BLIP_FEET.x) * player.facing
		ride.settle *= 0.6
		player.y = hookY - (HOOK.y - art.BLIP_FEET.y) + Math.round(ride.settle)
		// Feet first the way he's going, more the faster
		const going = Math.sign(ride.u) || player.facing
		const tilt = ZIP_TILT.slow + (ZIP_TILT.fast - ZIP_TILT.slow) * Math.min(1, Math.abs(ride.u) / ZIP_MAX)
		player.swing += (-going * tilt - player.swing) * 0.15
		player.vx = player.x - oldX
		player.vy = player.y - oldY
		// Sparks off the hook when he's going
		if (Math.abs(ride.u) > 2.5 && tick % 2 === 0) {
			bits.push({
				x: ride.x,
				y: hookY,
				vx: -Math.sign(ride.u) * (0.4 + Math.random() * 1.2),
				vy: -Math.random() * 1.4,
				life: 8 + Math.floor(Math.random() * 6),
				colour: Math.random() < 0.5 ? art.PAPER : art.GOLD_LIGHT,
			})
		}
		// Jump off, drop off with down, or fly off the end
		const jumped = up && !player.upHeld
		const dropped = down && !player.downHeld
		if (jumped || dropped || ride.x <= z.x1 + 4 || ride.x >= z.x2 - 4) {
			player.zip = null
			z.cool = ZIP_COOL
			player.vx = ride.u * Math.cos(a)
			player.vy = ride.u * Math.sin(a)
			if (jumped) {
				player.vy = JUMP
				player.jumps = 1
			}
			// Let go of, a slack wire springs back up
			if (z.sag > 0) z.dv -= jumped ? 3 : 1.5
		}
	}

	// --- Ladders (FOREST) ---------------------------------------------------

	/**
	 * Gets on a ladder: up at it, from its foot or partway up it, in the air
	 * or not; or down at its top, stood on what it's up to.
	 */
	function grabLadder(up: boolean, down: boolean) {
		if (player.zip || player.rope || player.held || player.sling || player.pose === 'slide') return false
		for (const l of ladders) {
			if (Math.abs(player.x - l.x) > LADDER.reach) continue
			const onIt = up && player.y > l.top + 2 && player.y <= l.bottom + 2
			const atTop = down && !player.downHeld && player.platform && Math.abs(player.y - l.top) < 3
			if (!onIt && !atTop) continue
			player.ladder = l
			if (atTop) player.y = l.top + 2
			player.platform = null
			player.vx = 0
			player.vy = 0
			player.jumps = 0
			player.stomping = false
			player.pose = 'stand'
			player.jumpUntil = -1
			return true
		}
		return false
	}

	/**
	 * Climbing: up and down it, slowly, a foot up a rung and then the
	 * other; off the top or the foot onto what's there. Left or right steps
	 * off it, and with a jump, jumps off it.
	 */
	function climbLadder(left: boolean, right: boolean, up: boolean, down: boolean) {
		const l = player.ladder
		if (!l) return
		const side = (right ? 1 : 0) - (left ? 1 : 0)
		if (side !== 0) {
			player.ladder = null
			player.facing = side
			player.jumps = 1
			if (up && !player.upHeld) {
				player.vy = jumpSpeed() * 0.85
				player.vx = side * 2.5
			} else {
				player.vy = 0
				player.vx = side * 1.4
			}
			return
		}
		player.x += (l.x - player.x) * 0.4
		const step = (down ? LADDER.speed : 0) - (up ? LADDER.speed : 0)
		player.y += step
		player.vx = 0
		player.vy = step
		player.climbed += Math.abs(step)
		// Off the top, or the foot, onto what's there
		const end = player.y <= l.top ? l.top : player.y >= l.bottom ? l.bottom : null
		if (end === null) return
		player.y = end
		player.ladder = null
		const on = platforms.find((p) => !p.mover && player.x >= p.x && player.x <= p.x + p.w && Math.abs(topAt(p, player.x) - end) < 3)
		if (on) land(on)
		else player.jumps = 1
	}

	/** A rope's end, swinging, hung from where it is. */
	const ropeEnd = (r: Rope, along = r.length) => ({ x: r.x + Math.sin(r.angle) * along, y: r.y + Math.cos(r.angle) * along })

	/** Catches a rope if the hook of his flag's come up against one, falling or jumping, not too near its top. */
	function tryRope() {
		if (player.sling || player.held) return
		const hook = hookAt(player.x, player.y, player.facing, CATCH)
		for (const r of ropes) {
			if (r.cool > 0) continue
			const end = ropeEnd(r)
			const dx = end.x - r.x
			const dy = end.y - r.y
			const t = clamp(((hook.x - r.x) * dx + (hook.y - r.y) * dy) / (r.length * r.length), 0, 1)
			const at = t * r.length
			if (at < ROPE.top || Math.hypot(hook.x - (r.x + dx * t), hook.y - (r.y + dy * t)) > ROPE.reach) continue
			// His speed across it sets it swinging
			r.spin = (player.vx * Math.cos(r.angle) - player.vy * Math.sin(r.angle)) / at
			player.rope = { rope: r, at }
			player.jumpUntil = -1
			player.jumps = 0
			player.stomping = false
			player.pose = 'stand'
			player.platform = null
			player.squash = Math.max(player.squash, 4)
			music.playNote('pluck', 'G3', 0.14, 0.15)
			return
		}
	}

	/**
	 * Swinging on a rope: it swings as a pendulum, pushing left or right swings
	 * it harder that way; jump off with its swing and a jump. Holding down
	 * slides him down it to its plug; pressing down again there lets go.
	 */
	function swingRope(left: boolean, right: boolean, up: boolean, down: boolean) {
		const hang = player.rope
		if (!hang) return
		const r = hang.rope
		const push = (right ? 1 : 0) - (left ? 1 : 0)
		r.spin += (-G * Math.sin(r.angle) + push * ROPE.pump * Math.cos(r.angle)) / hang.at
		r.spin *= ROPE.keep
		r.angle += r.spin
		if (Math.abs(r.angle) > ROPE.most) {
			r.angle = Math.sign(r.angle) * ROPE.most
			r.spin = 0
		}
		if (push) player.facing = push
		const oldX = player.x
		const oldY = player.y
		const hook = ropeEnd(r, hang.at)
		player.x = hook.x + (HOOK.x - art.BLIP_FEET.x) * player.facing
		player.y = hook.y - (HOOK.y - art.BLIP_FEET.y)
		// Hanging down along it, turned round his hook
		player.swing = player.facing > 0 ? -r.angle : r.angle
		player.vx = player.x - oldX
		player.vy = player.y - oldY
		const jumped = up && !player.upHeld
		// Down slides him down it while held; pressed again at the bottom, he lets go
		const bottom = r.length - ROPE.end
		const dropped = down && !player.downHeld && hang.at >= bottom
		if (down && !dropped && hang.at < bottom) {
			const at = Math.min(bottom, hang.at + ROPE.slide)
			// Keeping his speed round, the swing slows as the rope gets longer
			r.spin *= hang.at / at
			const step = Math.floor(at / ROPE.noteEvery)
			if (step !== Math.floor(hang.at / ROPE.noteEvery)) music.playNote('pluck', ROPE_SLIDE_NOTES[Math.min(step, ROPE_SLIDE_NOTES.length - 1)], 0.08, 0.1)
			hang.at = at
		}
		if (jumped || dropped) {
			player.rope = null
			r.cool = ROPE.cool
			const speed = r.spin * hang.at
			player.vx = Math.cos(r.angle) * speed * ROPE.carry
			player.vy = -Math.sin(r.angle) * speed * ROPE.carry
			if (jumped) {
				player.vy = Math.max(JUMP * 1.4, Math.min(player.vy, 0) + JUMP * ROPE.jump)
				player.jumps = 1
			} else {
				// Off the bottom, downwards
				player.vy = Math.max(player.vy, 1)
				player.jumps = 1
			}
		}
	}

	/** Adds a rope hanging from (x, y), and draws it, a cable with a plug on its end; it swings by itself when he's not on it. */
	function addRope(x: number, y: number, length: number, colour = '#2b2b33', plug = '#c9ccd3') {
		const r: Rope = { id: `rope-${ropes.length}`, x, y, length, angle: 0, spin: 0, cool: 0, colour, plug }
		ropes.push(r)
		scene.addController(ropeController(r))
		return r
	}

	function ropeController(r: Rope) {
		const PAD = 12
		/** Where it bends, from top to bottom: held, straight to his hook, the rest hanging on from it, trailing. */
		const points = () => {
			const hang = player.rope?.rope === r ? player.rope : null
			const out: { x: number; y: number }[] = [{ x: r.x, y: r.y }]
			const n = 10
			let x = r.x
			let y = r.y
			let a = r.angle
			const step = r.length / n
			for (let i = 1; i <= n; i++) {
				const along = i * step
				if (hang && along <= hang.at) {
					const p = ropeEnd(r, along)
					x = p.x
					y = p.y
				} else {
					// The free end trails behind the swing, and hangs back towards straight down
					a += (-r.spin * 2.2 - a * (hang ? 0.35 : 0.08)) * (hang ? 1 : 0.5)
					x += Math.sin(a) * step
					y += Math.cos(a) * step
				}
				out.push({ x, y })
			}
			return out
		}
		return createController({
			init: () => ({
				id: r.id,
				type: 'zipline',
				x: () => r.x - r.length - PAD,
				y: () => r.y - PAD,
				width: () => r.length * 2 + PAD * 2,
				height: () => r.length + PAD * 2,
			}),
			onEnterFrame: () => {
				if (r.cool > 0) r.cool--
				if (player.rope?.rope === r) return
				// Not held: swinging down to still, a longer rope slower
				const reach = r.length * 0.66
				r.spin += (-G * Math.sin(r.angle)) / reach
				r.spin *= ROPE.keepFree
				r.angle += r.spin
			},
			draw: ({ ctx }) => {
				const ox = r.x - r.length - PAD
				const oy = r.y - PAD
				const pts = points()
				// The cable: two pixels, a pixel of shine along it
				ctx.fillStyle = r.colour
				for (let i = 1; i < pts.length; i++) {
					art.drawLine(ctx, Math.round(pts[i - 1].x - ox), Math.round(pts[i - 1].y - oy), Math.round(pts[i].x - ox), Math.round(pts[i].y - oy), 2)
				}
				// Where it's hung: a clamp
				ctx.fillStyle = art.INK
				ctx.fillRect(Math.round(r.x - ox) - 3, Math.round(r.y - oy) - 2, 6, 4)
				// The plug on the end, along the cable's last bit
				const end = pts[pts.length - 1]
				const before = pts[pts.length - 2]
				const a = Math.atan2(end.x - before.x, end.y - before.y)
				const at = (d: number) => ({ x: Math.round(end.x + Math.sin(a) * d - ox), y: Math.round(end.y + Math.cos(a) * d - oy) })
				ctx.fillStyle = art.INK
				for (let d = -1; d <= 7; d++) {
					const p = at(d)
					ctx.fillRect(p.x - 2, p.y - 1, 4, 3)
				}
				ctx.fillStyle = r.plug
				for (let d = 0; d <= 3; d++) {
					const p = at(d)
					ctx.fillRect(p.x - 1, p.y, 2, 1)
				}
				ctx.fillStyle = '#e9e2cc'
				for (let d = 5; d <= 9; d++) {
					const p = at(d)
					ctx.fillRect(p.x, p.y, 1, 1)
				}
			},
		})
	}

	/** A jump's speed up: higher if it was pressed on the beat, which shows. */
	function jumpSpeed() {
		if (!player.jumpOnBeat) return JUMP
		player.jumpOnBeat = false
		onTheBeat(player.x, player.y - 20)
		return JUMP * BEAT_JUMP
	}

	/**
	 * Something done on the beat: a gold ring bursts out round Blip, gold
	 * sparks fly, it says so, and the music bar's speaker flashes gold.
	 */
	function onTheBeat(x: number, y: number) {
		rings.push({ x, y, age: 0, size: 26 })
		for (let i = 0; i < 12; i++) {
			const a = (i / 12) * Math.PI * 2
			bits.push({
				x: x + Math.cos(a) * 8,
				y: y + Math.sin(a) * 8,
				vx: Math.cos(a) * (1.4 + Math.random()),
				vy: Math.sin(a) * (1.4 + Math.random()) - 1,
				life: 14 + Math.floor(Math.random() * 8),
				colour: i % 3 ? art.GOLD : art.GOLD_LIGHT,
			})
		}
		// Left behind where he did it, as he goes on up or down
		popup('on beat!', x, y + 22, art.GOLD_LIGHT)
		speakerHit = 0
		speakerColour = art.GOLD
	}

	/**
	 * A stomp on the beat hitting the ground: a shockwave out along it,
	 * shaking the screen harder, that knocks out spearfish near him.
	 */
	/** How far a stomp's shockwave has run out along the ground: fast, then slowing. */
	function waveOut(w: { age: number; reach: number }) {
		return w.reach * (1 - (1 - w.age / WAVE_LIFE) ** 2)
	}

	function shockwave(p: Platform) {
		player.stompOnBeat = false
		shake = 16
		waves.push({ x: player.x, ground: p, age: 0, reach: BEAT_STOMP_REACH })
		for (const e of enemies) {
			if (e.dead || Math.abs(e.x - player.x) > BEAT_STOMP_REACH || Math.abs(e.y - player.y) > 24) continue
			e.dead = true
			e.awake = true
			e.vy = -3
			addScore(ENEMY_KINDS[e.kind].points, e.x, e.y - 15)
			debris(e.x, e.y - 4, [art.INK, art.PAPER, art.RED])
		}
		debris(player.x - 20, topAt(p, player.x - 20), [art.GOLD, art.GOLD_LIGHT])
		debris(player.x + 20, topAt(p, player.x + 20), [art.GOLD, art.GOLD_LIGHT])
		music.playNote('crash', 'C4', 0.08)
	}

	/**
	 * A stomp onto the xylophone's `i`th bar (0 the lowest): a chord on it,
	 * its note, the notes two and four bars up (or down, near the top), and
	 * its note an octave down for weight, all struck hard.
	 */
	function xylophoneChord(i: number) {
		const up = i + 4 < XYLOPHONE_NOTES.length
		const notes = [i, up ? i + 2 : i - 2, up ? i + 4 : i - 4].map((j) => XYLOPHONE_NOTES[j])
		const octaveDown = XYLOPHONE_NOTES[i].replace(/\d$/, (o) => String(Number(o) - 1))
		for (const note of notes) music.playNote('xylophone', note, 0.2, 1)
		music.playNote('xylophone', octaveDown, 0.28, 1.2)
	}

	function land(p: Platform) {
		const speed = player.vy
		const stomped = player.stomping
		player.y = topAt(p, player.x)
		// Landing on a slope he carries on along it
		player.groundVy = slopeAt(p, player.x) * player.vx
		player.vy = 0
		player.platform = p
		player.jumps = 0
		player.flung = false
		player.rose = false
		player.coyoteUntil = -1
		p.hit = 0
		if (speed > 2) player.squash = speed > 5 ? LAND_SQUASH.hard : LAND_SQUASH.soft
		if (speed > 5) dust(player.x, player.y)
		if (speed > HARD_LANDING) blink(BLINK_HARD)
		// Jump pressed just before landing: off again straight away
		if (tick <= player.jumpUntil) {
			player.jumpUntil = -1
			player.vy = jumpSpeed()
			player.jumps = 1
			player.platform = null
			player.pose = 'stand'
		}
		if (player.stomping) {
			player.stomping = false
			shake = 10
			if (player.stompOnBeat) shockwave(p)
			if (p.kind === 'key' && p.n) {
				// Onto the xylophone: a chord slammed out of it, and every bar jolts
				xylophoneChord(8 - p.n)
				for (const k of platforms) if (k.kind === 'key' && k !== p) k.hit = 4
			} else if (Math.abs(slopeAt(p, player.x)) >= STOMP_SLIDE_SLOPE && player.pose === 'stand' && player.platform === p) {
				// Onto a steep slope: the fall turns into a slide down it
				const slope = slopeAt(p, player.x)
				const pull = Math.abs(slope) / Math.hypot(1, slope)
				const dir = Math.sign(slope)
				const along = Math.max(player.vx * dir, 0)
				player.vx = dir * clamp(Math.max(along, SLIDE_SPEED + speed * pull * STOMP_SLIDE_CARRY), 0, SLIDE_MAX)
				player.groundVy = slope * player.vx
				player.pose = 'slide'
				player.stompSlide = true
				player.facing = dir
				player.squash = 8
				music.playNote('kick', 'C4', 0.7)
				music.playNote('sub', 'A1', 0.3, 0.18)
			} else if (p.kind === 'drum') {
				// Onto the drum, hard: the tom, a kick, a crash, a boom
				music.playNote('tom', 'G2', 0.9, 0.9)
				music.playNote('kick', 'C4', 0.7)
				music.playNote('crash', 'C4', 0.3, 1.4)
				music.playNote('sub', 'G1', 0.35, 0.3)
				shake = 14
			} else {
				// A thump: a bass drum, and a low boom under it for weight
				music.playNote('kick', 'C4', 0.8)
				music.playNote('sub', 'A1', 0.35, 0.18)
			}
			dust(player.x - 10, player.y)
			dust(player.x + 10, player.y)
			debris(player.x, player.y, p.kind === 'stage' || p.kind === 'shelf' || p.kind === 'tower' ? [art.INK, BLOCK, BLOCK_LIGHT] : [art.INK, art.PAPER])
		}
		// A stomp onto it has played its chord already
		if (p.kind === 'key' && p.n && !stomped) {
			music.playNote('xylophone', XYLOPHONE_NOTES[8 - p.n], 0.18, 0.7)
		}
		if (p.kind === 'drum') {
			// Boom, and up he goes: higher off a stomp, a little higher still
			// if he pressed jump as he landed
			if (!stomped) {
				music.playNote('tom', 'A2', 0.6, 0.7)
				music.playNote('kick', 'C4', 0.35)
			}
			const jumped = player.platform === null
			player.vy = JUMP * (stomped ? DRUM_STOMP_BOUNCE : DRUM_BOUNCE) * (jumped ? 1.1 : 1)
			player.platform = null
			player.jumps = 1
			player.pose = 'stand'
			player.squash = 8
			noteBurst(player.x, player.y, stomped ? 16 : 9)
		}
		if (p.kind === 'stage' || p.kind === 'shelf' || p.kind === 'tower') {
			const safeX = clamp(player.x, p.x + 15, p.x + p.w - 15)
			player.safe = { x: safeX, y: topAt(p, safeX) }
		}
	}

	// --- The beat -----------------------------------------------------------
	// The music plays itself (see `music/music.ts`), on the audio clock. This
	// counts the game's ticks, and plays the old MP3s if they're asked for.

	function beatManager() {
		return createController({
			init: () => ({ id: 'beat-manager', type: 'logic', x: () => 0, y: () => 0, width: () => 0, height: () => 0 }),
			onEnterFrame: () => {
				tick++
				// FOREST: its song from the top, once the level's in and on screen
				if (forest.ON && tick === 2) music.startFromTop()
				// FOREST: the view close in, for the story
				if (forest.ON) {
					const z = STORY.zoom
					const c = zoom()
					if (z.k !== c.k || z.fx !== c.fx || z.fy !== c.fy || z.u !== c.u) setZoom({ ...z })
				}
				speakerHit++
				oldBeat(music.position(), music.isCollected)
			},
		})
	}

	// --- Collectables flying to the music bar ------------------------------
	// Whatever Blip collects pops up spinning, then swoops in an arc down to
	// the music bar, trailing sparkles, and lands with a flash. A token lands
	// on the clef with a chime, each a note higher. A riff lands where it'll
	// play, at the start of its part's next riff coming along the bar, and
	// its notes light up there.

	type Flight = {
		x: number
		y: number
		age: number
		/** Where its middle lands on the bar, in screen pixels: it may be moving. */
		to: () => { x: number; y: number }
		image: string
		flash: string
		size: { w: number; h: number }
		colours: string[]
		land: () => void
	}
	type Spark = { x: number; y: number; vx: number; vy: number; life: number; colour: string }
	let flights: Flight[] = []
	let sparks: Spark[] = []
	const TOKEN_SPARKS = [art.GOLD, art.GOLD_LIGHT, art.PAPER]

	const barTop = () => VIEW.h - HUD_H
	/** Where the song's `step` is along the bar now, the song at `position`. */
	const barX = (step: number, position: number) => SPEAKER_X + (step - position) * STEP_PX

	/**
	 * Each riff is a block on the bar, as high as its main note: low notes
	 * low, from E2 at the staff's foot to C6 over its top. The drums' block
	 * runs along under it all.
	 */
	const PITCH_LOW = { midi: 40, y: STAFF_TOP + 21 }
	const PITCH_HIGH = { midi: 84, y: STAFF_TOP - 1 }
	const DRUMS_Y = STAFF_TOP + 27
	const NOTE_INDEX: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
	const midi = (note: string) => {
		const m = /^([A-G])([#b]?)(-?\d)$/.exec(note)
		if (!m) return 60
		return (Number(m[3]) + 1) * 12 + NOTE_INDEX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0)
	}
	const riffYs = new Map<string, number>()
	/** A riff's block's middle row, down from the top of the bar. */
	function riffY(id: string) {
		let y = riffYs.get(id)
		if (y === undefined) {
			const t = (midi(music.mainNote(id)) - PITCH_LOW.midi) / (PITCH_HIGH.midi - PITCH_LOW.midi)
			y = Math.round(PITCH_LOW.y + (PITCH_HIGH.y - PITCH_LOW.y) * clamp(t, 0, 1))
			riffYs.set(id, y)
		}
		return y
	}

	function launch(f: Omit<Flight, 'age'>) {
		flights.push({ ...f, age: 0 })
		for (let i = 0; i < 10; i++) spark(f.x, f.y, 1.4, 8, f.colours)
	}

	function collectToken(x: number, y: number) {
		music.playNote('bell', 'E6', 0.04, 0.2)
		// The drum beat's next hit: aimed at where it comes along the bar
		const flightSteps = ((TOKEN_POP + TOKEN_FLY) * TICK) / 1000 / music.STEP_SECONDS
		const hit = music.reserveDrumHit(flightSteps + 1)
		if (!hit) return
		launch({
			x: x - Math.round(camera.x),
			y: y - Math.round(camera.y),
			to: () => ({
				x: Math.min(VIEW.w - 6, barX(hit.step, music.position())),
				y: barTop() + DRUMS_Y,
			}),
			image: art.TOKEN,
			flash: art.TOKEN_FLASH,
			size: art.TOKEN_SIZE,
			colours: TOKEN_SPARKS,
			land: () => music.collectDrumHit(hit.index, hit.step),
		})
	}

	function collectRiff(id: string, x: number, y: number) {
		const riff = RIFF.get(id)
		if (!riff) return
		music.playNote('bell', 'A6', 0.05, 0.25)
		// The riff it'll be next when it lands: aimed at as it comes along
		const flightSteps = ((TOKEN_POP + TOKEN_FLY) * TICK) / 1000 / music.STEP_SECONDS
		const slot = music.nextSlot(riff.part, flightSteps + 1)
		const size = art.PICKUP_SIZE
		launch({
			x: x - Math.round(camera.x),
			y: y - Math.round(camera.y),
			to: () => ({
				x: Math.min(VIEW.w - 8, barX(slot * RIFF_STEPS, music.position()) + 2),
				y: barTop() + riffY(id),
			}),
			image: PICKUP[riff.part],
			flash: art.RIFF_FLASH,
			size: { w: size, h: size },
			colours: [art.PART_COLOUR[riff.part], art.PAPER, art.PAPER],
			land: () => {
				music.collectRiff(id, slot)
			},
		})
	}

	// FOREST: notes falling off the bar, and his heartbeat going up to it

	/** A piece of the music bar, knocked off it, falling: a bit of a riff's block, or a drum hit. */
	type BarBit = { x: number; y: number; w: number; colour: string; vx: number; vy: number; dot: boolean }
	let barBits: BarBit[] = []

	/** These parts, and this many drum hits, knocked off the bar: everything of them on it now pops up off it and falls away. */
	function dropNotes(parts: RiffPart[], drums: number) {
		const position = music.position()
		const top = barTop()
		const wasLost = new Set([...RIFF.values()].filter((r) => music.isLost(r.id)).map((r) => r.id))
		const gone = music.lose(parts, drums)
		const first = Math.max(0, Math.floor((position - SPEAKER_X / STEP_PX) / RIFF_STEPS))
		const last = Math.floor((position + (VIEW.w - SPEAKER_X) / STEP_PX) / RIFF_STEPS)
		const pop = () => ({ vx: (Math.random() - 0.5) * 1.6, vy: -2 - Math.random() * 3.5 })
		for (let slot = first; slot <= last; slot++) {
			const start = slot * RIFF_STEPS
			for (const part of parts) {
				const riff = music.riffAt(part, slot)
				if (!music.isCollected(riff.id) || wasLost.has(riff.id)) continue
				const x0 = Math.max(FADE_FROM, Math.round(barX(start, position)))
				const x1 = Math.min(VIEW.w, Math.round(barX(start + RIFF_STEPS, position)) - 1)
				for (let x = x0; x < x1; ) {
					const w = Math.min(x1 - x, 5 + Math.floor(Math.random() * 8))
					barBits.push({ x, y: top + riffY(riff.id), w, colour: art.PART_COLOUR[part], dot: false, ...pop() })
					x += w + 1
				}
			}
			for (const index of gone.drums) {
				for (let step = start + DRUM_BEAT[index].step; step < start + RIFF_STEPS; step += 16) {
					const x = Math.round(barX(step, position))
					if (x > FADE_FROM && x < VIEW.w) barBits.push({ x, y: top + DRUMS_Y, w: 3, colour: art.PART_COLOUR.drums, dot: true, ...pop() })
				}
			}
		}
	}

	function moveBits() {
		for (const b of barBits) {
			b.vy += 0.16
			b.x += b.vx
			b.y += b.vy
		}
		barBits = barBits.filter((b) => b.y < VIEW.h + 8)
	}

	function drawBits(ctx: CanvasRenderingContext2D) {
		for (const b of barBits) {
			const x = Math.round(b.x)
			const y = Math.round(b.y)
			ctx.fillStyle = art.INK
			if (b.dot) {
				ctx.fillRect(x - 1, y - 1, 3, 3)
				ctx.fillStyle = b.colour
				ctx.fillRect(x, y, 1, 1)
				continue
			}
			ctx.fillRect(x, y - 2, b.w, 5)
			ctx.fillStyle = b.colour
			ctx.fillRect(x + 1, y - 1, Math.max(1, b.w - 2), 3)
		}
	}

	/** A beat of Blip's heart, up from (x, y) in the world to the music bar: heard from when it lands. */
	function restoreBeat(x: number, y: number) {
		const flightSteps = ((TOKEN_POP + TOKEN_FLY) * TICK) / 1000 / music.STEP_SECONDS
		const hit = music.heartHit(flightSteps + 1)
		if (!hit) return
		music.playNote('bell', 'E5', 0.05, 0.3)
		launch({
			x: x - Math.round(camera.x),
			y: y - Math.round(camera.y),
			to: () => ({ x: Math.min(VIEW.w - 6, barX(hit.step, music.position())), y: barTop() + DRUMS_Y }),
			image: art.TOKEN,
			flash: art.TOKEN_FLASH,
			size: art.TOKEN_SIZE,
			colours: ['#e8322e', '#ff8a6a', art.PAPER],
			land: () => music.collectDrumHit(hit.index, hit.step),
		})
	}

	function spark(x: number, y: number, speed: number, life: number, colours: string[]) {
		const a = Math.random() * Math.PI * 2
		const v = speed * (0.4 + Math.random() * 0.6)
		sparks.push({
			x,
			y,
			vx: Math.cos(a) * v,
			vy: Math.sin(a) * v,
			life: life + Math.floor(Math.random() * 8),
			colour: colours[Math.floor(Math.random() * colours.length)],
		})
	}

	/** Where a flight is, its size and how far through its spin. */
	function flightPose(f: Flight) {
		const to = f.to()
		// Small things grow more, so everything is about as big in the air
		const grow = Math.max(1.6, 20 / f.size.h)
		const p = Math.min(1, f.age / (TOKEN_POP + TOKEN_FLY))
		// Spins four half-turns, slowing, and ends facing front
		const spin = Math.abs(Math.cos(4 * Math.PI * (1 - (1 - p) ** 2)))
		if (f.age < TOKEN_POP) {
			// Pops up and swells, overshooting a little
			const u = f.age / TOKEN_POP
			const e = 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2
			return { x: f.x, y: f.y - 12 * e, scale: 1 + (grow - 1) * e, spin }
		}
		const u = Math.min(1, (f.age - TOKEN_POP) / TOKEN_FLY)
		const e = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2
		// A curve up and over, then down onto the bar
		const from = { x: f.x, y: f.y - 12 }
		const via = { x: from.x + (to.x - from.x) * 0.2, y: Math.max(4, Math.min(from.y, to.y) - 90) }
		const bez = (a: number, b: number, c: number) => (1 - e) ** 2 * a + 2 * (1 - e) * e * b + e * e * c
		return { x: bez(from.x, via.x, to.x), y: bez(from.y, via.y, to.y), scale: grow - (grow - 1) * e, spin }
	}

	function moveFlights() {
		for (const f of flights) {
			f.age++
			const pose = flightPose(f)
			if (f.age > 2) {
				for (let i = 0; i < 2; i++) {
					spark(pose.x + Math.random() * 6 - 3, pose.y + Math.random() * 6 - 3, 0.4, 12, f.colours)
				}
			}
			if (f.age === TOKEN_POP + TOKEN_FLY) {
				for (let i = 0; i < 12; i++) spark(pose.x, pose.y, 1.6, 12, f.colours)
				f.land()
			}
		}
		flights = flights.filter((f) => f.age < TOKEN_POP + TOKEN_FLY)
		for (const s of sparks) {
			s.x += s.vx
			s.y += s.vy
			s.vx *= 0.9
			s.vy = s.vy * 0.9 + 0.04
			s.life--
		}
		sparks = sparks.filter((s) => s.life > 0)
		moveBits() // FOREST
	}

	type ImageOf = (src: string) => { image: CanvasImageSource } | undefined

	function drawFlights(ctx: CanvasRenderingContext2D, image: ImageOf) {
		drawBits(ctx) // FOREST
		for (const f of flights) {
			const pose = flightPose(f)
			// Flashes white as it's picked up
			const img = image(f.age < 4 ? f.flash : f.image)
			if (!img) continue
			const dw = Math.max(1, Math.round(f.size.w * pose.scale * pose.spin))
			const dh = Math.round(f.size.h * pose.scale)
			ctx.drawImage(img.image, Math.round(pose.x - dw / 2), Math.round(pose.y - dh / 2), dw, dh)
		}
		for (const s of sparks) {
			if (s.life < 5 && s.life % 2) continue
			ctx.fillStyle = s.colour
			// Fresh sparks are bigger
			const size = s.life > 12 ? 2 : 1
			ctx.fillRect(Math.round(s.x), Math.round(s.y), size, size)
		}
	}

	// --- The HUD -----------------------------------------------------------
	// The score, and along the bottom the music bar: a sheet of music, a
	// treble clef at its left and a speaker 80% along. Each part's riffs
	// come in from the right on its own line, the collected ones in their
	// part's colour and the rest as ghosts, play as they reach the speaker,
	// and carry on left till they fade out by the clef.

	/** The clef's spiral round the G line, the staff's second from the bottom. */
	const CLEF_Y = STAFF_TOP + 3 * STAFF_GAP - art.CLEF_G_ROW
	const SHEET = '#f3ecdc'
	const STAFF_LINE = '#c4b8a1'
	const BAR_LINE = '#a3967f'
	/** Notes fade out as they come up to the clef, over this far. */
	const FADE_FROM = CLEF_X + art.CLEF_SIZE.w + 2
	const FADE_OVER = 50
	/** How long the notes of a riff just collected flash, in ms. */
	const FRESH_MS = 500
	let lastPosition = 0

	function drawBar(ctx: CanvasRenderingContext2D, image: ImageOf) {
		const f = (c: string, x: number, y: number, w: number, h: number) => {
			ctx.fillStyle = c
			ctx.fillRect(x, y, w, h)
		}
		const top = barTop()
		f(art.INK, 0, top, VIEW.w, 1)
		f(SHEET, 0, top + 1, VIEW.w, HUD_H - 1)
		for (let i = 0; i < 5; i++) f(STAFF_LINE, 2, top + STAFF_TOP + i * STAFF_GAP, VIEW.w - 4, 1)

		const position = music.position()
		const now = performance.now()
		/**
		 * A block from x0 to x1 (the bar's pixels) with its middle row at y:
		 * outlined, its corners rounded, fading out as it nears the clef, and
		 * flashing white if it's just been collected.
		 */
		const block = (x0: number, x1: number, y: number, colour: string, collectedAt?: number) => {
			x0 = Math.round(x0)
			x1 = Math.min(Math.round(x1), VIEW.w + 2)
			const flash = collectedAt !== undefined && now - collectedAt < FRESH_MS ? 1 - (now - collectedAt) / FRESH_MS : 0
			const paint = (from: number, to: number, alpha: number) => {
				if (to <= from) return
				ctx.globalAlpha = alpha
				const inner = Math.max(from, x0 + 1)
				const innerTo = Math.min(to, x1 - 1)
				if (innerTo > inner) {
					f(art.INK, inner, y - 2, innerTo - inner, 1)
					f(colour, inner, y - 1, innerTo - inner, 3)
					f(art.INK, inner, y + 2, innerTo - inner, 1)
					if (flash) {
						ctx.globalAlpha = alpha * flash
						f(art.PAPER, inner, y - 1, innerTo - inner, 3)
						ctx.globalAlpha = alpha
					}
				}
				if (from <= x0 && to > x0) f(art.INK, x0, y - 1, 1, 3)
				if (from <= x1 - 1 && to > x1 - 1) f(art.INK, x1 - 1, y - 1, 1, 3)
			}
			// Column by column where it's fading out, all at once after
			const solid = FADE_FROM + FADE_OVER
			for (let x = Math.max(x0, FADE_FROM - 4); x < Math.min(x1, solid); x += 2) {
				paint(x, Math.min(x + 2, x1, solid), clamp((x - FADE_FROM) / FADE_OVER, 0, 1))
			}
			paint(Math.max(x0, solid), x1, 1)
			ctx.globalAlpha = 1
		}

		// The riffs, a bar line where each starts. Riffs not collected yet
		// aren't shown, for now.
		const first = Math.max(0, Math.floor((position - SPEAKER_X / STEP_PX) / RIFF_STEPS))
		const last = Math.floor((position + (VIEW.w - SPEAKER_X) / STEP_PX) / RIFF_STEPS)
		for (let slot = first; slot <= last; slot++) {
			const start = slot * RIFF_STEPS
			const end = start + RIFF_STEPS
			const startX = Math.round(barX(start, position))
			if (startX > FADE_FROM) f(BAR_LINE, startX - 1, top + STAFF_TOP, 1, STAFF_GAP * 4 + 1)
			for (const part of RIFF_PARTS) {
				const riff = music.riffAt(part, slot)
				if (music.isLost(riff.id)) continue // FOREST
				// Heard from part way through, if it was collected as it went by
				let from = start
				while (from < end && !music.heardAt(riff.id, from)) from++
				if (from >= end) continue
				const into = music.collectedInto(part, slot)
				block(barX(from, position), barX(end, position) - 1, top + riffY(riff.id), art.PART_COLOUR[part], into)
			}
			// The drums: a gold note for each hit the tokens have made, big
			// for kicks, snares and claps, small for cymbals
			const drums = Math.max(start, Math.ceil(music.drumsFrom()))
			for (let step = drums; step < end; step++) {
				const hits = music.drumHitsAt(step).filter((h) => !music.drumLost(h.index)) // FOREST: was without the filter
				if (!hits.length) continue
				const x = Math.round(barX(step, position))
				if (x < FADE_FROM - 2 || x > VIEW.w + 2) continue
				const y = top + DRUMS_Y
				const fresh = hits.some((h) => now - h.at < FRESH_MS)
				const played = x <= SPEAKER_X && x > SPEAKER_X - 8
				const colour = fresh || played ? art.PAPER : art.PART_COLOUR.drums
				const lift = played ? -1 : 0
				ctx.globalAlpha = clamp((x - FADE_FROM) / FADE_OVER, 0, 1)
				if (hits.some((h) => h.hit.voice === 'heart')) {
					// FOREST: Blip's heartbeat, a little heart
					HEART_NOTE.forEach((row, j) => {
						for (let i = -1; i <= row.length; i++) {
							const on = row[i] === 'X'
							const by = (a: number, b: number) => HEART_NOTE[b]?.[a] === 'X'
							if (on) f(fresh || played ? art.PAPER : '#e8322e', x - 2 + i, y - 2 + j + lift, 1, 1)
							else if (by(i - 1, j) || by(i + 1, j) || by(i, j - 1) || by(i, j + 1)) f(art.INK, x - 2 + i, y - 2 + j + lift, 1, 1)
						}
					})
					for (let i = 0; i < 5; i++) if (HEART_NOTE[0][i] === 'X' || i === 2) f(art.INK, x - 2 + i, y - 3 + lift, 1, 1)
				} else if (hits.some((h) => h.hit.accent)) {
					f(art.INK, x - 2, y - 1 + lift, 5, 3)
					f(art.INK, x - 1, y - 2 + lift, 3, 5)
					f(colour, x - 1, y - 1 + lift, 3, 3)
				} else {
					f(art.INK, x - 1, y - 1 + lift, 3, 3)
					f(colour, x, y + lift, 1, 1)
				}
				ctx.globalAlpha = 1
			}
		}

		// The speaker thumps with every note as it plays, in its part's colour
		for (let step = Math.floor(lastPosition) + 1; step <= position; step++) {
			const hits = music.hitsAt(step)
			if (!hits.length) continue
			speakerHit = 0
			speakerColour = art.PART_COLOUR[hits[hits.length - 1].part]
		}
		lastPosition = position

		const clef = image(art.CLEF)
		if (clef) ctx.drawImage(clef.image, CLEF_X, top + CLEF_Y)

		// The speaker the notes play at, thumping as they do
		const cy = top + STAFF_TOP + 2 * STAFF_GAP
		const boom = speakerHit < 5 ? 1 : 0
		const disc = (r: number, colour: string) => {
			ctx.fillStyle = colour
			art.drawDisc(ctx, SPEAKER_X + 0.5, cy + 0.5, r)
		}
		disc(14 + boom, art.INK)
		disc(13 + boom, '#4a4440')
		disc(9 + boom, art.INK)
		disc(8 + boom, '#6b635c')
		disc(4 + boom * 2, art.INK)
		disc(3 + boom * 2, speakerHit < 8 ? speakerColour : '#2b2724')
		f('#8c847b', SPEAKER_X - 5, cy - 5, 2, 1)
		if (speakerHit < 14) {
			ctx.fillStyle = speakerColour
			ctx.globalAlpha = 1 - speakerHit / 14
			art.drawRing(ctx, SPEAKER_X + 0.5, cy + 0.5, 15 + speakerHit)
			ctx.globalAlpha = 1
		}
	}

	/**
	 * DEMO: the mime pulls a note out of the music bar, near `nearX` along it
	 * (on screen): the last drum hit collected, nearest there of where it
	 * shows, which stops being heard; or, with none to take, one out of the
	 * staff, from nothing. Where on screen it came out.
	 */
	function takeNoteFromBar(nearX: number) {
		const top = barTop()
		const x = clamp(nearX, FADE_FROM + FADE_OVER, VIEW.w - 8)
		const hit = music.takeDrumHit()
		if (!hit) return { x, y: top + STAFF_TOP + 2 * STAFF_GAP }
		// Of where it comes round, the nearest to there that's on the bar
		const position = music.position()
		const near = position + (x - SPEAKER_X) / STEP_PX
		const step = hit.step + hit.every * Math.round((near - hit.step) / hit.every)
		return { x: clamp(barX(step, position), FADE_FROM + FADE_OVER, VIEW.w - 8), y: top + DRUMS_Y }
	}

	function hud() {
		return createController({
			init: () => ({
				id: 'hud',
				type: 'hud',
				x: () => 0,
				y: () => 0,
				width: () => VIEW.w,
				height: () => VIEW.h,
				parallax: () => 0,
			}),
			onEnterFrame: moveFlights,
			draw: ({ ctx, image }) => {
				art.drawText(ctx, `SCORE ${String(score).padStart(6, '0')}`, 6, 6)
				// His hearts under it; one just lost jumps, flashing, before it empties
				heartLost++
				for (let i = 0; i < HEARTS; i++) {
					const going = i === player.hearts && heartLost < 24
					const full = i < player.hearts || (going && heartLost % 6 < 3)
					art.drawHeart(ctx, 5 + i * (art.HEART_SIZE.w + 2), 14 - (going && heartLost < 8 ? 2 : 0), full)
				}
				// The plectrum's power running out: a rainbow bar, shrinking, flickering near the end
				if (player.power > 0 && (player.power > POWER_WARN || player.power % 12 < 7)) {
					const BAR = 3 * (art.HEART_SIZE.w + 2) - 2
					const left = Math.ceil((BAR * player.power) / POWER_TICKS)
					ctx.fillStyle = art.INK
					ctx.fillRect(4, 22, left + 2, 5)
					for (let x = 0; x < left; x++) {
						ctx.fillStyle = RAINBOW[Math.floor((x + tick * 0.3) / 3) % RAINBOW.length]
						ctx.fillRect(5 + x, 23, 1, 3)
					}
				}

				// The gold cape's running out: a gold bar under that, shrinking, flickering near the end
				if (player.flight > 0 && (player.flight > FLIGHT_WARN || player.flight % 12 < 7)) {
					const BAR = 3 * (art.HEART_SIZE.w + 2) - 2
					const left = Math.ceil((BAR * player.flight) / FLIGHT_TICKS)
					const y = player.power > 0 ? 28 : 22
					ctx.fillStyle = art.INK
					ctx.fillRect(4, y, left + 2, 5)
					for (let x = 0; x < left; x++) {
						ctx.fillStyle = (x + Math.floor(tick * 0.3)) % 8 === 0 ? art.GOLD_LIGHT : art.GOLD
						ctx.fillRect(5 + x, y + 1, 1, 3)
					}
				}

				// The keys, till he's been woken and a while after
				if (!player.woken || tick < hintUntil) {
					const hint = `< > MOVE    ^ ${player.caped ? 'JUMP TWICE' : 'JUMP'}    ↓ DUCK / SLIDE    P PAUSE` // FOREST: was always JUMP TWICE
					art.drawText(ctx, hint, Math.round((VIEW.w - art.textWidth(hint)) / 2), 22, '#ffe9a8')
				}

				drawBar(ctx, image)
				drawFlights(ctx, image)
				if (forest.ON) STORY.drawOver(ctx) // FOREST
				conversation.draw(ctx, VIEW.w, VIEW.h, Math.round(camera.x), Math.round(camera.y)) // FOREST
				if (paused) drawPaused(ctx)
			},
		})
	}

	// --- Pausing ------------------------------------------------------------
	// P or Esc pauses; tabbing away, or to another window, pauses too. Any
	// key carries on, but not a modifier, or a shortcut such as coming back
	// with Cmd+Tab. While a
	// scene has a modal it doesn't tick, so the game stands still where it
	// is: an empty one, its backdrop see-through (see `Game`), and the pause
	// screen's drawn on the HUD. The music stops where it is too.

	let paused = false
	/** The keys let go: one let go while he was away would stay held. */
	const letGo = () => {
		for (const key of GAME_KEYS) if (Key.isDown(key)) window.dispatchEvent(new KeyboardEvent('keyup', { key }))
	}
	/** FOREST: the game held still while it's paused, or while there's a conversation; let go once neither. */
	function hold() {
		const held = paused || conversation.active()
		if (held === !!scene.modal.get()) return
		scene.modal.set(held ? <span /> : undefined)
		letGo()
	}
	function pause(on: boolean) {
		if (on === paused) return
		paused = on
		hold() // FOREST: was scene.modal.set(on ? <span /> : undefined)
		music.pause(on)
		// A key let go while he was away would stay held
		if (on) letGo()
	}
	const onKey = (e: KeyboardEvent) => {
		if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || MODIFIERS.includes(e.key)) return
		if (paused) pause(false)
		else if (PAUSE_KEYS.includes(e.key)) pause(true)
		else if (conversation.active()) {
			// FOREST: on with the conversation; the key that ends it doesn't carry on into the game (a jump, say)
			if (conversation.press()) setTimeout(letGo)
			music.playNote('pluck', 'G5', 0.03, 0.08)
		} else return
		e.preventDefault()
	}
	const away = () => pause(true)
	const hidden = () => document.hidden && pause(true)
	window.addEventListener('keydown', onKey)
	window.addEventListener('blur', away)
	document.addEventListener('visibilitychange', hidden)
	onCleanup(() => {
		window.removeEventListener('keydown', onKey)
		window.removeEventListener('blur', away)
		document.removeEventListener('visibilitychange', hidden)
		music.pause(false)
	})

	/** The pause screen: everything dimmed, and how to carry on. */
	function drawPaused(ctx: CanvasRenderingContext2D) {
		ctx.fillStyle = PAUSE_DIM
		ctx.fillRect(0, 0, VIEW.w, VIEW.h)
		const title = 'PAUSED'
		art.drawText(ctx, title, Math.round((VIEW.w - art.textWidth(title, 3)) / 2), Math.round(VIEW.h / 2) - 16, '#ffe9a8', 3)
		const how = 'PRESS ANY KEY TO CARRY ON'
		art.drawText(ctx, how, Math.round((VIEW.w - art.textWidth(how)) / 2), Math.round(VIEW.h / 2) + 6)
	}

	// For poking at the game from the console while developing
	if (import.meta.env.DEV) {
		Object.assign(window, { silentIsland: { scene, player, platforms, enemies, music, camera, ziplines, ropes, slings, walls, conversation, ticks: () => tick } })
	}
	return scene
}

/** FOREST: the view close in on a point on the screen, and how far it's moved that point to the middle (see `story.ts`). */
const [zoom, setZoom] = createSignal({ k: 1, fx: 0, fy: 0, u: 0 })

export function Game() {
	const scene = createLevel()
	// Every art pixel is 2×2 on the screen, or smaller to fit a narrower window
	const fit = () => Math.min(2, document.documentElement.clientWidth / VIEW.w)
	const [scale, setScale] = createSignal(fit())
	const resize = () => setScale(fit())
	// FOREST: close in on a point, moved towards the middle
	const closeIn = () => {
		const z = zoom()
		if (z.k === 1) return ''
		const dx = z.fx + (VIEW.w / 2 - z.fx) * z.u
		const dy = z.fy + (VIEW.h / 2 - z.fy) * z.u
		return ` translate(${dx}px, ${dy}px) scale(${z.k}) translate(${-z.fx}px, ${-z.fy}px)`
	}
	window.addEventListener('resize', resize)
	onCleanup(() => window.removeEventListener('resize', resize))
	return (
		<div style={{ width: `${VIEW.w * scale()}px`, height: `${VIEW.h * scale()}px`, overflow: 'hidden' }}>
			<div
				style={{
					width: `${VIEW.w}px`,
					height: `${VIEW.h}px`,
					transform: `scale(${scale()})${closeIn()}`,
					// Paused, the game's own pause screen shows through the scene's modal
					'--scoopjs-modal-backdrop': 'transparent',
					'transform-origin': '0 0',
				}}
			>
				<CanvasRenderer scene={scene} pixelated />
			</div>
		</div>
	)
}
