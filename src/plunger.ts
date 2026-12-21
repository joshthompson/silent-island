/**
 * The plunger mime: another mime, with a sink plunger on the end of each arm
 * for a hand. Their suction cups stick to anything: she hangs from ceilings
 * by them and climbs walls with them, to drop down onto Blip from above.
 *
 * Traced from plunger.psd. Her head (its hair, neck and hat) and body are as
 * they are there; its one arm section is used four times, two to an arm; its
 * one leg section four times, two to a leg, each half as long again as it's
 * drawn there; its shoe on each leg, the far one turned round; and its
 * plunger once on the end of each arm, its handle her hand and its cup
 * hanging down. Each part hangs
 * from the joint it turns about, as the mime's do. She's drawn as in the PSD,
 * an art pixel to its pixel, a head taller than the mime, facing left (her
 * front). Her white and red get an ink outline, as everything has here.
 */
import { Ragdoll, type Skeleton } from './ragdoll'

/** A part's pixels, a row at a time: '#' ink, 'o' white, 'r' red. */
const BODY = [
	'....################.....',
	'..####ooooooooooooo###...',
	'.#o###ooooooooooooo####..',
	'.#######################.',
	'.#o###ooooooooooooo###o#.',
	'#oo###ooooooooooooo###o#.',
	'########################.',
	'#oo###ooooooooooooo###o#.',
	...Array.from({ length: 7 }, () => ['#oo###ooooooooooooo###oo#', '#########################', '#oo###ooooooooooooo###oo#']).flat(),
	'#oo###ooooooooooooo###oo#',
	'#########################',
	'.#o###ooooooooooooo###o#.',
	'..#####################..',
]
/** An arm section, striped as her top is: round at either end, where it turns. */
const ARM = ['.###.', ...Array.from({ length: 7 }, () => ['#ooo#', '#ooo#', '#####']).flat(), '#ooo#', '#ooo#', '.###.']
/** A leg section: plain ink. */
const LEG = ['.###.', ...Array(35).fill('#####'), '.###.']
/** Her shoe, its toe pointing out to her front; the end of her leg goes in at its top right. */
const SHOE = ['......###', '.....####', '....#####', '#..####.#', '.#####..#']
/** Her far shoe, the other way round, its toe out to her back. */
const SHOE_FLIPPED = SHOE.map((row) => [...row].reverse().join(''))
const HAIR = [
	'.............#########.............',
	'..........##############...........',
	'.........#################.........',
	'.......####################........',
	'......######################.......',
	'.....#######################.......',
	'.....########################......',
	'....##########################.....',
	'....##########################.....',
	'....###########################....',
	'...############################....',
	'...############################....',
	'...############################....',
	'...#############################...',
	'..##############################...',
	'..##############################...',
	'..##############################...',
	'..###############################..',
	'..###############################..',
	'..###############################..',
	'..###############################..',
	'.################################..',
	'.################################..',
	'.#################################.',
	'.#################################.',
	'.#################################.',
	'.#################################.',
	'.#################################.',
	'.#################################.',
	'##################################.',
	'###################################',
	'###################################',
	'###########################.###.###',
	'##.####.#######..........#...#....#',
	'...###...#..##.....................',
]
const NECK = ['########', '#oooooo#', '#oooooo#', '#oooooo#', '#oooooo#', '.######.']
const HEAD = [
	'.........######.........',
	'......###oooooo###......',
	'.....#oooooooooooo##....',
	'....#ooooooooooooooo#...',
	'...#oooooooooooooooo#...',
	'..#oooooooooooooooooo#..',
	'.#ooooooooooooooooooo#..',
	'.#oooooooooooooooooooo#.',
	'#ooooooooooooooooooooo#.',
	'#ooooooooooooooooooooo#.',
	'#ooooooooooooooooooooo#.',
	'#oo##ooooooooooooo##oo#.',
	'#oooo##ooooooooo##ooooo#',
	'#oooo#o##ooooo##o#ooooo#',
	'#oooo#####ooo#####ooooo#',
	'#ooooo##ooooooo##oooooo#',
	'#ooooooooooo#oooooooooo#',
	'#ooooo#ooooo#ooo#ooooo#.',
	'#ooooo#oooooo#oo#ooooo#.',
	'.#oooo#oooooo#oo#ooooo#.',
	'.#oooo#ooooo#ooo#ooooo#.',
	'..#ooo#ooooooooo#ooooo#.',
	'...#oooooooooooooooooo#.',
	'....#oooooooooooooooo#..',
	'....#ooooooo##ooooooo#..',
	'.....#ooooo####oooooo#..',
	'......##oooo##oooooo#...',
	'........#oooooooooo#....',
	'.........##ooooooo##....',
	'...........##ooo##......',
	'.............###........',
]
const HAT = [
	'...........#########..............',
	'.........#############............',
	'........################..........',
	'.......##################.........',
	'......####################........',
	'.....######################.......',
	'.....#######################......',
	'.....#######################......',
	'.....####################oo#......',
	'.....#################oooooo#.....',
	'.....##############ooooooooo######',
	'.....##########ooooooooooo#######.',
	'.....#ooooooooooooooooo########...',
	'.....#oooooooooooo#########.......',
	'#####################.............',
	'##############....................',
]
/**
 * Her head from behind, her back to us, as the PSD has it: her hair, a little
 * of her chin and neck showing under it, and her hat the other way round.
 * Turned round, she's drawn mirrored, so these are flipped back for that.
 */
const HEAD_BACK = [
	'.............#########.............',
	'...........##############..........',
	'.........#################.........',
	'........####################.......',
	'.......######################......',
	'.......#######################.....',
	'......########################.....',
	'.....##########################....',
	'.....##########################....',
	'....###########################....',
	'....############################...',
	'....############################...',
	'....############################...',
	'...#############################...',
	'...##############################..',
	'...##############################..',
	'...##############################..',
	'..###############################..',
	'..###############################..',
	'..###############################..',
	'..###############################..',
	'..################################.',
	'..################################.',
	'.#################################.',
	'.#################################.',
	'.#################################.',
	'.#################################.',
	'.#################################.',
	'.#################################.',
	'.##################################',
	'###################################',
	'###################################',
	'###.###.###########################',
	'#....#...#.#####o##########.####.##',
	'...........####ooo#####..#...###...',
	'.............#oooo##...............',
	'...............ooo.................',
]
const HAT_BACK = [
	'..............#########...........',
	'............#############.........',
	'..........################........',
	'.........##################.......',
	'........####################......',
	'.......######################.....',
	'......#######################.....',
	'......#######################.....',
	'......#oo####################.....',
	'.....#oooooo#################.....',
	'######ooooooooo##############.....',
	'.#######ooooooooooo##########.....',
	'...########ooooooooooooooooo#.....',
	'.......#########oooooooooooo#.....',
	'.............#####################',
	'....................##############',
]
/** The plunger, its handle's end at the top, its cup at the bottom: upside down from the PSD's. */
const PLUNGER = [
	'rrrrrrrrrrrrr',
	'rrrrrrrrrrrrr',
	'.rrrrrrrrrrr.',
	'..rrrrrrrrr..',
	'...rrrrrrr...',
	'.....rrr.....',
	'.....rrr.....',
	...Array(19).fill('.....###.....'),
	'......#......',
].reverse()

type BoneName =
	| 'body'
	| 'head'
	| 'hat'
	| 'upperArmL'
	| 'forearmL'
	| 'plungerL'
	| 'upperArmR'
	| 'forearmR'
	| 'plungerR'
	| 'thighL'
	| 'shinL'
	| 'footL'
	| 'thighR'
	| 'shinR'
	| 'footR'

