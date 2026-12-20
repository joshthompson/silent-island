// The level, read out of "music platformer.swf" (frame 2 of the main timeline).
// Numbers are the original Flash stage coordinates, so they can be checked
// against the SWF; wx/wy turn them into the remake's art pixels.

/** One Flash pixel is this many art pixels: Blip's sprite is 0.75× the old `note` clip. */
export const SCALE = 0.75
/** The left end of the original level, which becomes x = 0. */
const ORIGIN_X = -2560

export const wx = (x: number) => Math.round((x - ORIGIN_X) * SCALE)
export const wy = (y: number) => Math.round(y * SCALE)
export const ws = (n: number) => Math.round(n * SCALE)

/**
 * The SWF's level ended at 2700; the remake adds a climb and a zipline
 * after it, a row of music stands over a pit, a gap to bounce over off a
 * flying cup, then a run to a drum and the riser past it.
 */
export const LEVEL_WIDTH = wx(7026.7)

/** Where `note` (the player) was placed: its origin is at its feet. */
export const PLAYER_START = { x: -2241, y: 268.5 }

/** Platform clips (char 125): centre x, width (100 × scaleX), top y. */
export interface PlatformDef {
	x: number
	w: number
	y: number
	/**
	 * New: a stage that isn't flat. Its top runs through these (x, y) points,
	 * left to right, easing smoothly from one to the next. The first and last
	 * are its ends.
	 */
	hills?: [number, number][]
}

/** Platforms that are the tops of stage blocks (chars 55, 57, 73 sit under them). */
export const STAGES: PlatformDef[] = [
	// A hill in the middle of the first stage, to run up and slide down.
	// New: it ends sooner, up on a lip under the first zipline's high end,
	// low enough under the wire to jump up to it
	{
		x: -1825.1,
		w: 1350.3,
		y: 250,
		hills: [
			[-2500.25, 286.4],
			[-2150, 286.4],
			[-1960, 232],
			[-1860, 232],
			[-1660, 286.4],
			[-1420, 286.4],
			[-1220, 250],
			[-1150, 250],
		],
	},
	// Running downhill to the gap. New: it starts further on, so the gap
	// before it is too wide to jump, even twice: the zipline's the way over
	{
		x: -522.7,
		w: 354.7,
		y: 286.4,
		hills: [
			[-700, 286.4],
			[-640, 286.4],
			[-470, 316],
			[-345.3, 316],
		],
	},
	// A dip. New: it starts further on, so the gap before it is too wide
	// to jump once, to learn to jump twice (there's a sign at its edge)
	{
		x: 131.4,
		w: 412.9,
		y: 286.4,
		hills: [
			[-75, 286.4],
			[-40, 286.4],
			[60, 318],
			[150, 318],
			[290, 286.4],
			[337.85, 286.4],
		],
	},
	{ x: 1259.6, w: 370.5, y: 317.5 },
	// A dip where the rigid zipline lands
	{
		x: 2407.2,
		w: 370.5,
		y: 318.1,
		hills: [
			[2221.95, 318.1],
			[2330, 318.1],
			[2430, 345],
			[2500, 345],
			[2592.45, 318.1],
		],
	},
	// New: the floor of the climb, up to the cliff
	{ x: 2746, w: 308, y: 318.1 },
	// New: where the last zipline comes down, and a run downhill after it
	// to the pit with the music stands over it
	{
		x: 3730,
		w: 500,
		y: 250,
		hills: [
			[3480, 250],
			[3620, 250],
			[3880, 300],
			[3980, 300],
		],
	},
	// New: past the music stands, a ledge, and a gap too wide to jump,
	// even twice: a flying cup hovers over it, to bounce off half way
	{ x: 5626.7, w: 200, y: 300 },
	// New: past the gap, on along the floor to the drum, and under the
	// riser to the end
	{ x: 6641.7, w: 870, y: 300 },
]

/**
 * New: the climb at the end. A column hanging over the floor and a tall
 * cliff, with a shaft between them to wall-jump up. Each is solid: walls
 * both sides, a top to stand on, and a bottom to bump your head on.
 * Centre x, width, top y and bottom y.
 */
export const TOWERS: { x: number; w: number; top: number; bottom: number }[] = [
	// The column starts low, the first wall to jump off, and stands higher
	// than the cliff, so the last jump is off it, to the right, onto the top
	{ x: 2780, w: 40, top: -160, bottom: 250 },
	{ x: 3025, w: 250, top: -100, bottom: 760 },
]

/**
 * New: a stage riser at the end, high on truss legs, the slingshot on it.
 * Too high to jump up to, or even bounce up to off the drum: only a
 * stomp on the drum and a jump at the top of it gets Blip up there. Jump
 * up through it from under; it has no walls, so no wall jumping up it.
 */
export const RISER: PlatformDef = { x: 6851.7, w: 450, y: 18 }

/** New: the gap after the first zipline's landing, its two edges. Its sign stands just back from it. */
export const DOUBLE_JUMP_GAP = { from: -345.3, to: -75 }

/** New: the gap after the music stands that takes a bounce off a flying cup, its two edges. Its sign stands just back from it. */
export const CUP_GAP = { from: 5726.7, to: 6206.7 }

/**
 * New: ziplines, from their high end to their low end. Jump up and come
 * down with Blip's flag over one and he hooks on and rides it down. `sag` is
 * how far his weight pulls it down in the middle: 0 is a rigid wire.
 */
export const ZIPLINES: { from: [number, number]; to: [number, number]; sag: number }[] = [
	// Over the first gap, slack; long enough that there's no jumping it
	{ from: [-1220, 140], to: [-650, 215], sag: 18 },
	// Off the shelf over the speakers, all the way to the last stage, slack.
	// Past about 115 he'd sag into the edge of the stage he lands on
	{ from: [1595, 30], to: [2330, 235], sag: 40 },
	// From the top of the climb down to the end, slack
	{ from: [3140, -170], to: [3560, 160], sag: 52 },
]

/**
 * New: a big drum standing on the ground. Land on it and it bounces Blip
 * up, booming; stomp on it for a louder hit and a higher bounce. Centre x
 * and width; it stands on whatever's there. Under the front of the
 * riser at the end, between its legs: stomp it and jump at the top and
 * Blip goes up through the riser's deck and onto it, the only way up.
 */
export const DRUM = { x: 6711.7, w: 100 }

/**
 * New: a rainbow plectrum, floating over the dip where the rigid zipline
 * lands, just before the fish at the foot of the climb. Grab it and for a
 * while Blip can't be hurt, knocks fish flying, flashes rainbow, and the
 * music's double time. Its middle.
 */
export const PLECTRUM = { x: 2465, y: 300 }

/**
 * New: a slingshot at the end of the level, up on the riser. Walk
 * into it and it flings Blip all the way back to the start. Centre x, on
 * the ground there.
 */
export const SLINGSHOT = { x: 6886.7 }

/** The high shelf over the speaker stack. */
export const SHELVES: PlatformDef[] = [{ x: 1341.2, w: 541.1, y: 99.6 }]

/**
 * The xylophone's bars. Each called `xylophone_01.run(n)` when landed on,
 * n going 8 → 1 from left to right.
 */
export const XYLOPHONE_KEYS: (PlatformDef & { n: number })[] = [
	{ n: 8, x: 539.9, w: 42, y: 313.8 },
	{ n: 7, x: 578.2, w: 42, y: 311.4 },
	{ n: 6, x: 616.0, w: 42, y: 309.5 },
	{ n: 5, x: 654.3, w: 42, y: 307.1 },
	{ n: 4, x: 691.9, w: 42, y: 304.95 },
	{ n: 3, x: 730.2, w: 42, y: 302.55 },
	{ n: 2, x: 767.5, w: 42, y: 300.35 },
	{ n: 1, x: 799.9, w: 30.3, y: 297.95 },
]

/**
 * Moving platforms: they go by (xmove, ymove) over `time` frames at 30fps,
 * then back, carrying the player and their scenery. New: `phase` 1 starts
 * one already moved, on its way back; a music stand's `floor` is the y its
 * tripod stands on (the speakers' floor if not given).
 */
export const MOVERS: (PlatformDef & {
	kind: 'lift' | 'paper'
	xmove: number
	ymove: number
	time: number
	phase?: 0 | 1
	floor?: number
})[] = [
	// The music stand (stand_01) going up and down
	{ kind: 'lift', x: 973.0, w: 125.1, y: 280.4, xmove: 0, ymove: -220, time: 55 },
	// The sheet of paper (paper_platform_01) sliding right
	{ kind: 'paper', x: 1556.85, w: 99, y: 260.3, xmove: 600, ymove: 0, time: 120 },
	...musicStandRow(),
]

/**
 * New: five music stands in a row over a pit, after the last zipline, every
 * other one going up as its neighbours go down, from level with the
 * ground either side to 80 under it. Each is an easy jump from the last,
 * but they're too far apart to jump over one, even jumping twice: 253⅓
 * between their middles, 80 wide, and 200 from the last to the ledge
 * after. 253⅓ from the ledge before to the first: from there there's room
 * for a run up, and the second rising to meet a long jump.
 */
function musicStandRow() {
	const ledge = 3980
	const w = 80
	const between = 760 / 3
	return [0, 1, 2, 3, 4].map((i) => ({
		kind: 'lift' as const,
		x: ledge + between + w / 2 + i * between,
		w,
		y: 380,
		xmove: 0,
		ymove: -80,
		time: 45,
		phase: (i % 2) as 0 | 1,
		floor: 520,
	}))
}