/**
 * Her bones, each after the one it hangs from, and the joint it turns about,
 * as she stands: the body's her middle, between her hips. A section turns
 * about the middle of its round top end, and the next hangs from the middle
 * of its bottom one; her shoes from the ends of her shins. L is her near
 * side as drawn, on the left; R her far side.
 */
const BONES: Record<BoneName, { parent?: BoneName; joint: [number, number] }> = {
	body: { joint: [49.5, 68.5] },
	head: { parent: 'body', joint: [49, 40] },
	hat: { parent: 'head', joint: [47, 12] },
	upperArmL: { parent: 'body', joint: [35.5, 42.5] },
	forearmL: { parent: 'upperArmL', joint: [35.5, 62.5] },
	plungerL: { parent: 'forearmL', joint: [35.5, 82.5] },
	upperArmR: { parent: 'body', joint: [63.5, 42.5] },
	forearmR: { parent: 'upperArmR', joint: [63.5, 62.5] },
	plungerR: { parent: 'forearmR', joint: [63.5, 82.5] },
	thighL: { parent: 'body', joint: [43.5, 68.5] },
	shinL: { parent: 'thighL', joint: [43.5, 100.5] },
	footL: { parent: 'shinL', joint: [43.5, 132.5] },
	thighR: { parent: 'body', joint: [55.5, 68.5] },
	shinR: { parent: 'thighR', joint: [55.5, 100.5] },
	footR: { parent: 'shinR', joint: [55.5, 132.5] },
}
const BONE_ORDER = Object.keys(BONES) as BoneName[]

/** Her parts, bottom first, each at its top left as she stands: her far arm and legs behind her body, her near arm in front. */
const PARTS: { rows: string[]; x: number; y: number; bone: BoneName }[] = [
	{ rows: PLUNGER, x: 57, y: 80, bone: 'plungerR' },
	{ rows: ARM, x: 61, y: 60, bone: 'forearmR' },
	{ rows: ARM, x: 61, y: 40, bone: 'upperArmR' },
	{ rows: LEG, x: 53, y: 98, bone: 'shinR' },
	{ rows: SHOE_FLIPPED, x: 54, y: 132, bone: 'footR' },
	{ rows: LEG, x: 53, y: 66, bone: 'thighR' },
	{ rows: LEG, x: 41, y: 98, bone: 'shinL' },
	{ rows: SHOE, x: 36, y: 132, bone: 'footL' },
	{ rows: LEG, x: 41, y: 66, bone: 'thighL' },
	{ rows: BODY, x: 37, y: 39, bone: 'body' },
	{ rows: HAIR, x: 31, y: 2, bone: 'head' },
	{ rows: NECK, x: 45, y: 35, bone: 'head' },
	{ rows: HEAD, x: 35, y: 8, bone: 'head' },
	{ rows: HAT, x: 30, y: 0, bone: 'hat' },
	{ rows: ARM, x: 33, y: 40, bone: 'upperArmL' },
	{ rows: ARM, x: 33, y: 60, bone: 'forearmL' },
	{ rows: PLUNGER, x: 29, y: 80, bone: 'plungerL' },
]

/**
 * Turned round, her back to us: the same parts, her far arm and leg drawn
 * in front now and her near ones behind, her head from behind. She's drawn
 * mirrored then, so her head's back is flipped here to come out as drawn.
 */
const flip = (rows: string[]) => rows.map((row) => [...row].reverse().join(''))
/** She mirrors about her middle. */
const MID = 49.5
const partOf = (bone: BoneName) => PARTS.find((p) => p.bone === bone && p.rows !== HAIR && p.rows !== NECK && p.rows !== HEAD) as (typeof PARTS)[number]
const PARTS_BACK: typeof PARTS = [
	...(['plungerL', 'forearmL', 'upperArmL', 'shinL', 'footL', 'thighL', 'shinR', 'footR', 'thighR', 'body'] as const).map(partOf),
	{ rows: flip(NECK), x: 2 * MID - 45 - NECK[0].length, y: 35, bone: 'head' },
	{ rows: flip(HEAD_BACK), x: 2 * MID - 33 - HEAD_BACK[0].length, y: 2, bone: 'head' },
	{ rows: flip(HAT_BACK), x: 2 * MID - 35 - HAT_BACK[0].length, y: 0, bone: 'hat' },
	...(['upperArmR', 'forearmR', 'plungerR'] as const).map(partOf),
]

/** How big she is, standing, and where her feet are: she stands on the bottom edge. */
export const PLUNGER_SIZE = { w: 70, h: 137 }
export const FEET = { x: 49, y: 137 }
/** From her wrist to the face of a plunger's cup, along its handle. */
const CUP = 24.5

/**
 * A pose: how far each bone's turned from how it hangs standing, in radians,
 * clockwise, from the one it hangs from; how far her middle's moved; and
 * whether she's turned round.
 * Turning a hanging limb clockwise swings it forward, to her front.
 */
export interface PlungerPose {
	x?: number
	y?: number
	angles: Partial<Record<BoneName, number>>
	/** Turned round, her back to us: drawn mirrored, her far side's arm and leg in front. */
	back?: boolean
}

// --- Drawing her ---------------------------------------------------------------

/** Room round her for her arms and legs to reach into. */
const PAD = 100
const BUF = { w: PLUNGER_SIZE.w + PAD * 2, h: PLUNGER_SIZE.h + PAD * 2 }
const EMPTY = 0
const INKED = 1
const WHITE = 2
const RED = 3
const RGB: Record<number, [number, number, number]> = { [INKED]: [0, 0, 0], [WHITE]: [255, 255, 255], [RED]: [255, 59, 0] }

const layers = (parts: typeof PARTS) => parts.map((p) => ({ ...p, grid: p.rows.map((row) => [...row].map((c) => (c === '#' ? INKED : c === 'o' ? WHITE : c === 'r' ? RED : EMPTY))) }))
const LAYERS = layers(PARTS)
const LAYERS_BACK = layers(PARTS_BACK)
/** Where a column goes, mirrored about her middle in the buffer. */
const MIRROR = 2 * (MID + PAD) - 1

let buffer: { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D; image: ImageData; cells: Uint8Array } | undefined

/** Where each bone's joint has gone, and how far it's turned in all. */
function place(pose: PlungerPose) {
	const out = {} as Record<BoneName, { a: number; x: number; y: number }>
	for (const name of BONE_ORDER) {
		const bone = BONES[name]
		const own = pose.angles[name] ?? 0
		if (!bone.parent) {
			out[name] = { a: own, x: bone.joint[0] + PAD + (pose.x ?? 0), y: bone.joint[1] + PAD + (pose.y ?? 0) }
			continue
		}
		const parent = out[bone.parent]
		const pj = BONES[bone.parent].joint
		const dx = bone.joint[0] - pj[0]
		const dy = bone.joint[1] - pj[1]
		const c = Math.cos(parent.a)
		const s = Math.sin(parent.a)
		out[name] = { a: parent.a + own, x: parent.x + c * dx - s * dy, y: parent.y + s * dx + c * dy }
	}
	return out
}

/** Paints her in a pose into the buffer, a pixel at a time, every part turned about its joint, ink round her white and red. */
function render(pose: PlungerPose) {
	if (!buffer) {
		const canvas = document.createElement('canvas')
		canvas.width = BUF.w
		canvas.height = BUF.h
		const g = canvas.getContext('2d')
		if (!g) throw new Error('No 2D canvas')
		buffer = { canvas, g, image: g.createImageData(BUF.w, BUF.h), cells: new Uint8Array(BUF.w * BUF.h) }
	}
	const { cells, image, g, canvas } = buffer
	cells.fill(EMPTY)
	const bones = place(pose)
	for (const part of pose.back ? LAYERS_BACK : LAYERS) {
		const { grid, bone: boneName } = part
		const b = bones[boneName]
		const [jx, jy] = BONES[boneName].joint
		const c = Math.cos(b.a)
		const s = Math.sin(b.a)
		const w = grid[0].length
		const h = grid.length
		// Its box, turned, to look over
		let x0 = Infinity
		let y0 = Infinity
		let x1 = -Infinity
		let y1 = -Infinity
		for (const [px, py] of [
			[part.x, part.y],
			[part.x + w, part.y],
			[part.x, part.y + h],
			[part.x + w, part.y + h],
		]) {
			const wx = b.x + c * (px - jx) - s * (py - jy)
			const wy = b.y + s * (px - jx) + c * (py - jy)
			x0 = Math.min(x0, wx)
			y0 = Math.min(y0, wy)
			x1 = Math.max(x1, wx)
			y1 = Math.max(y1, wy)
		}
		// Each pixel there takes the colour of the part's pixel it came from
		for (let y = Math.max(0, Math.floor(y0)); y < Math.min(BUF.h, Math.ceil(y1)); y++)
			for (let x = Math.max(0, Math.floor(x0)); x < Math.min(BUF.w, Math.ceil(x1)); x++) {
				const dx = x + 0.5 - b.x
				const dy = y + 0.5 - b.y
				const u = Math.floor(c * dx + s * dy + jx) - part.x
				const v = Math.floor(-s * dx + c * dy + jy) - part.y
				if (u < 0 || v < 0 || u >= w || v >= h) continue
				const colour = grid[v][u]
				if (colour) cells[y * BUF.w + x] = colour
			}
	}
	// Turned round: mirrored about her middle
	if (pose.back)
		for (let y = 0; y < BUF.h; y++) {
			const row = y * BUF.w
			for (let x = 0; x < BUF.w; x++) {
				const m = MIRROR - x
				if (m <= x) break
				const a = cells[row + x]
				cells[row + x] = m < BUF.w ? cells[row + m] : EMPTY
				if (m < BUF.w) cells[row + m] = a
			}
		}
	// Ink round her white and red, so they show on a pale sky
	const data = image.data
	const pale = (i: number) => cells[i] === WHITE || cells[i] === RED
	for (let i = 0; i < cells.length; i++) {
		let colour = cells[i]
		if (colour === EMPTY) {
			const x = i % BUF.w
			if ((x > 0 && pale(i - 1)) || (x < BUF.w - 1 && pale(i + 1)) || (i >= BUF.w && pale(i - BUF.w)) || (i < cells.length - BUF.w && pale(i + BUF.w))) colour = INKED
		}
		const rgb = RGB[colour]
		data[i * 4] = rgb ? rgb[0] : 0
		data[i * 4 + 1] = rgb ? rgb[1] : 0
		data[i * 4 + 2] = rgb ? rgb[2] : 0
		data[i * 4 + 3] = colour === EMPTY ? 0 : 255
	}
	g.putImageData(image, 0, 0)
	return canvas
}

/** Draws her in a pose, her feet (as she stands) at (x, y), facing left (as drawn) or right. */
export function drawPlunger(ctx: CanvasRenderingContext2D, x: number, y: number, pose: PlungerPose, facing: -1 | 1 = -1) {
	const canvas = render(pose)
	const left = FEET.x + PAD
	const top = FEET.y + PAD
	if (facing === -1) {
		ctx.drawImage(canvas, Math.round(x) - left, Math.round(y) - top)
		return
	}
	ctx.save()
	ctx.translate(Math.round(x), 0)
	ctx.scale(-1, 1)
	ctx.drawImage(canvas, -left, Math.round(y) - top)
	ctx.restore()
}

// --- Her limbs, reaching ----------------------------------------------------------------

type Limb = readonly [BoneName, BoneName, BoneName]
const LEGS = { L: ['thighL', 'shinL', 'footL'], R: ['thighR', 'shinR', 'footR'] } as const satisfies Record<string, Limb>
const ARMS = { L: ['upperArmL', 'forearmL', 'plungerL'], R: ['upperArmR', 'forearmR', 'plungerR'] } as const satisfies Record<string, Limb>

const dirOf = (a: [number, number], b: [number, number]) => Math.atan2(b[1] - a[1], b[0] - a[0])
const lengthOf = (a: [number, number], b: [number, number]) => Math.hypot(b[0] - a[0], b[1] - a[1])

/** Where the ends of her legs are, standing. */
const ANKLES = { L: BONES.footL.joint, R: BONES.footR.joint }

/**
 * Bends a limb so its end joint (the end of a leg, or a wrist) is at (x, y),
 * as she stands, wherever her body's gone: its middle joint bending out to
 * `out`'s side (-1 left, 1 right), and `up` too, and the last bone turned to
 * `end` (0 as it hangs standing), all told. As near as it reaches, if it
 * can't get there. Sets the limb's angles in the pose.
 */
function limbTo(pose: PlungerPose, limb: Limb, x: number, y: number, out: -1 | 1, end = 0, up = 0) {
	const [top, mid, tip] = limb
	const a = BONES[top].joint
	const b = BONES[mid].joint
	const c = BONES[tip].joint
	const upper = lengthOf(a, b)
	const lower = lengthOf(b, c)
	const body = pose.angles.body ?? 0
	const [bx, by] = BONES.body.joint
	const cos = Math.cos(body)
	const sin = Math.sin(body)
	const sx = bx + (pose.x ?? 0) + cos * (a[0] - bx) - sin * (a[1] - by)
	const sy = by + (pose.y ?? 0) + sin * (a[0] - bx) + cos * (a[1] - by)
	const d = Math.max(Math.abs(upper - lower) + 0.1, Math.min(upper + lower - 0.01, Math.hypot(x - sx, y - sy)))
	const toward = Math.atan2(y - sy, x - sx)
	const bend = Math.acos(Math.max(-1, Math.min(1, (upper * upper + d * d - lower * lower) / (2 * upper * d))))
	// Of the two ways the joint could go, the one out to that side (and up)
	const a1 = toward + bend
	const a2 = toward - bend
	const way = (a: number) => Math.cos(a) * out - Math.sin(a) * up
	const upperDir = way(a1) > way(a2) ? a1 : a2
	const mx = sx + Math.cos(upperDir) * upper
	const my = sy + Math.sin(upperDir) * upper
	const lowerDir = Math.atan2(sy + Math.sin(toward) * d - my, sx + Math.cos(toward) * d - mx)
	const upperTurn = upperDir - dirOf(a, b)
	const lowerTurn = lowerDir - dirOf(b, c)
	pose.angles[top] = upperTurn - body
	pose.angles[mid] = lowerTurn - upperTurn
	pose.angles[tip] = end - lowerTurn
}

/**
 * Puts a plunger's cup flat on something at (x, y), as she stands: its
 * handle turned `a` from hanging (0 the cup down on a floor, π up on a
 * ceiling, π/2 out ahead on a wall in front of her), her elbow bending out
 * to `out`'s side.
 */
function cupTo(pose: PlungerPose, side: 'L' | 'R', x: number, y: number, a: number, out: -1 | 1, up = 0) {
	limbTo(pose, ARMS[side], x + Math.sin(a) * CUP, y - Math.cos(a) * CUP, out, a, up)
}