/**
 * The speaker stack under the shelf: walls_right/walls_left (chars 139, 141).
 * Moved 80 left from the SWF's 1360, so the floor to its right is wide enough to land on.
 */
export const SPEAKER = { left: 1280, right: 1343, top: 111, bottom: 317.5 }

/** The xylophone's frame, under the bars (xylophone_01). */
export const XYLOPHONE_FRAME = { left: 512, right: 822, top: 300, bottom: 420 }

/** Tokens (char 133), 100 points each, and a hit of the drum beat each (see `DRUM_BEAT`). */
export const TOKENS: [number, number][] = [
	// New: the SWF's first pair (at -694.8 and -615.8, y 159.9) moved to the
	// foot of the first hill, so the first two drum hits (a kick and a snare)
	// are in before Blip meets the carrot on top of it
	[-2110, 252],
	[-2045, 222],
	[951.9, 78.5],
	[993.9, 78.5],
	[993.9, 36.5],
	[951.9, 36.5],
	// The SWF's zigzag over the stage
	[1146.9, 288.4],
	[1146.9, 246.4],
	[1169.3, 267.8],
	[1191.9, 288.4],
	[1191.9, 246.4],
	[1214.3, 267.8],
	[1236.9, 288.4],
	[1236.9, 246.4],
	[1259.3, 267.8],
	[1124.3, 267.8],
]

/** Spearfish (char 132), 500 points to stomp. The first is the original's only one. */
export const ENEMIES: [number, number][] = [
	[215.1, 286.4],
	[-1350, 286.4],
	[2420, 318.1],
]

/**
 * New: big fish, fat angry spearfish twice the size. Two stomps to beat,
 * 1000 points. One patrols the floor at the foot of the climb.
 */
export const BIG_FISH: [number, number][] = [[2700, 318.1]]

/**
 * New: flying cups, coffee mugs on wings with a nasty look. Each hovers up
 * and down on the spot, at head height over the ground (or over `ground`,
 * the height of the ground either side, over a gap), in the way: jump on
 * one to beat it, 300 points; touch it any other way and it hurts. One
 * that `respawns` comes back where it was a while after it's beaten.
 */
export const FLYING_CUPS: { x: number; ground?: number; respawns?: boolean }[] = [
	// On the flat before the lip under the first zipline
	{ x: -1580 },
	// Over the gap after the music stands, where a jump and a jump again
	// off the ledge comes down: bounce off it to get the rest of the way.
	// Back again after a miss
	{ x: 6000, ground: 300, respawns: true },
]

export type { Part } from './music/song'

/** A riff out in the level (see `music/song.ts`): collect it and its part plays it next. */
export interface RiffDef {
	riff: string
	x: number
	y: number
}

/**
 * The riffs. In the SWF only the two melody instruments were in reach;
 * strings and bass waited off the top of the stage (y ≈ -300), so the
 * remake put them along the level. Each instrument's place is now one of
 * the song's riffs. The drums are built from the tokens.
 */
export const RIFF_PICKUPS: RiffDef[] = [
	{ riff: 'strings1', x: -1500, y: 205 },
	{ riff: 'bass1', x: -1120, y: 170 },
	{ riff: 'bass2', x: -430, y: 205 },
	// The SWF's yellow melody
	{ riff: 'lead1', x: -276.1, y: 214.7 },
	{ riff: 'strings2', x: 260, y: 150 },
	{ riff: 'bass3', x: 690, y: 215 },
	{ riff: 'strings3', x: 1180, y: 45 },
	// The SWF's blue melody
	{ riff: 'lead2', x: 1437.2, y: 249.7 },
	{ riff: 'bass4', x: 1600, y: 185 },
	// Down on the slack wire's dip, where Blip rides through it
	{ riff: 'strings4', x: 1900, y: 195 },
	// On top of the climb
	{ riff: 'lead3', x: 3060, y: -140 },
]

/**
 * New: characters about the level who move to the music (see `npcs.ts`):
 * which kind, where they stand (on whatever's under them), and which way
 * they face to start with, 1 right (they turn to look at Blip), what
 * they say when he comes near, a line at a time, round and round, and what
 * they shout when he bounces on their head, one of them at random.
 */
export const NPCS: { kind: 'carrot'; x: number; facing: 1 | -1; says?: string[]; bounced?: string[] }[] = [
	// A punk carrot, head banging on the first hill
	{
		kind: 'carrot',
		x: -1878,
		facing: -1,
		says: [
			'Help restore music to our planet!',
			'The silence took every last note.',
			'Grab the notes. Bring the band back!',
			"No drums? I can't bang to nothing!",
			'Louder! It needs to be LOUDER!',
		],
		bounced: ['Rock on, little guy!', 'Hardcore!', 'Stage dive!', 'Mosh pit of one!', 'Crowd surfer!', 'Respect.'],
	},
]