/** A leg's end at (x, y), as she stands, from wherever her middle's gone: her knee out to `out`'s side. */
function footTo(pose: PlungerPose, side: 'L' | 'R', x: number, y: number, out: -1 | 1, up = 0) {
	limbTo(pose, LEGS[side], x, y, out, 0, up)
}

const clamp01 = (t: number) => Math.max(0, Math.min(1, t))

/** How high an ankle's lifted off her floor before it takes none of her weight, and goes where it likes. */
const OFF_GROUND = 12

/**
 * A pose on uneven ground, `under(x)` how far the ground is below her floor
 * at x, as she stands (less than 0, above it): each foot over the ground
 * under it as far as it was over her floor, and tilted with it, the more so
 * the more it's down on it; her body sunk to the lower ground of the feet
 * she's standing on, so neither leg has to stretch; and her legs bent to
 * fit, each knee the way it was.
 */
export function onGround(pose: PlungerPose, under: (x: number) => number): PlungerPose {
	const at = place(pose)
	const feet = (['L', 'R'] as const).map((side) => {
		const [thigh, shin, foot] = LEGS[side]
		const ankle = at[foot]
		const x = ankle.x - PAD
		const y = ankle.y - PAD
		return {
			side,
			x,
			y,
			turn: ankle.a,
			down: 1 - smooth((ANKLES[side][1] - y) / OFF_GROUND),
			dy: under(x),
			slope: (under(x + 4) - under(x - 4)) / 8,
			out: (at[shin].x < (at[thigh].x + ankle.x) / 2 ? -1 : 1) as -1 | 1,
		}
	})
	const standing = feet.filter((f) => f.down > 0)
	// Flat under both feet: as it is
	if (feet.every((f) => f.dy === 0 && f.slope === 0)) return pose
	const sink = standing.length ? Math.max(...standing.map((f) => f.dy * f.down)) : 0
	const out: PlungerPose = { ...pose, y: (pose.y ?? 0) + sink, angles: { ...pose.angles } }
	for (const f of feet) limbTo(out, LEGS[f.side], f.x, f.y + f.dy, f.out, f.turn + Math.atan(f.slope) * f.down)
	return out
}
const smooth = (t: number) => {
	const k = clamp01(t)
	return k * k * (3 - 2 * k)
}
const hump = (t: number) => Math.sin(Math.PI * clamp01(t))
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const TAU = Math.PI * 2
const wrap = (a: number) => a - TAU * Math.round(a / TAU)

/** A pose some of the way, `k`, from one to another: every bone the short way round, and where her middle is. Both facing the same way. */
export function blendPose(a: PlungerPose, b: PlungerPose, k: number): PlungerPose {
	const e = clamp01(k)
	const angles: PlungerPose['angles'] = {}
	for (const name of BONE_ORDER) {
		const from = a.angles[name] ?? 0
		angles[name] = from + wrap((b.angles[name] ?? 0) - from) * e
	}
	return { x: mix(a.x ?? 0, b.x ?? 0, e), y: Math.round(mix(a.y ?? 0, b.y ?? 0, e)), angles, back: e < 0.5 ? a.back : b.back }
}

/** Her head snapped over, sudden, her hat jolted the other way. */
export function twitched(pose: PlungerPose, by: number): PlungerPose {
	if (!by) return pose
	return { ...pose, angles: { ...pose.angles, head: (pose.angles.head ?? 0) + by, hat: (pose.angles.hat ?? 0) - by * 0.4 } }
}

// --- Turned round ------------------------------------------------------------------------------

export type Side = 'L' | 'R'
export const otherSide = (side: Side): Side => (side === 'L' ? 'R' : 'L')
const PAIRS = [
	['upperArmL', 'upperArmR'],
	['forearmL', 'forearmR'],
	['plungerL', 'plungerR'],
	['thighL', 'thighR'],
	['shinL', 'shinR'],
	['footL', 'footR'],
] as const

/**
 * A pose as it looks, turned round to the other way: drawn mirrored, its
 * sides swapped, it comes out the same, but her back's to us, her head's
 * from behind, and the arm and leg nearer her front now are in front.
 */
function turned(pose: PlungerPose): PlungerPose {
	const angles: PlungerPose['angles'] = {}
	for (const name of BONE_ORDER) angles[name] = -(pose.angles[name] ?? 0)
	for (const [l, r] of PAIRS) {
		angles[l] = -(pose.angles[r] ?? 0)
		angles[r] = -(pose.angles[l] ?? 0)
	}
	return { x: -(pose.x ?? 0), y: pose.y, angles, back: !pose.back }
}
/** A pose worked out as she faces us, seen from behind if she's turned round. */
const seen = (pose: PlungerPose, back: boolean) => (back ? turned(pose) : pose)

/** Where a joint's got to in a pose, as she stands, as she's drawn (mirrored, turned round), and how far it's turned in all. */
function jointAt(pose: PlungerPose, bone: BoneName) {
	const b = place(pose)[bone]
	const x = b.x - PAD
	return { x: pose.back ? 2 * MID - x : x, y: b.y - PAD, a: pose.back ? -b.a : b.a }
}

/**
 * Where a plunger's cup is in a pose, from her feet, as she's drawn facing
 * left; and which way it faces, out from her hand.
 */
export function cupAt(pose: PlungerPose, side: Side) {
	const w = jointAt(pose, side === 'L' ? 'plungerL' : 'plungerR')
	const dx = -Math.sin(w.a)
	const dy = Math.cos(w.a)
	return { x: w.x + dx * CUP - FEET.x, y: w.y + dy * CUP - FEET.y, dx, dy }
}

// --- On the ground ------------------------------------------------------------------------

/** Where her cups hang, either side of her, out from her shoulders. */
const FLOOR_CUPS = { L: 20, R: 79 }
/** How high her cups swing as she creeps, just off the floor: her arms don't reach it, stood up on her long legs. */
const CUPS_SWING = 112
/** How far she's sunk on her legs, stood and creeping: her knees always bent. */
const SUNK = 14
/** Where a leg's foot is drawn up to, off the floor: its knee up and out in front, like a heron's. */
const RAISED = { dx: -36, dy: -32 }
/** How much further in her near cup hangs, stood on one leg, clear of her knee. */
const NEAR_IN = 12
/** Over her standing foot: her middle this much of the way to it. */
const BALANCE = 0.6

/** Where her middle is, balanced over her standing foot. */
const balanced = (down: Side) => (ANKLES[down][0] - BONES.body.joint[0]) * BALANCE
/** Where a leg's foot is, drawn up, her middle moved `ox` along. */
const raisedFoot = (side: Side, ox: number, t = 0): [number, number] => [ANKLES[side][0] + ox + RAISED.dx + Math.sin(t * 0.037) * 3, ANKLES[side][1] + RAISED.dy + Math.sin(t * 0.029 + 1) * 3]

/** Her plungers hanging off her arms, just off the floor, swaying, their cups `ahead` further on. */
function cupsDown(pose: PlungerPose, t: number, ahead: { L: number; R: number } = { L: 0, R: 0 }, lift = { L: 0, R: 0 }) {
	const low = CUPS_SWING + (pose.y ?? 0) * 0.6
	cupTo(pose, 'L', FLOOR_CUPS.L - ahead.L + Math.sin(t * 0.04) * 2, low - lift.L, 0.3 + Math.sin(t * 0.04) * 0.1, -1)
	cupTo(pose, 'R', FLOOR_CUPS.R - ahead.R + Math.sin(t * 0.04 + 1.3) * 2, low - lift.R, -0.25 + Math.sin(t * 0.04 + 1.3) * 0.1, 1)
}

/**
 * Standing on one leg, `up` drawn up, its knee out in front, the foot
 * feeling slowly about in the air; her standing knee bent, swaying over it
 * to keep her balance, breathing, her head and hat nodding. `down` sets the
 * foot she's holding up down on the floor, 0 to 1.
 */
export function standing(t: number, up: Side = 'L', down = 0): PlungerPose {
	const breathe = Math.sin(t * 0.05)
	const stand = otherSide(up)
	const ox = mix(balanced(stand), 0, smooth(down))
	const pose: PlungerPose = {
		x: Math.round(ox + Math.sin(t * 0.021) * 1.5),
		y: Math.round(SUNK + breathe * 0.6),
		angles: {
			body: Math.sin(t * 0.017) * 0.04,
			head: Math.sin(t * 0.021) * 0.07,
			hat: Math.sin(t * 0.021 + 1) * 0.05,
		},
	}
	footTo(pose, stand, ANKLES[stand][0], ANKLES[stand][1], -1)
	const [rx, ry] = raisedFoot(up, ox, t)
	const k = smooth(down)
	footTo(pose, up, mix(rx, ANKLES[up][0], k), mix(ry, ANKLES[up][1], k), -1, 1 - k)
	// Her near plunger hanging in by her side, out of the way of her knee
	cupsDown(pose, t, { L: -NEAR_IN * (1 - k), R: 0 })
	return pose
}

/** How far she gets with each creeping step. */
export const CREEP_STEP = 40

/**
 * How a step goes, as the mime's do:
 * - reach: her raised leg reaches out, and she lunges over onto it.
 * - high: her raised knee comes right up and out, like an insect's, then down.
 * - knock: her knees knocked in, bending the wrong way, scraping along.
 */
export type StepKind = 'reach' | 'high' | 'knock'

/**
 * Creeping, a step at a time, towards her front (to the left, as drawn),
 * from standing on one leg to standing on the other: the leg she's holding
 * up, `lead`, reaches out and down; she sinks low, her knees bent right up,
 * and lunges over onto it; then draws the other up off the floor after her.
 * Her plungers step too, like another pair of legs feeling along just off
 * the floor. Her foot stays put while it's down. `step` is how far through
 * the step she is, 0 to 1; by the end she's CREEP_STEP further on, standing
 * on `lead`.
 */
export function creeping(step: number, t: number, kind: StepKind = 'reach', lead: Side = 'L'): PlungerPose {
	const p = clamp01(step)
	const trail = otherSide(lead)
	const reach = smooth(p / 0.45)
	const lunge = smooth((p - 0.25) / 0.5)
	const lift = smooth((p - 0.55) / 0.45)
	const sink = hump(p)
	const knock = kind === 'knock'
	const high = kind === 'high'
	const from = balanced(trail)
	const to = -CREEP_STEP + balanced(lead)
	const pose: PlungerPose = {
		x: mix(from, to, lunge),
		y: Math.round(SUNK + (knock ? 26 : 20) * sink),
		angles: {
			body: -0.12 * sink + (knock ? Math.sin(p * Math.PI * 4) * 0.05 : 0),
			head: 0.12 * hump(p) + (knock ? -0.25 * sink : 0) + Math.sin(t * 0.11) * 0.02,
			hat: 0.12 * Math.sin(Math.PI * p - 0.7),
		},
	}
	const knee: -1 | 1 = knock ? 1 : -1
	// Her raised foot out and down, ahead
	const [ux, uy] = raisedFoot(lead, from)
	const [px, py] = [ANKLES[lead][0] - CREEP_STEP, ANKLES[lead][1]]
	footTo(pose, lead, mix(ux, px, reach), mix(uy, py, reach) - (high ? 34 : 10) * hump(p / 0.45), knee, 1 - reach)
	// Her other drawn up off the floor after her
	const [qx, qy] = raisedFoot(trail, to)
	footTo(pose, trail, mix(ANKLES[trail][0], qx, lift), mix(ANKLES[trail][1], qy, lift) - 6 * hump((p - 0.55) / 0.45), knock ? 1 : -1, lift)
	cupsDown(pose, t, { L: -NEAR_IN + (CREEP_STEP + NEAR_IN) * smooth(p / 0.35) - NEAR_IN * smooth((p - 0.6) / 0.4), R: CREEP_STEP * smooth((p - 0.62) / 0.38) }, { L: 14 * hump(p / 0.35), R: 10 * hump((p - 0.62) / 0.38) })
	return pose
}

/** Crouched right down, her knees out wide, her cups on the floor either side: to spring, or landed. */
function crouched(t: number): PlungerPose {
	const pose: PlungerPose = { y: 40, angles: { body: 0.04, head: -0.12 + Math.sin(t * 0.05) * 0.04, hat: 0.18 } }
	footTo(pose, 'L', ANKLES.L[0] - 18, ANKLES.L[1], -1, 1)
	footTo(pose, 'R', ANKLES.R[0] + 18, ANKLES.R[1], 1, 1)
	cupTo(pose, 'L', 12, FEET.y, 0.4, -1, 1)
	cupTo(pose, 'R', 87, FEET.y, -0.4, 1, 1)
	return pose
}

/** Sat on the floor: how far her body's down; how far out in front her feet go; where her cups are, on the floor beside her, and how much further back, lying; and how far back she leans, sat, and lying flat. */
const SAT = { down: 60, feet: 56, cups: { L: 6, R: 88 }, reach: 40, lean: 0.18, flat: 1.45 }

/**
 * Sat up on the floor, knocked down, getting her breath back: her long legs
 * out along the floor that way, `side` (-1 left, as drawn, or 1), knees up,
 * her plungers stuck on the floor either side of her to hold herself up,
 * shaking her head; `lean` 1, still lying flat on her back, 0 sat right up.
 */
export function sittingUp(t: number, lean = 0, side: -1 | 1 = -1): PlungerPose {
	const shake = Math.sin(t * 0.22) * 0.18 * (1 - lean)
	const back = mix(SAT.lean, SAT.flat, lean)
	const pose: PlungerPose = { y: SAT.down, angles: { body: -side * back, head: side * 0.1 + shake, hat: -shake * 0.6 } }
	footTo(pose, 'L', ANKLES.L[0] + side * SAT.feet, ANKLES.L[1], side, 1)
	footTo(pose, 'R', ANKLES.R[0] + side * (SAT.feet + 8), ANKLES.R[1], side, 1)
	const reach = SAT.reach * lean * side
	cupTo(pose, 'L', SAT.cups.L - reach, FEET.y, 0.3, -1, 1)
	cupTo(pose, 'R', SAT.cups.R - reach, FEET.y, -0.3, 1, 1)
	return pose
}

/** How far down the lowest of a pose goes, as it stands, its joints and the ends of its last bones, and how thick it is there. */
function lowest(pose: PlungerPose) {
	const at = place(pose)
	let low = -Infinity
	for (const name of BONE_ORDER) {
		const b = at[name]
		low = Math.max(low, b.y - PAD + (SKELETON.thick[name] ?? 2))
		const tip = SKELETON.tips[name]
		if (!tip) continue
		const [jx, jy] = BONES[name].joint
		low = Math.max(low, b.y - PAD + Math.sin(b.a) * (tip[0] - jx) + Math.cos(b.a) * (tip[1] - jy) + (SKELETON.thick[`${name}*`] ?? 2))
	}
	return low
}

/** From one pose on the floor into another: blended, and kept down on the floor all the way, never floating up off it, or through it. */
function blendOnFloor(a: PlungerPose, b: PlungerPose, k: number): PlungerPose {
	const pose = blendPose(a, b, k)
	const sink = mix(lowest(a), lowest(b), k) - lowest(pose)
	return { ...pose, y: Math.round((pose.y ?? 0) + sink) }
}

/** Getting up: how far through (0 to 1) she's flat on her back; sat up; sat a moment; up on her feet in a crouch, her cups on the floor; crouched a moment; and then the rest of the way up. */
const GET_UP = { roll: 0.12, sit: 0.26, sat: 0.42, crouch: 0.64, crouched: 0.74 }

/**
 * Getting back up, deliberately, from lying however she fell, `k` 0 to 1:
 * flat on her back, and sitting up, a moment to come round; getting her feet under her, down in
 * a crouch, leaning on her plungers; a moment; and pushing herself up into
 * `end`.
 */
export function gettingUp(lying: PlungerPose, k: number, t: number, end: PlungerPose): PlungerPose {
	const { roll, sit, sat, crouch, crouched: held } = GET_UP
	const low = crouched(t)
	// Flat on her back first, her legs out whichever way they lie, her head the other
	const side = wrap(lying.angles.body ?? 0) > 0 ? -1 : 1
	if (k < roll) return blendOnFloor(lying, sittingUp(t, 1, side), smooth(k / roll))
	if (k < sit) return sittingUp(t, 1 - smooth((k - roll) / (sit - roll)), side)
	if (k < sat) return sittingUp(t, 0, side)
	if (k < crouch) return blendOnFloor(sittingUp(t, 0, side), low, smooth((k - sat) / (crouch - sat)))
	if (k < held) return low
	return blendPose(low, end, smooth((k - held) / (1 - held)))
}

/** Sinking into a crouch from standing on one leg, `k` 0 standing to 1 right down; or, coming back up out of one, from 1 to 0. */
export function crouching(k: number, t: number, up: Side = 'L'): PlungerPose {
	return blendPose(standing(t, up), crouched(t), smooth(k))
}

// --- Her plunger shot out ------------------------------------------------------------------

/** From her shoulder to her cup, her arm straight: as far as she reaches. */
export const ARM_REACH = lengthOf(BONES.upperArmL.joint, BONES.plungerL.joint) + CUP - 2
/** A cup facing out along a line from her shoulder at `a`, its handle along it. */
const facingOut = (a: number) => Math.atan2(-Math.cos(a), Math.sin(a))

/** Her near shoulder, on one leg, `up` held up, sunk `sink` and leaning `lean`, as she stands. */
export function shoulder(up: Side, sink: number, lean: number) {
	return jointAt({ x: Math.round(balanced(otherSide(up))), y: Math.round(SUNK + sink), angles: { body: lean } }, 'upperArmL')
}

/**
 * On one leg, her near plunger out from her shoulder along `a` (0 out
 * behind her, π/2 straight down, π out in front, 3π/2 straight up), its cup
 * `r` from her shoulder, facing out: shot out at something, or swinging it
 * round. She leans `lean` (back, less than 0 into it) and sinks `sink`; her
 * raised leg kicked out behind for balance, her other plunger flung back.
 */
export function plungerOut(t: number, up: Side, a: number, r: number, lean: number, sink: number): PlungerPose {
	const stand = otherSide(up)
	const pose: PlungerPose = { x: Math.round(balanced(stand)), y: Math.round(SUNK + sink), angles: { body: lean, head: -lean * 0.6 - 0.08, hat: 0.15 + lean * 0.3 } }
	footTo(pose, stand, ANKLES[stand][0], ANKLES[stand][1], -1)
	footTo(pose, up, ANKLES[up][0] + 30, ANKLES[up][1] - 40 + Math.sin(t * 0.09) * 3, 1, 0.6)
	cupTo(pose, 'R', 96, 78 + (pose.y ?? 0), -1.3, 1, 1)
	reachOut(pose, a, r)
	return pose
}

/** Her near plunger out from her shoulder along `a`, its cup `r` from it, facing out: in a pose worked out as she faces us. */
function reachOut(pose: PlungerPose, a: number, r: number) {
	const s = jointAt(pose, 'upperArmL')
	cupTo(pose, 'L', s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, facingOut(a), 1, 1)
}

/** The arm she reaches out with, in a pose: her near one, or, turned round, her far one, in front now. */
export const frontArm = (pose: PlungerPose): Side => (pose.back ? 'R' : 'L')
/** The shoulder of that arm, as she stands, as she's drawn facing left. */
export const frontShoulder = (pose: PlungerPose) => jointAt(pose, pose.back ? 'upperArmR' : 'upperArmL')

// --- Up to a ceiling, and hanging from it ----------------------------------------------------

/** Her plungers up over her head, her arms straight up and out a little, her legs hanging: springing up, or dropping off. */
function armsUp(t: number): PlungerPose {
	const wobble = Math.sin(t * 0.3) * 0.04
	return {
		y: 0,
		angles: {
			body: 0,
			head: 0.1,
			hat: -0.15,
			upperArmL: Math.PI - 0.22 + wobble,
			forearmL: 0.05,
			plungerL: 0,
			upperArmR: -(Math.PI - 0.22) - wobble,
			forearmR: -0.05,
			plungerR: 0,
			thighL: 0.2,
			shinL: -0.35,
			thighR: -0.15,
			shinR: 0.3,
		},
	}
}

/** How far over her feet (as she stands) her cups get, her arms straight up, springing up to a ceiling. */
export const REACH_UP = FEET.y + 20

/** Springing up for a ceiling, from her crouch: `k` 0 just off the floor to 1 at full stretch. */
export function springing(k: number, t: number): PlungerPose {
	return blendPose(crouched(t), armsUp(t), smooth(k / 0.6))
}

/** Where the ceiling she's hanging from is, her cups stuck to it, over her feet as she stands: so she's drawn this far under it. */
export const CEIL = -10
export const HANG_DROP = FEET.y - CEIL
/** Where her cups stick, hanging, either side of her head, out from her shoulders. */
const HANG_CUPS = { L: 22, R: 77 }

/**
 * Her legs, hanging: drawn up, the knees out to the sides like a spider's,
 * slowly feeling about, each on its own; `kick` more, swinging along.
 */
function dangle(pose: PlungerPose, t: number, kick = 0) {
	const a = Math.sin(t * 0.031)
	const b = Math.sin(t * 0.026 + 2)
	const ox = pose.x ?? 0
	const oy = pose.y ?? 0
	footTo(pose, 'L', ANKLES.L[0] + ox - 16 + 8 * a + 8 * kick, ANKLES.L[1] + oy - 46 - 10 * Math.max(0, a), -1, 0.4)
	footTo(pose, 'R', ANKLES.R[0] + ox + 16 + 8 * b + 6 * kick, ANKLES.R[1] + oy - 46 - 10 * Math.max(0, b), 1, 0.4)
}

/**
 * Hanging from a ceiling by her two plungers, their cups stuck to it either
 * side of her head, her elbows out; swaying a little, her head on one side,
 * her legs drawn up and feeling about. Facing us, or her back to us.
 */
export function hanging(t: number, back = false): PlungerPose {
	const sway = Math.sin(t * 0.023)
	const pose: PlungerPose = {
		x: Math.round(sway * 2),
		y: Math.round(Math.sin(t * 0.05)),
		angles: { body: sway * 0.05, head: 0.28 + Math.sin(t * 0.019) * 0.1, hat: -0.12 + Math.sin(t * 0.019 + 1) * 0.06 },
	}
	dangle(pose, t)
	cupTo(pose, 'L', HANG_CUPS.L, CEIL, Math.PI, -1)
	cupTo(pose, 'R', HANG_CUPS.R, CEIL, Math.PI, 1)
	return seen(pose, back)
}

/** How far she gets along a ceiling with each swing: from one cup to past the other. */
export const SWING_STEP = HANG_CUPS.R - HANG_CUPS.L

/**
 * Along a ceiling towards her front, hand over hand: her back cup popped
 * off and swung on past the front one, low under it, her body swinging
 * after it; halfway, she turns right round, so the arm that's swinging
 * comes round in front of her; and it sticks back on ahead. By the end
 * she's SWING_STEP further on, turned round from how she was, `back`.
 */
export function swinging(step: number, t: number, back = false): PlungerPose {
	const p = clamp01(step)
	const e = smooth(p)
	const swing = Math.sin(TAU * p)
	const pose: PlungerPose = {
		x: Math.round(-SWING_STEP * e),
		y: Math.round(5 * hump(p)),
		angles: { body: 0.14 * swing, head: 0.22 - 0.18 * swing, hat: -0.12 + 0.1 * swing },
	}
	dangle(pose, t, swing)
	const held: [number, number] = [HANG_CUPS.L, CEIL]
	const moving: [number, number] = [HANG_CUPS.R - 2 * SWING_STEP * e, CEIL + 14 * hump(p)]
	const turn = p >= 0.5
	const [l, r] = turn ? [moving, held] : [held, moving]
	const tilt = 0.4 * hump(p)
	cupTo(pose, 'L', l[0], l[1], Math.PI + (turn ? tilt : 0), -1)
	cupTo(pose, 'R', r[0], r[1], Math.PI + (turn ? 0 : tilt), 1)
	return seen(pose, turn !== back)
}

/**
 * Dropped off a ceiling, falling: her plungers flung up and out, her legs
 * spread wide, reaching down to land on whatever's under her.
 */
export function dropping(t: number, back = false): PlungerPose {
	const claw = Math.sin(t * 0.5) * 0.08
	const pose: PlungerPose = {
		y: 0,
		angles: {
			body: Math.sin(t * 0.2) * 0.03,
			head: -0.15,
			hat: 0.3,
			upperArmL: Math.PI - 0.75 + claw,
			forearmL: -0.55,
			plungerL: 0.2,
			upperArmR: -(Math.PI - 0.75) - claw,
			forearmR: 0.55,
			plungerR: -0.2,
		},
	}
	footTo(pose, 'L', ANKLES.L[0] - 22, ANKLES.L[1] - 18, -1, 0.5)
	footTo(pose, 'R', ANKLES.R[0] + 22, ANKLES.R[1] - 18, 1, 0.5)
	return seen(pose, back)
}

/**
 * Hanging by one plunger, her body swung in under it, her other plunger out
 * from her shoulder along `a` (as plungerOut), its cup `r` from it: shot out
 * at something under her, or swinging it round. Facing us, or her back to us
 * (drawn the same, but it's her other arm that's in front, and reaches).
 */
export function hangingOut(t: number, back: boolean, a: number, r: number): PlungerPose {
	const pose: PlungerPose = {
		x: 12,
		y: Math.round(4 + Math.sin(t * 0.05)),
		angles: { body: 0.1, head: -0.2 + Math.sin(t * 0.019) * 0.06, hat: 0.2 },
	}
	dangle(pose, t, 0.6)
	cupTo(pose, 'R', HANG_CUPS.R, CEIL, Math.PI, 1)
	reachOut(pose, a, r)
	return seen(pose, back)
}

/** Stamping: where her cups are held up over her head, together, as she stands; how high her feet are tucked up under her; and how far in, together. */
const STAMP = { cupsL: 41, cupsR: 58, cupsUp: -24, tuck: 58, together: 5 }

/**
 * Dropped on something, like a rubber stamp: rigid, her plungers held up
 * straight over her head together, cups up, for its handle; `k` 0, her
 * feet tucked right up under her, knees out, 1 driven straight down,
 * together, flat.
 */
export function stamping(k: number, t: number, back = false): PlungerPose {
	const e = clamp01(k)
	const quiver = Math.sin(t * 0.9) * 0.6 * (1 - e)
	const pose: PlungerPose = {
		y: 0,
		angles: { body: 0, head: mix(0.12, -0.05, e), hat: mix(-0.1, 0.05, e) },
	}
	cupTo(pose, 'L', STAMP.cupsL, STAMP.cupsUp + quiver, Math.PI, -1)
	cupTo(pose, 'R', STAMP.cupsR, STAMP.cupsUp - quiver, Math.PI, 1)
	const tuck = STAMP.tuck * (1 - e)
	footTo(pose, 'L', ANKLES.L[0] + STAMP.together - 6 * (1 - e), ANKLES.L[1] - tuck, -1)
	footTo(pose, 'R', ANKLES.R[0] - STAMP.together + 6 * (1 - e), ANKLES.R[1] - tuck, 1)
	return seen(pose, back)
}

/**
 * Hanging, about to stamp down on something under her: her feet drawn right
 * up tight under her, together, knees out, `k` 0 hanging as ever to 1 all
 * the way up, quivering.
 */
export function tuckingUp(k: number, t: number, back = false): PlungerPose {
	const pose: PlungerPose = {
		x: 0,
		y: Math.round(Math.sin(t * 0.05)),
		angles: { body: 0, head: 0.12, hat: -0.1 },
	}
	const quiver = Math.sin(t * 0.9) * 0.6
	cupTo(pose, 'L', HANG_CUPS.L, CEIL, Math.PI, -1)
	cupTo(pose, 'R', HANG_CUPS.R, CEIL, Math.PI, 1)
	const oy = pose.y ?? 0
	footTo(pose, 'L', ANKLES.L[0] + STAMP.together - 6 + quiver, ANKLES.L[1] + oy - STAMP.tuck, -1)
	footTo(pose, 'R', ANKLES.R[0] - STAMP.together + 6 - quiver, ANKLES.R[1] + oy - STAMP.tuck, 1)
	return blendPose(hanging(t, back), seen(pose, back), smooth(k))
}

/** Let go of a ceiling, `k` 0 just let go to 1 well into the drop: from hanging to dropping. */
export function lettingGo(k: number, t: number, back = false, to = dropping(t, back), from = hanging(t, back)): PlungerPose {
	return blendPose(from, to, smooth(k))
}

// --- Up a wall ----------------------------------------------------------------------------

/** Where the wall she's climbing is, in front of her, from where she's drawn (as she stands). */
export const WALL_X = 0
/** How far she gets up a wall with each pull. */
export const CLIMB_STEP = 22
/** Where her higher cup's stuck on the wall, at the start of a pull: about her shoulders. */
const CLIMB_TOP = 28
/** A cup on the wall: pointing straight in at it, and a little up, its handle out to her hand. */
const ON_WALL = Math.PI / 2 + 0.12

/**
 * Climbing a wall in front of her, a pull at a time, held off it on her
 * plungers' handles like poles: her lower cup popped off, up past the other
 * and stuck back on above it; and she hauls herself up after it, her front
 * leg walking up the wall, her back one kicking about under her. By the end
 * she's CLIMB_STEP higher, her cups the other way round: `lead` is which one
 * moves.
 */
export function climbing(step: number, t: number, lead: 'L' | 'R' = 'L'): PlungerPose {
	const p = clamp01(step)
	const move = smooth((p - 0.05) / 0.5)
	const off = hump((p - 0.05) / 0.5)
	const rise = smooth((p - 0.35) / 0.6)
	const pose: PlungerPose = {
		x: -6,
		y: Math.round(-CLIMB_STEP * rise),
		angles: { body: -0.08 + 0.04 * Math.sin(TAU * p), head: -0.15 + Math.sin(t * 0.03) * 0.06, hat: 0.1 },
	}
	const still = lead === 'L' ? 'R' : 'L'
	cupTo(pose, still, WALL_X, CLIMB_TOP, ON_WALL, still === 'L' ? -1 : 1, 1)
	cupTo(pose, lead, WALL_X + 9 * off, mix(CLIMB_TOP + CLIMB_STEP, CLIMB_TOP - CLIMB_STEP, move), ON_WALL + 0.4 * off, lead === 'L' ? -1 : 1, 1)
	// Her front leg walking up the wall, the back one kicking about under her
	const ox = pose.x ?? 0
	const oy = pose.y ?? 0
	const walk = smooth((p - 0.3) / 0.4)
	footTo(pose, 'L', WALL_X + 4, mix(92, 92 - CLIMB_STEP, walk) - 6 * hump((p - 0.3) / 0.4), -1, 1)
	footTo(pose, 'R', ANKLES.R[0] + ox - 10 + 8 * Math.sin(t * 0.07), ANKLES.R[1] + oy - 24 - 6 * Math.sin(t * 0.05 + 1), 1)
	return pose
}

/**
 * On a wall, between pulls, held on it by her far plunger, her near one out
 * from her shoulder along `a` (as plungerOut), its cup `r` from it: shot out
 * at something, or swinging it round. `lead` as climbing.
 */
export function climbingOut(t: number, lead: Side, a: number, r: number): PlungerPose {
	const pose = climbing(0, t, lead)
	pose.angles.head = 0.25
	reachOut(pose, a, r)
	return pose
}

/** Climbed to the top of the wall: her cups on its top, hauling herself up and over onto it, crouched. `k` 0 to 1. */
export function climbingOver(k: number, t: number, lead: 'L' | 'R'): PlungerPose {
	return blendPose(climbing(0, t, lead), crouched(t), smooth(k))
}

// --- Tripped, stunned, hopping over ------------------------------------------------------

/** The top of her hat, from her feet, in a pose, as she's drawn facing left. */
export function hatTopAt(pose: PlungerPose) {
	const h = jointAt(pose, 'hat')
	return { x: h.x + Math.sin(h.a) * 12 - FEET.x, y: h.y - Math.cos(h.a) * 12 - FEET.y }
}

/** Her bones for a rag doll: where her hat, plungers and shoes end; how thick she is; and how far her neck, knees and elbows fold. */
const SKELETON: Skeleton<BoneName> = {
	bones: BONES,
	tips: { hat: [47, 0], plungerL: [35.5, 107], plungerR: [63.5, 107], footL: [36, 136], footR: [62, 136] },
	ends: { body: 'head' },
	thick: { body: 8, head: 6, hat: 12, 'hat*': 4, upperArmL: 5, upperArmR: 5, thighL: 6, thighR: 6, 'plungerL*': 5, 'plungerR*': 5 },
	keep: [
		['body', 'hat', 0.85],
		['thighL', 'footL', 0.45],
		['thighR', 'footR', 0.45],
		['upperArmL', 'plungerL', 0.3],
		['upperArmR', 'plungerR', 0.3],
	],
	// Her neck a little either way, her elbows bending forward, her knees back
	limits: {
		head: [-0.5, 0.5],
		hat: [-0.3, 0.3],
		forearmL: [-0.1, 2.5],
		forearmR: [-0.1, 2.5],
		plungerL: [-0.7, 0.7],
		plungerR: [-0.7, 0.7],
		thighL: [-0.6, 2.2],
		thighR: [-0.6, 2.2],
		shinL: [-2.5, 0.1],
		shinR: [-2.5, 0.1],
		footL: [-0.5, 0.7],
		footR: [-0.5, 0.7],
	},
	floor: FEET.y,
}
/** A rag doll of her, let go from a pose: tripped, or knocked silly; on flat ground, or ground as high as `floorAt` says, as she stands. */
export const ragdollOf = (pose: PlungerPose, floorAt?: (x: number) => number) => new Ragdoll(SKELETON, place(pose), PAD, floorAt)

/**
 * Stunned: both feet down, knock-kneed, swaying round and round on the
 * spot, her head lolling, her plungers dragging on the floor.
 */
export function dazedOnFeet(t: number): PlungerPose {
	const w = Math.sin(t * 0.08)
	const v = Math.cos(t * 0.08)
	const pose: PlungerPose = {
		x: Math.round(w * 4),
		y: SUNK + 10,
		angles: { body: w * 0.12, head: 0.25 + v * 0.3, hat: -0.2 - v * 0.25 },
	}
	footTo(pose, 'L', ANKLES.L[0] - 8, ANKLES.L[1], 1)
	footTo(pose, 'R', ANKLES.R[0] + 8, ANKLES.R[1], -1)
	cupTo(pose, 'L', FLOOR_CUPS.L + w * 6, FEET.y, 0.5 + w * 0.2, -1)
	cupTo(pose, 'R', FLOOR_CUPS.R + w * 6, FEET.y, -0.5 + w * 0.2, 1)
	return pose
}

/** Getting over something low going under her: how far out each foot goes, wide; how far she sinks between them; how high a foot comes up; how far she leans over the foot that's down. */
const STRADDLE = { out: 32, sink: 12, foot: 44, lean: 9 }

/** Where her feet are, as she stands, planted wide `spread` of the way, 0 to 1: each well out from under her. */
export const straddlingFeet = (spread: number) => ({ L: ANKLES.L[0] - STRADDLE.out * smooth(spread), R: ANKLES.R[0] + STRADDLE.out * smooth(spread) })

/**
 * Getting over something low going under her, a foot at a time: the foot
 * she holds up, `up`, put down, and her feet planted wide, `spread` of the
 * way, 0 to 1, her sunk between them; then each foot drawn up under her,
 * `liftL` and `liftR` of the way, its knee up in front, while it's going
 * under that one, her leaning over the other; her plungers up off the
 * floor, the higher she's up.
 */
export function straddling(spread: number, liftL: number, liftR: number, t: number, up: Side = 'L'): PlungerPose {
	const s = smooth(spread)
	const lift = { L: smooth(liftL), R: smooth(liftR) }
	const high = Math.max(lift.L, lift.R)
	const ox = mix(balanced(otherSide(up)), (lift.L - lift.R) * STRADDLE.lean, s)
	const pose: PlungerPose = {
		x: Math.round(ox + Math.sin(t * 0.021) * 1.5 * (1 - s)),
		y: Math.round(SUNK + STRADDLE.sink * s),
		angles: { body: 0.06 * (lift.R - lift.L), head: -0.15 * high + Math.sin(t * 0.021) * 0.07, hat: 0.2 * high },
	}
	const wide = straddlingFeet(spread)
	for (const side of ['L', 'R'] as const) {
		const to: [number, number] = [wide[side] - 6 * lift[side], ANKLES[side][1] - STRADDLE.foot * lift[side]]
		// The foot she was holding up, down out wide first
		if (side === up) {
			const [rx, ry] = raisedFoot(up, ox, t)
			footTo(pose, side, mix(rx, to[0], s), mix(ry, to[1], s), -1, Math.max(1 - s, 0.6 * lift[side]))
		} else footTo(pose, side, to[0], to[1], -1, 0.6 * lift[side])
	}
	cupsDown(pose, t, { L: -NEAR_IN * (1 - s), R: 0 }, { L: 36 * high, R: 36 * high })
	return pose
}
