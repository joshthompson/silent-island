/**
 * The mime: the main bad guy. He works in silence, as mimes do.
 *
 * Traced from mime.psd, a part for each of its layers, each hung from the
 * joint it turns about (shoulders, elbows, wrists, hips, knees, ankles, neck,
 * beret), so he can be posed and moved. Four pixels of his left heel were on
 * the right shin's layer; they're back on the left shin. He's drawn as in the
 * PSD, an art pixel to its pixel: twice Blip's height, facing left. His white
 * parts get an ink outline, as everything has here, so they show on the sky.
 */
import { Ragdoll, type Skeleton } from './ragdoll'

/** His parts, bottom layer first, as in mime.psd: '#' ink, 'o' white, each at its top left on the PSD's canvas. */
const PARTS = {
	torso: { x: 15, y: 23, rows: ['.ooooooooooooooo.', 'ooooooooooooooooo', '#################', '#################', 'ooooooooooooooooo', 'ooooooooooooooooo', '#################', '#################', 'ooooooooooooooooo', 'ooooooooooooooooo', '#################', '#################', '.oooooooooooooooo', '.ooooooooooooooo.', '..##############.', '...############..', '....oooooooooo...', '......oooooo.....'] },
	hipL: { x: 15, y: 36, rows: ['.#####.', '#######', '#######', '#######', '#######', '#######', '.#####.'] },
	hipR: { x: 25, y: 36, rows: ['.#####.', '#######', '#######', '#######', '#######', '#######', '.#####.'] },
	thighL: { x: 15, y: 42, rows: ['.###.', '#####', '#####', '#####', '#####', '#####', '#####', '####.', '####.', '####.', '####.', '####.', '####.', '####.', '####.', '####.', '####.', '###..', '###..', '###..', '###..', '###..', '###..', '###..', '###..', '###..', '###..', '###..', '##...', '##...', '##...', '.#...'] },
	upperArmL: { x: 6, y: 23, rows: ['.ooo.', 'ooooo', '#####', '#####', 'ooooo', 'ooooo', '#####', '####.', 'oooo.', 'oooo.', '####.', '####.', 'oooo.', 'oooo.', '####.', '####.', 'oooo.', 'ooo..', '###..', '###..', 'ooo..', 'ooo..', '###..', '###..', 'ooo..', 'ooo..', '###..', '###..', 'oo...', 'oo...', '##...', '.#...'] },
	forearmL: { x: 6, y: 51, rows: ['.ooo.', 'ooooo', '#####', '#####', 'ooooo', 'ooooo', '#####', '####.', 'oooo.', 'oooo.', '####.', '####.', 'oooo.', 'oooo.', '####.', '####.', 'oooo.', 'ooo..', '###..', '###..', 'ooo..', 'ooo..', '###..', '###..', 'ooo..', 'ooo..', '###..', '###..', 'oo...', 'oo...', '##...', '.#...'] },
	upperArmR: { x: 35, y: 23, rows: ['.ooo.', 'ooooo', '#####', '#####', 'ooooo', 'ooooo', '#####', '.####', '.oooo', '.oooo', '.####', '.####', '.oooo', '.oooo', '.####', '.####', '.oooo', '..ooo', '..###', '..###', '..ooo', '..ooo', '..###', '..###', '..ooo', '..ooo', '..###', '..###', '...oo', '...oo', '...##', '...#.'] },
	forearmR: { x: 35, y: 51, rows: ['.ooo.', 'ooooo', '#####', '#####', 'ooooo', 'ooooo', '#####', '.####', '.oooo', '.oooo', '.####', '.####', '.oooo', '.oooo', '.####', '.####', '.oooo', '..ooo', '..###', '..###', '..ooo', '..ooo', '..###', '..###', '..ooo', '..ooo', '..###', '..###', '...oo', '...oo', '...##', '...#.'] },
	thighR: { x: 27, y: 42, rows: ['.###.', '#####', '#####', '#####', '#####', '#####', '#####', '.####', '.####', '.####', '.####', '.####', '.####', '.####', '.####', '.####', '.####', '..###', '..###', '..###', '..###', '..###', '..###', '..###', '..###', '..###', '..###', '..###', '...##', '...##', '...##', '...#.'] },
	shinR: { x: 27, y: 71, rows: ['.###....', '#####...', '#####...', '#####...', '#####...', '#####...', '#####...', '.####...', '.####...', '.####...', '.####...', '.####...', '.####...', '.####...', '.####...', '.####...', '.####...', '..###...', '..###...', '..###...', '..###...', '..###...', '..###...', '..###...', '..###...', '..####..', '..####..', '..####..', '..####..', '..#####.', '..#####.', '..#####.', '.#######'] },
	shoeL: { x: 9, y: 104, rows: ['......###', '.....####', '....#####', '...######', '#####..##'] },
	shoeR: { x: 24, y: 104, rows: ['......###', '.....####', '....#####', '...######', '#####..##'] },
	shinL: { x: 13, y: 72, rows: ['...###.', '..#####', '..#####', '..#####', '..#####', '..#####', '..#####', '..####.', '..####.', '..####.', '..####.', '..####.', '..####.', '..####.', '..####.', '..####.', '..####.', '..###..', '..###..', '..###..', '..###..', '..###..', '..###..', '..###..', '..###..', '..###..', '..###..', '..###..', '..####.', '.#####.', '.#####.', '#######'] },
	face: { x: 9, y: 10, rows: ['oooooooo##oo.....oo##oooooooo', '.oooooooo##oo...oo##oooooooo.', '..oooooooo##oo.oo##oooooooo..', '...oooooooo#ooooo#oooooooo...', '....ooo###oo#ooo#oo###ooo....', '.....ooo###ooooooo###ooo.....', '......ooo##ooooooo##ooo......', '.......ooo#ooooooo#ooo.......', '........ooooooooooooo........', '.........ooo#ooo#ooo.........', '..........ooo#o#ooo..........', '...........ooo#ooo...........', '............ooooo............', '.............ooo.............', '..............o..............'] },
	collar: { x: 16, y: 20, rows: ['.##.........##.', '####.......####', '#####.....#####', '.#####...#####.', '..#####.#####..', '...####.####...', '....##...##....', '....#.....#....'] },
	beret: { x: 12, y: 0, rows: ['..........#......####..', '.........###...#######.', '..#####################', '#######################', '#######################', '#######################', '######################.', '###################....', '.###...................'] },
	gloveR: { x: 28, y: 82, rows: ['.........ooo......', '....ooooooooo.....', '...oooooooooo.....', '..ooooooooooooo...', '.ooooooooooooooo..', 'oooo..ooooooooooo.', 'ooo..ooooooooooooo', 'oo...ooooooo..oooo', '....oooo.ooo..oooo', '....ooo..ooo...ooo', '...oooo..ooo...oo.', '...ooo...ooo......', '....o....ooo......', '..........o.......'] },
	gloveL: { x: 0, y: 81, rows: ['..................', '......ooo.........', '.....ooooooooo....', '.....oooooooooo...', '...ooooooooooooo..', '..ooooooooooooooo.', '.ooooooooooo..oooo', 'ooooooooooooo..ooo', 'oooo..ooooooo...oo', 'oooo..ooo.oooo....', 'ooo...ooo..ooo....', '.oo...ooo..oooo...', '......ooo...ooo...', '......ooo....o....', '.......o..........'] },
}
type PartName = keyof typeof PARTS
const ORDER = Object.keys(PARTS) as PartName[]

/**
 * His front glove closed round something held: its fingers curled in out of
 * sight behind it, the knuckles showing. Their ends come round over its
 * front, drawn over it by drawGrip.
 */
const FIST = {
	x: PARTS.gloveL.x,
	y: PARTS.gloveL.y,
	rows: ['..................', '......ooo.........', '.....ooooooooo....', '.....oooooooooo...', '...ooooooooooooo..', '..ooooooooooooooo.', '.ooooooooooooooooo', '.ooooooooooooooooo', '..ooooooooooooooo.', '...ooooooooooooo..'],
}

/** The PSD's canvas, and where his feet are on it: he stands on its bottom edge. */
export const MIME_SIZE = { w: 46, h: 109 }
export const MIME_FEET = { x: 23, y: 109 }

type BoneName =
	| 'body'
	| 'head'
	| 'beret'
	| 'upperArmL'
	| 'forearmL'
	| 'gloveL'
	| 'upperArmR'
	| 'forearmR'
	| 'gloveR'
	| 'thighL'
	| 'shinL'
	| 'shoeL'
	| 'thighR'
	| 'shinR'
	| 'shoeR'

/**
 * His bones, each after the one it hangs from: the joint it turns about, on
 * the PSD's canvas. The body's is his middle, between his hips. L is his
 * near side as drawn, on the left; R his far side.
 */
const BONES: Record<BoneName, { parent?: BoneName; joint: [number, number] }> = {
	body: { joint: [23.5, 39] },
	head: { parent: 'body', joint: [23.5, 23] },
	beret: { parent: 'head', joint: [23.5, 8] },
	upperArmL: { parent: 'body', joint: [8.5, 25] },
	forearmL: { parent: 'upperArmL', joint: [8, 53] },
	gloveL: { parent: 'forearmL', joint: [7.5, 82] },
	upperArmR: { parent: 'body', joint: [37.5, 25] },
	forearmR: { parent: 'upperArmR', joint: [38, 53] },
	gloveR: { parent: 'forearmR', joint: [38.5, 82] },
	thighL: { parent: 'body', joint: [18, 39] },
	shinL: { parent: 'thighL', joint: [17, 72] },
	shoeL: { parent: 'shinL', joint: [16, 104] },
	thighR: { parent: 'body', joint: [28, 39] },
	shinR: { parent: 'thighR', joint: [29.5, 72] },
	shoeR: { parent: 'shinR', joint: [31, 104] },
}
const BONE_ORDER = Object.keys(BONES) as BoneName[]

/** Which bone each part moves with. */
const PART_BONE: Record<PartName, BoneName> = {
	torso: 'body',
	hipL: 'body',
	hipR: 'body',
	thighL: 'thighL',
	upperArmL: 'upperArmL',
	forearmL: 'forearmL',
	upperArmR: 'upperArmR',
	forearmR: 'forearmR',
	thighR: 'thighR',
	shinR: 'shinR',
	shoeL: 'shoeL',
	shoeR: 'shoeR',
	shinL: 'shinL',
	face: 'head',
	collar: 'body',
	beret: 'beret',
	gloveR: 'gloveR',
	gloveL: 'gloveL',
}

/**
 * A pose: how far each bone's turned from how it hangs in the PSD, in
 * radians, clockwise, from the one it hangs from; and how far his middle's
 * moved. Turning a hanging limb clockwise swings it forward, to his front.
 */
export interface MimePose {
	x?: number
	y?: number
	angles: Partial<Record<BoneName, number>>
	/** How much longer than it is his front forearm's stretched, reaching: drawn as a long striped tube. */
	stretch?: number
}

// --- Drawing him ---------------------------------------------------------------

/** Room round the PSD's canvas for his arms and legs to reach into. */
const PAD = 100
const BUF = { w: MIME_SIZE.w + PAD * 2, h: MIME_SIZE.h + PAD * 2 }
const EMPTY = 0
const INKED = 1
const WHITE = 2

const gridOf = (rows: string[]) => rows.map((row) => [...row].map((c) => (c === '#' ? INKED : c === 'o' ? WHITE : EMPTY)))
const GRIDS = Object.fromEntries(ORDER.map((name) => [name, gridOf(PARTS[name].rows)])) as Record<PartName, number[][]>

/** A part to paint: its pixels, at its top left on the PSD's canvas, moving with a bone. */
interface Layer {
	grid: number[][]
	x: number
	y: number
	bone: BoneName
}
const BODY_LAYERS: Layer[] = ORDER.map((name) => ({ grid: GRIDS[name], x: PARTS[name].x, y: PARTS[name].y, bone: PART_BONE[name] }))
/** Him, his front glove closed. */
const GRIP_LAYERS: Layer[] = BODY_LAYERS.map((l, i) => (ORDER[i] === 'gloveL' ? { ...l, grid: gridOf(FIST.rows) } : l))
/** Him without his front forearm and glove, for when it's stretched out and they're drawn on their own; and those gloves on their own. */
const ARMLESS = (layers: Layer[]) => layers.filter((l) => l.bone !== 'forearmL' && l.bone !== 'gloveL')
const BODY_ARMLESS = ARMLESS(BODY_LAYERS)
const GRIP_ARMLESS = ARMLESS(GRIP_LAYERS)
const GLOVE = BODY_LAYERS.filter((l) => l.bone === 'gloveL')
const FIST_GLOVE = GRIP_LAYERS.filter((l) => l.bone === 'gloveL')

type Buffer = { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D; image: ImageData; cells: Uint8Array }
/** One for him, one for his fingers' ends over what he's holding, one for his front glove out on its own. */
const buffers: Partial<Record<'body' | 'fingers' | 'hand', Buffer>> = {}

/** Where each bone's joint has gone, and how far it's turned in all. */
function place(pose: MimePose) {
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
		let dx = bone.joint[0] - pj[0]
		let dy = bone.joint[1] - pj[1]
		// His front wrist, out at the end of his forearm, however far it's stretched
		if (name === 'gloveL' && pose.stretch) {
			const k = (Math.hypot(dx, dy) + pose.stretch) / Math.hypot(dx, dy)
			dx *= k
			dy *= k
		}
		const c = Math.cos(parent.a)
		const s = Math.sin(parent.a)
		out[name] = { a: parent.a + own, x: parent.x + c * dx - s * dy, y: parent.y + s * dx + c * dy }
	}
	return out
}

/** A buffer painted, and where his feet are in it. */
interface Painted {
	canvas: HTMLCanvasElement
	left: number
	top: number
}

/**
 * Paints parts of him in a pose into a buffer, a pixel at a time, every part
 * turned about its joint; with `centre`, that bone's joint in the middle of
 * it, wherever it's got to (his front glove, out at the end of a long arm).
 */
function render(pose: MimePose, layers: Layer[], into: 'body' | 'fingers' | 'hand' = 'body', centre?: BoneName): Painted {
	let buffer = buffers[into]
	if (!buffer) {
		const canvas = document.createElement('canvas')
		canvas.width = BUF.w
		canvas.height = BUF.h
		const g = canvas.getContext('2d')
		if (!g) throw new Error('No 2D canvas')
		buffer = buffers[into] = { canvas, g, image: g.createImageData(BUF.w, BUF.h), cells: new Uint8Array(BUF.w * BUF.h) }
	}
	const { cells, image, g, canvas } = buffer
	cells.fill(EMPTY)
	const bones = place(pose)
	let shiftX = 0
	let shiftY = 0
	if (centre) {
		shiftX = Math.round(BUF.w / 2 - bones[centre].x)
		shiftY = Math.round(BUF.h / 2 - bones[centre].y)
		for (const b of Object.values(bones)) {
			b.x += shiftX
			b.y += shiftY
		}
	}
	for (const part of layers) {
		const grid = part.grid
		const boneName = part.bone
		const b = bones[boneName]
		const [jx, jy] = BONES[boneName].joint
		const c = Math.cos(b.a)
		const s = Math.sin(b.a)
		// Its box, turned, to look over
		const w = grid[0].length
		const h = grid.length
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
	// Ink round his white, so it shows on a pale sky
	const data = image.data
	for (let i = 0; i < cells.length; i++) {
		let colour = cells[i]
		if (colour === EMPTY) {
			const x = i % BUF.w
			const near =
				(x > 0 && cells[i - 1] === WHITE) ||
				(x < BUF.w - 1 && cells[i + 1] === WHITE) ||
				(i >= BUF.w && cells[i - BUF.w] === WHITE) ||
				(i < cells.length - BUF.w && cells[i + BUF.w] === WHITE)
			if (near) colour = INKED
		}
		const v = colour === WHITE ? 255 : 0
		data[i * 4] = v
		data[i * 4 + 1] = v
		data[i * 4 + 2] = v
		data[i * 4 + 3] = colour === EMPTY ? 0 : 255
	}
	g.putImageData(image, 0, 0)
	return { canvas, left: MIME_FEET.x + PAD + shiftX, top: MIME_FEET.y + PAD + shiftY }
}

/**
 * Draws him in a pose, his feet at (x, y), facing left (as drawn) or right;
 * `gripping`, his front glove closed round something. His front arm
 * stretched out (the pose's `stretch`), it's drawn as a long tube, striped
 * all along as his sleeve is, his glove on the end of it.
 */
export function drawMime(ctx: CanvasRenderingContext2D, x: number, y: number, pose: MimePose, facing: -1 | 1 = -1, gripping = false) {
	if (pose.stretch === undefined) {
		blit(ctx, render(pose, gripping ? GRIP_LAYERS : BODY_LAYERS), x, y, facing)
		return
	}
	blit(ctx, render(pose, gripping ? GRIP_ARMLESS : BODY_ARMLESS), x, y, facing)
	drawSleeve(ctx, x, y, pose, facing)
	blit(ctx, render(pose, gripping ? FIST_GLOVE : GLOVE, 'hand', 'gloveL'), x, y, facing)
}

/** His sleeve's stripes, along it: each band of white or ink this long, white first, from a little above the elbow. */
const BAND = 2
const SLEEVE_FROM = -2

/**
 * His front forearm, stretched: a tube from his elbow to his wrist, ink
 * round it, banded white and ink every BAND along it however long it gets,
 * wide at the elbow and narrowing to the wrist, as his sleeve does.
 */
function drawSleeve(ctx: CanvasRenderingContext2D, x: number, y: number, pose: MimePose, facing: -1 | 1) {
	const bones = place(pose)
	const side = facing === -1 ? 1 : -1
	const at = (b: { x: number; y: number }) => ({ x: x + side * (b.x - PAD - MIME_FEET.x), y: y + b.y - PAD - MIME_FEET.y })
	const e = at(bones.forearmL)
	const w = at(bones.gloveL)
	const long = Math.hypot(w.x - e.x, w.y - e.y)
	if (long < 1) return
	const ux = (w.x - e.x) / long
	const uy = (w.y - e.y) / long
	const width = (t: number) => (t < 7 ? 5 : long - t < 12 ? 3 : 4)
	const paint = (colour: string, grow: number, keep: (t: number) => boolean) => {
		ctx.fillStyle = colour
		for (let t = SLEEVE_FROM; t <= long; t += 0.5) {
			if (!keep(t)) continue
			const half = width(t) / 2 + grow
			for (let s = -half; s <= half; s += 0.5) ctx.fillRect(Math.floor(e.x + ux * t - uy * s), Math.floor(e.y + uy * t + ux * s), 1, 1)
		}
	}
	// Ink all over, a pixel wider, then its white bands
	paint(INK_COLOUR, 1, () => true)
	paint(WHITE_COLOUR, -0.25, (t) => Math.floor((t - SLEEVE_FROM) / BAND) % 2 === 0)
}
const INK_COLOUR = '#000000'
const WHITE_COLOUR = '#ffffff'

/** How long his fingers' ends are, over what he's holding, each across his hand: the middle two longest. */
const FINGERS = [
	{ x: 2, long: 4 },
	{ x: 5, long: 6 },
	{ x: 8, long: 6 },
	{ x: 11, long: 5 },
]
const fingerGrids = new Map<number, Layer>()
/**
 * The ends of his front glove's fingers, curled round over the front of
 * something he's holding, `round` from his palm to its far side: coming
 * from behind its edge back towards his palm, as a hand closed on a ball.
 */
function fingersOver(round: number): Layer {
	let layer = fingerGrids.get(round)
	if (layer) return layer
	const [jx, jy] = BONES.gloveL.joint
	// His palm's middle, a little down his glove from the wrist, as handOf has it; the fingers from past its far side, back
	const edge = Math.round(jy + 6 + round)
	const top = edge - Math.max(...FINGERS.map((f) => f.long))
	const rows = Array.from({ length: edge - top + 1 }, () => Array(14).fill(EMPTY) as number[])
	for (const f of FINGERS) for (let y = edge - f.long; y <= edge; y++) rows[y - top][f.x] = rows[y - top][f.x + 1] = WHITE
	// Across his palm's middle
	layer = { grid: rows, x: Math.round(jx + 0.5) - 7, y: top, bone: 'gloveL' }
	fingerGrids.set(round, layer)
	return layer
}

/**
 * Draws the ends of his front glove's fingers, in a pose, his feet at (x, y),
 * over something he's holding `round` from his palm to its far side; drawn
 * over it, with drawMime's `gripping` under it.
 */
export function drawGrip(ctx: CanvasRenderingContext2D, x: number, y: number, pose: MimePose, facing: -1 | 1 = -1, round = 10) {
	blit(ctx, render(pose, [fingersOver(round)], 'fingers', pose.stretch === undefined ? undefined : 'gloveL'), x, y, facing)
}

/** Puts a buffer of him on the canvas, his feet at (x, y), facing left (as drawn) or right. */
function blit(ctx: CanvasRenderingContext2D, { canvas, left, top }: Painted, x: number, y: number, facing: -1 | 1) {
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

// --- Moving him -------------------------------------------------------------------

// --- His limbs, reaching ----------------------------------------------------------------

/** A limb's three bones: the top one hanging off his body, the one below it, and the hand or foot. */
type Limb = readonly [BoneName, BoneName, BoneName]
const LIMBS = {
	legL: ['thighL', 'shinL', 'shoeL'],
	legR: ['thighR', 'shinR', 'shoeR'],
	armL: ['upperArmL', 'forearmL', 'gloveL'],
	armR: ['upperArmR', 'forearmR', 'gloveR'],
} as const satisfies Record<string, Limb>

const dirOf = (a: [number, number], b: [number, number]) => Math.atan2(b[1] - a[1], b[0] - a[0])
const lengthOf = (a: [number, number], b: [number, number]) => Math.hypot(b[0] - a[0], b[1] - a[1])

/** Where his ankles and wrists are, standing: his feet flat on the ground, his arms hanging. */
export const ANKLES = { L: BONES.shoeL.joint, R: BONES.shoeR.joint }
const WRISTS = { L: BONES.gloveL.joint, R: BONES.gloveR.joint }

/**
 * Bends a limb so its end joint (an ankle or a wrist) is at (x, y) on the
 * PSD's canvas, wherever his body's gone: its middle joint bending out to
 * `out`'s side (-1 left, 1 right), and `up` too (0 just out, 1 as much up
 * as out), and the foot or hand turned to `end` (0 as drawn). Sets the
 * limb's angles in the pose.
 */
function limbTo(pose: MimePose, limb: Limb, x: number, y: number, out: -1 | 1, end = 0, up = 0) {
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

const smooth = (t: number) => {
	const k = Math.max(0, Math.min(1, t))
	return k * k * (3 - 2 * k)
}
const hump = (t: number) => Math.sin(Math.PI * Math.max(0, Math.min(1, t)))
const mix = (a: number, b: number, k: number) => a + (b - a) * k

// --- On uneven ground ------------------------------------------------------------------

/** How high an ankle's lifted off his floor before it takes none of his weight, and goes where it likes. */
const OFF_GROUND = 12

/**
 * A pose on uneven ground, `under(x)` how far the ground is below his floor
 * at x on the PSD's canvas (less than 0, above it): each foot over the
 * ground under it as far as it was over his floor, and tilted with it, the
 * more so the more it's down on it; his body sunk to the lower ground of the
 * feet he's standing on, so neither leg has to stretch; and his legs bent to
 * fit, each knee the way it was.
 */
export function onGround(pose: MimePose, under: (x: number) => number): MimePose {
	const at = place(pose)
	const feet = (['L', 'R'] as const).map((side) => {
		const [thigh, , shoe] = side === 'L' ? LIMBS.legL : LIMBS.legR
		const ankle = at[shoe]
		const x = ankle.x - PAD
		const y = ankle.y - PAD
		const knee = at[side === 'L' ? 'shinL' : 'shinR'].x
		return {
			side,
			x,
			y,
			turn: ankle.a,
			down: 1 - smooth((ANKLES[side][1] - y) / OFF_GROUND),
			dy: under(x),
			slope: (under(x + 4) - under(x - 4)) / 8,
			out: (knee < (at[thigh].x + ankle.x) / 2 ? -1 : 1) as -1 | 1,
		}
	})
	const standing = feet.filter((f) => f.down > 0)
	// Flat under both feet: as it is
	if (feet.every((f) => f.dy === 0 && f.slope === 0)) return pose
	const sink = standing.length ? Math.max(...standing.map((f) => f.dy * f.down)) : 0
	const out: MimePose = { ...pose, y: (pose.y ?? 0) + sink, angles: { ...pose.angles } }
	for (const f of feet) limbTo(out, f.side === 'L' ? LIMBS.legL : LIMBS.legR, f.x, f.y + f.dy, f.out, f.turn + Math.atan(f.slope) * f.down)
	return out
}

// --- Folding up low --------------------------------------------------------------------

/** How far his body sinks, all the way low: his face down by his knees. */
const LOW_DROP = 50
/** How much further out his feet go, low, and where his hands go down on the floor. */
const LOW_SPREAD = 12
const LOW_HANDS = 36
/** How far above the ground his wrists are, his hands flat on the floor. */
const WRIST_UP = 11

/** Where his feet go, for a pose: each foot's ankle and its turn, and which way his knees bend. */
interface Feet {
	L: [number, number, number?]
	R: [number, number, number?]
	/** 1, his knees out to the sides; -1, knocked in, bending the wrong way. */
	knees?: 1 | -1
}

/** Where his hands go down on the floor, low: each wrist, from where it'd be standing. */
interface Hands {
	L: [number, number]
	R: [number, number]
}

/**
 * Puts him on his feet: sinks him `low` (0 standing, 1 his body down near
 * the floor, his knees jutting up and out over it, his feet wider, his hands
 * coming down flat on the floor like another pair of legs), and bends his
 * legs to his feet. `lift`, 0 to 1, takes his front hand back up off the
 * floor, to do something else.
 */
function settle(pose: MimePose, feet: Feet, low = 0, hands?: Hands, lift = 0) {
	const k = smooth(low)
	pose.y = (pose.y ?? 0) + Math.round(LOW_DROP * k)
	const spread = LOW_SPREAD * k
	const knees = feet.knees ?? 1
	limbTo(pose, LIMBS.legL, feet.L[0] - spread, feet.L[1], knees === 1 ? -1 : 1, feet.L[2] ?? 0, 2 * k)
	limbTo(pose, LIMBS.legR, feet.R[0] + spread, feet.R[1], knees === 1 ? 1 : -1, feet.R[2] ?? 0, 2 * k)
	if (k === 0) return pose
	// His hands come down flat on the floor, his elbows sticking up and out; never through it
	const down = smooth((low - 0.3) / 0.55)
	const floor = MIME_FEET.y - WRIST_UP
	const h = hands ?? { L: [WRISTS.L[0], floor], R: [WRISTS.R[0], floor] }
	const bones = place(pose)
	for (const [side, out, spreadTo, turn] of [['L', -1, -LOW_HANDS, 0.9], ['R', 1, LOW_HANDS, -0.9]] as const) {
		const wrist = bones[side === 'L' ? 'gloveL' : 'gloveR']
		const wx = wrist.x - PAD
		const wy = wrist.y - PAD
		const on = side === 'L' ? down * (1 - lift) : down
		const tx = mix(wx, h[side][0] + spreadTo, on)
		const ty = Math.min(floor, mix(wy, h[side][1], on))
		if (on === 0 && wy <= floor) continue
		limbTo(pose, side === 'L' ? LIMBS.armL : LIMBS.armR, tx, ty, out, mix(wrist.a, turn, on), 1)
	}
	return pose
}

const STANDING_FEET: Feet = { L: [ANKLES.L[0], ANKLES.L[1]], R: [ANKLES.R[0], ANKLES.R[1]] }

/**
 * Standing, breathing slowly, swaying a little, his beret nodding; or `low`,
 * crouched down, his knees up round his ears, his hands on the floor,
 * swaying, his head on one side.
 */
export function standing(t: number, low = 0): MimePose {
	const breathe = Math.sin(t * 0.05)
	const k = smooth(low)
	const pose: MimePose = {
		y: Math.round(breathe * 0.6 * (1 + 3 * k)),
		angles: {
			body: Math.sin(t * 0.03) * 0.08 * k,
			head: Math.sin(t * 0.021) * 0.06 + 0.35 * k,
			beret: Math.sin(t * 0.021 + 1) * 0.05 - 0.2 * k,
			upperArmL: 0.03 + breathe * 0.03,
			forearmL: 0.04,
			upperArmR: -0.03 - breathe * 0.03,
			forearmR: -0.02,
		},
	}
	if (k === 0) return pose
	return settle(pose, STANDING_FEET, low)
}

// --- Creeping -------------------------------------------------------------------------

/** How far he gets with each creeping step. */
export const CREEP_STEP = 34

/**
 * How a step goes:
 * - reach: his front foot reaches out, pointed, his front hand clawing ahead.
 * - high: his front knee comes right up and out, like an insect's, his foot
 *   hanging, then down.
 * - knock: his knees knocked in, bending the wrong way, his feet scraping.
 */
export type StepKind = 'reach' | 'high' | 'knock'

/**
 * Creeping, a step at a time, towards his front (to the left, as drawn):
 * his front foot out; he sinks and lunges over onto it, leaning in, his
 * head craning; then drags his back foot in after him, its heel up, his
 * beret catching up. His feet stay put on the ground while they're down.
 * Low, his hands go too, the front one first, the back one last, like a
 * spider's. `step` is how far through the step he is, 0 to 1; by the end
 * he's CREEP_STEP further on, so for the next he's drawn that much further on.
 * Knocked knees only from standing up (`low` 0): his legs straight either end.
 */
export function creeping(step: number, t: number, kind: StepKind = 'reach', low = 0): MimePose {
	const p = Math.max(0, Math.min(1, step))
	const out = smooth(p / 0.4)
	const lunge = smooth((p - 0.35) / 0.4)
	const drag = smooth((p - 0.58) / 0.42)
	const sink = hump((p - 0.1) / 0.85)
	const reach = smooth(p / 0.3) * (1 - smooth((p - 0.78) / 0.22))
	const knock = kind === 'knock'
	const high = kind === 'high'
	const pose: MimePose = {
		x: -CREEP_STEP * (0.2 * out + 0.8 * lunge),
		y: Math.round((knock ? 18 : 13) * sink),
		angles: {
			body: -0.14 * sink + (knock ? Math.sin(p * Math.PI * 4) * 0.06 : 0),
			head: 0.16 * reach + (knock ? -0.3 * sink : 0) + Math.sin(t * 0.11) * 0.02,
			beret: 0.14 * Math.sin(Math.PI * p - 0.7),
			// The front hand reaching out ahead, clawing, held out through the lunge; the back one drawn in behind
			upperArmL: 0.25 + 1.05 * reach,
			forearmL: 0.1 + 0.35 * reach,
			gloveL: 0.4 * reach + Math.sin(t * 0.35) * 0.14 * reach,
			upperArmR: -0.12 - 0.22 * hump(p),
			forearmR: 0.25 * hump(p),
			gloveR: -0.2 * hump(p),
		},
	}
	const lift = hump(p / 0.4)
	const [lx, ly] = ANKLES.L
	const [rx, ry] = ANKLES.R
	const feet: Feet = {
		// Lifted high, his front foot hangs from his knee, toe down
		L: [lx - CREEP_STEP * out - (high ? 8 * lift : 0), ly - (high ? 44 : 12) * lift, (high ? -1.1 : -0.55) * lift],
		R: [rx - CREEP_STEP * drag, ry - (knock ? 1 : 4) * hump((p - 0.58) / 0.42), -0.45 * hump((p - 0.58) / 0.42)],
		knees: knock ? -1 : 1,
	}
	// Low, his hands step too: the front one out first, the back one in last
	const floor = MIME_FEET.y - WRIST_UP
	const front = smooth(p / 0.3)
	const back = smooth((p - 0.72) / 0.28)
	const hands: Hands = {
		L: [WRISTS.L[0] - CREEP_STEP * front, floor - 14 * hump(p / 0.3)],
		R: [WRISTS.R[0] - CREEP_STEP * back, floor - 10 * hump((p - 0.72) / 0.28)],
	}
	return settle(pose, feet, knock ? 0 : low, hands)
}

// --- On his hands ------------------------------------------------------------------------

/**
 * How far he goes: kicking up onto his hands (tipping over to his front, a
 * cartwheel), with each step on them, and coming down off them, his legs
 * over his front.
 */
export const HANDS = { kick: 24, step: 22, down: 34 }

const TAU = Math.PI * 2
const wrap = (a: number) => a - TAU * Math.round(a / TAU)
/** From one angle to another, the short way round. */
const mixAngle = (a: number, b: number, k: number) => a + wrap(b - a) * k

/** His body's height on his hands: his hips up over his shoulders, his arms near straight. */
const HAND_Y = -10
/** His wrists' height on his hands, his palms flat on the floor. */
const HAND_FLOOR = MIME_FEET.y - 14
/** Where his hands go down, upside down, from where he's drawn: out a little from under each shoulder. */
const [BODY_X] = BONES.body.joint
const HAND_AT = { R: BODY_X * 2 - BONES.upperArmR.joint[0] - 4, L: BODY_X * 2 - BONES.upperArmL.joint[0] + 4 }
/** Coming down off his hands: his body's height and how far on, as he goes over, at a quarter turn, and landed, crouched. */
const OVER = { y: 6, x: -13 }
const CROUCH_Y = 14

const LEG_BONES = [...LIMBS.legL, ...LIMBS.legR]
const ARM_BONES = [...LIMBS.armL, ...LIMBS.armR]

/** Takes these bones of a pose some of the way to another's. */
function blendBones(pose: MimePose, to: MimePose, names: readonly BoneName[], k: number) {
	if (k <= 0) return
	for (const name of names) pose.angles[name] = mixAngle(pose.angles[name] ?? 0, to.angles[name] ?? 0, k)
}

const copy = (pose: MimePose): MimePose => ({ ...pose, angles: { ...pose.angles } })

/** His legs in the air, upside down: bent at the knees like a frog's, feeling about, `p` through a step. */
function legsUp(pose: MimePose, p: number, t: number) {
	const w = TAU * p
	pose.angles.thighL = 0.55 + 0.25 * Math.sin(w) + 0.06 * Math.sin(t * 0.07)
	pose.angles.shinL = -1.5 - 0.4 * Math.sin(w + 1)
	pose.angles.shoeL = 0.6 + 0.3 * Math.sin(w + 2)
	pose.angles.thighR = -0.55 + 0.25 * Math.sin(w + Math.PI) - 0.06 * Math.sin(t * 0.07 + 1)
	pose.angles.shinR = 1.5 - 0.4 * Math.sin(w + Math.PI + 1)
	pose.angles.shoeR = -0.6 - 0.3 * Math.sin(w + Math.PI + 2)
	return pose
}

/** His hands flat on the floor, upside down, each at x (from where he's drawn), lifted `lift`. */
function handsDown(pose: MimePose, rx: number, lx: number, liftR = 0, liftL = 0) {
	limbTo(pose, LIMBS.armR, rx, HAND_FLOOR - liftR, -1, 0)
	limbTo(pose, LIMBS.armL, lx, HAND_FLOOR - liftL, 1, 0)
	return pose
}

/**
 * Kicking up onto his hands, towards his front: `k` 0, standing, to 1,
 * upside down on them, HANDS.kick further on. A dip, his hands reaching
 * down; over he goes, his back foot pushing off, his legs kicking up and
 * folding in the air.
 */
export function kickingUp(k: number, t: number): MimePose {
	const over = smooth((k - 0.15) / 0.85)
	const dip = hump(k / 0.35)
	const pose: MimePose = {
		x: -HANDS.kick * over,
		y: Math.round(mix(0, HAND_Y, over) + 10 * dip),
		angles: { body: -Math.PI * over, head: 0.25 * dip - 0.2 * over, beret: -0.25 * over, upperArmL: 0.5 * dip, upperArmR: 0.3 * dip },
	}
	const up = legsUp(copy(pose), 0, t)
	const hands = handsDown(copy(pose), HAND_AT.R - HANDS.kick, HAND_AT.L - HANDS.kick)
	settle(pose, STANDING_FEET)
	blendBones(pose, up, LEG_BONES, smooth((k - 0.25) / 0.4))
	blendBones(pose, hands, ARM_BONES, smooth((k - 0.1) / 0.45))
	return pose
}

/**
 * Walking on his hands, towards his front, a step: his front hand, then his
 * back one, his body swaying over them, his legs feeling about in the air.
 * By the end he's HANDS.step further on.
 */
export function handWalking(step: number, t: number): MimePose {
	const p = Math.max(0, Math.min(1, step))
	const front = smooth(p / 0.45)
	const back = smooth((p - 0.5) / 0.45)
	const pose: MimePose = {
		x: -HANDS.step * smooth(p),
		y: HAND_Y + Math.round(2 * hump(p / 0.5) + 2 * hump((p - 0.5) / 0.5)),
		angles: {
			body: -Math.PI + 0.1 * Math.sin(TAU * p),
			head: -0.2 + 0.25 * Math.sin(TAU * p + 0.5) + Math.sin(t * 0.05) * 0.05,
			beret: -0.25 + 0.1 * Math.sin(TAU * p),
		},
	}
	legsUp(pose, p, t)
	return handsDown(pose, HAND_AT.R - HANDS.step * front, HAND_AT.L - HANDS.step * back, 9 * hump(p / 0.45), 9 * hump((p - 0.5) / 0.45))
}

/**
 * Coming down off his hands, towards his front, the way out of a handstand:
 * his legs drawn up straight together; then slowly over, his front leg
 * reaching down for the floor, his back one following, his hands staying
 * put till he's over them; landing crouched, and standing up. `k` 0 to 1;
 * by the end he's HANDS.down further on.
 */
export function steppingDown(k: number, t: number): MimePose {
	const together = smooth(k / 0.25)
	const over = smooth((k - 0.12) / 0.6)
	const first = smooth(over / 0.5)
	const second = smooth((over - 0.5) / 0.5)
	const rise = smooth((k - 0.82) / 0.18)
	const pose: MimePose = {
		x: Math.round(mix(OVER.x * first, -HANDS.down, second)),
		y: Math.round(mix(mix(mix(HAND_Y, OVER.y, first), CROUCH_Y, second), 0, rise)),
		angles: {
			body: -Math.PI - Math.PI * over,
			head: mix(-0.2, 0.25, over) * (1 - rise),
			beret: mix(-0.25, 0.15, over) * (1 - rise),
		},
	}
	// His legs: from feeling about in the air to straight up, together
	legsUp(pose, 0, t)
	blendBones(pose, { angles: {} }, LEG_BONES, together)
	// Then down for the floor where he'll land, the front one first, and planted there
	const feet = copy(pose)
	limbTo(feet, LIMBS.legL, ANKLES.L[0] - HANDS.down, ANKLES.L[1], -1)
	limbTo(feet, LIMBS.legR, ANKLES.R[0] - HANDS.down, ANKLES.R[1], 1)
	blendBones(pose, feet, LIMBS.legL, smooth((over - 0.25) / 0.6))
	blendBones(pose, feet, LIMBS.legR, smooth((over - 0.45) / 0.55))
	// His hands down till he's come over them, then off the floor, and hanging
	const hands = handsDown(copy(pose), HAND_AT.R, HAND_AT.L)
	const stood = standing(t)
	Object.assign(pose.angles, Object.fromEntries(ARM_BONES.map((name) => [name, hands.angles[name] ?? 0])))
	blendBones(pose, stood, ARM_BONES, smooth((over - 0.55) / 0.45))
	return pose
}

// --- Grabbing ---------------------------------------------------------------------------

/**
 * Lunging to grab, towards his front: `k` from 0, standing, to 1, all the
 * way down and out, his front foot out, his front hand low and open. `cock`,
 * 0 to 1, is how far he's wound up for it first: sunk, leaning back, his
 * front hand drawn up by his shoulder, fingers spread. From `low`, he
 * springs up out of his crouch as he goes.
 */
export function lunging(k: number, t: number, cock = 0, low = 0): MimePose {
	const e = smooth(k)
	const c = smooth(cock) * (1 - e)
	const pose: MimePose = {
		x: -22 * e + 3 * c,
		y: Math.round(17 * e + 7 * c),
		angles: {
			body: -0.22 * e + 0.12 * c,
			head: 0.2 * e - 0.18 * c + Math.sin(t * 0.7) * 0.03 * c,
			beret: -0.2 * e + 0.15 * c + Math.sin(t * 0.4) * 0.03,
			upperArmL: 1.05 * e + 0.5 * c,
			forearmL: 0.05 * e + 1.7 * c,
			gloveL: 0.45 * e + 0.6 * c + Math.sin(t * 0.9) * 0.15 * c,
			upperArmR: -0.6 * e - 0.25 * c,
			forearmR: -0.4 * e - 0.3 * c,
			gloveR: -0.3 * e,
		},
	}
	return settle(pose, { L: [ANKLES.L[0] - 34 * e, ANKLES.L[1]], R: [ANKLES.R[0], ANKLES.R[1], -0.3 * e] }, low * (1 - e), undefined, Math.min(1, smooth(cock) + e))
}

/**
 * Holding Blip up beside his face, a hand out to his front, shaking him;
 * `k` from 0, just caught, down low, to 1, held up high.
 */
export function holding(k: number, t: number): MimePose {
	const e = smooth(k)
	const shake = Math.sin(t * 0.9) * 0.06 * e
	const pose: MimePose = {
		x: -22 + 12 * e,
		y: Math.round(17 - 13 * e),
		angles: {
			body: -0.22 + 0.16 * e,
			head: 0.2 + 0.15 * e + Math.sin(t * 0.05) * 0.05,
			beret: -0.2 + 0.25 * e,
			upperArmL: 1.05 + 1.15 * e + shake,
			forearmL: 0.05 - 0.55 * e,
			gloveL: 0.45 + 0.4 * e,
			upperArmR: -0.6 + 0.4 * e,
			forearmR: -0.4 + 0.2 * e,
			gloveR: -0.3,
		},
	}
	return settle(pose, { L: [ANKLES.L[0] - 34 + 18 * e, ANKLES.L[1]], R: [ANKLES.R[0], ANKLES.R[1]] })
}

/** Where his front shoulder is, from his feet, in a pose, facing left (as drawn) or right. */
export function shoulderOf(pose: MimePose, facing: -1 | 1 = -1) {
	const s = place(pose).upperArmL
	const x = s.x - (MIME_FEET.x + PAD)
	return { x: facing === -1 ? x : -x, y: s.y - (MIME_FEET.y + PAD) }
}

/** Where his hands are, across, from his feet, in a pose, facing left (as drawn) or right: halfway between his wrists, and how far apart they are. */
export function handsAt(pose: MimePose, facing: -1 | 1 = -1) {
	const bones = place(pose)
	const x = (bones.gloveL.x + bones.gloveR.x) / 2 - (MIME_FEET.x + PAD)
	return { x: facing === -1 ? x : -x, apart: Math.abs(bones.gloveL.x - bones.gloveR.x) }
}

/** Where the palm of his front hand is, from his feet, in a pose, facing left (as drawn) or right. */
export function handOf(pose: MimePose, facing: -1 | 1 = -1) {
	const bones = place(pose)
	const g = bones.gloveL
	// The palm's middle, a little down from the wrist
	const ox = 0.5
	const oy = 6
	const x = g.x + Math.cos(g.a) * ox - Math.sin(g.a) * oy - (MIME_FEET.x + PAD)
	const y = g.y + Math.sin(g.a) * ox + Math.cos(g.a) * oy - (MIME_FEET.y + PAD)
	return { x: facing === -1 ? x : -x, y }
}

/**
 * Trapped in a glass box: elbows out, forearms up, palms flat on the glass
 * either side of his face, patting about on it, one hand then the other.
 */
export function walled(t: number): MimePose {
	const a = Math.sin(t * 0.06)
	const b = Math.sin(t * 0.06 + 2.2)
	const upperL = 0.62 + a * 0.12
	const upperR = -0.62 + b * 0.12
	return {
		y: Math.round(Math.sin(t * 0.03) * 0.6),
		angles: {
			head: Math.sin(t * 0.025) * 0.1,
			beret: -Math.sin(t * 0.025) * 0.06,
			upperArmL: upperL,
			forearmL: Math.PI - upperL - a * 0.15,
			gloveL: a * 0.15,
			upperArmR: upperR,
			forearmR: -Math.PI - upperR - b * 0.15,
			gloveR: b * 0.15,
			thighL: 0.06,
			shoeL: -0.06,
			thighR: -0.06,
			shoeR: 0.06,
		},
	}
}

/** A pose some of the way, `k`, from one to another: every bone, and where his middle is. */
export function blendPose(a: MimePose, b: MimePose, k: number): MimePose {
	const e = Math.max(0, Math.min(1, k))
	const pose: MimePose = { x: mix(a.x ?? 0, b.x ?? 0, e), y: Math.round(mix(a.y ?? 0, b.y ?? 0, e)), angles: { ...a.angles } }
	blendBones(pose, b, BONE_ORDER, e)
	return pose
}

// --- Getting back up ----------------------------------------------------------------------

/** Sat on the floor: how far his body's down; how far out in front his feet go; his hands back behind him, and further, lying; and how far back he leans, sat, and lying flat. */
const SAT = { down: 64, feet: 56, hands: 30, reach: 40, lean: 0.22, flat: 1.45 }

/**
 * Sat up on the floor, knocked down, getting his breath back: his legs out
 * along the floor that way, `side` (-1 left, as drawn, or 1), leaning back
 * on his hands behind him, shaking his head; `lean` 1, still lying flat on
 * his back, his legs out the same, 0 sat right up.
 */
export function sittingUp(t: number, lean = 0, side: -1 | 1 = -1): MimePose {
	const shake = Math.sin(t * 0.22) * 0.18 * (1 - lean)
	const back = mix(SAT.lean, SAT.flat, lean)
	const pose: MimePose = { y: SAT.down, angles: { body: -side * back, head: side * 0.1 + shake, beret: -shake * 0.6 } }
	limbTo(pose, LIMBS.legL, ANKLES.L[0] + side * SAT.feet, ANKLES.L[1], side, side * 0.6, 1)
	limbTo(pose, LIMBS.legR, ANKLES.R[0] + side * (SAT.feet + 6), ANKLES.R[1], side, side * 0.6, 1)
	const floor = MIME_FEET.y - WRIST_UP
	const behind = SAT.hands + SAT.reach * lean
	limbTo(pose, LIMBS.armL, WRISTS.L[0] - side * behind, floor, -side as -1 | 1, side * 0.6)
	limbTo(pose, LIMBS.armR, WRISTS.R[0] - side * behind, floor, -side as -1 | 1, side * 0.6)
	return pose
}

/** How far down the lowest of a pose goes, as it stands, its joints and the ends of its last bones, and how thick it is there. */
function lowest(pose: MimePose) {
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
function blendOnFloor(a: MimePose, b: MimePose, k: number): MimePose {
	const pose = blendPose(a, b, k)
	const sink = mix(lowest(a), lowest(b), k) - lowest(pose)
	return { ...pose, y: Math.round((pose.y ?? 0) + sink) }
}

/** Getting up: how far through (0 to 1) he's flat on his back; sat up; sat a moment; up on his feet in a crouch, his hands on the floor; crouched a moment; and then the rest of the way up. */
const GET_UP = { roll: 0.12, sit: 0.26, sat: 0.42, crouch: 0.64, crouched: 0.74 }

/**
 * Getting back up, deliberately, from lying however he fell, `k` 0 to 1:
 * flat on his back, and sitting up, a moment to come round; getting his feet under him, down in
 * a crouch, his hands on the floor; a moment; and pushing himself up into
 * `end`.
 */
export function gettingUp(lying: MimePose, k: number, t: number, end: MimePose): MimePose {
	const { roll, sit, sat, crouch, crouched } = GET_UP
	const low = standing(t, 1)
	// Flat on his back first, his legs out whichever way they lie, his head the other
	const side = wrap(lying.angles.body ?? 0) > 0 ? -1 : 1
	if (k < roll) return blendOnFloor(lying, sittingUp(t, 1, side), smooth(k / roll))
	if (k < sit) return sittingUp(t, 1 - smooth((k - roll) / (sit - roll)), side)
	if (k < sat) return sittingUp(t, 0, side)
	if (k < crouch) return blendOnFloor(sittingUp(t, 0, side), low, smooth((k - sat) / (crouch - sat)))
	if (k < crouched) return low
	return blendPose(low, end, smooth((k - crouched) / (1 - crouched)))
}

// --- Leaping ----------------------------------------------------------------------------

/**
 * Leaping, towards his front, `k` 0 just off the ground to 1 coming down:
 * pushing off, his legs trailing; then folded up in the air like a frog's,
 * his knees out wide, leaning in, both hands out ahead clawing; then his
 * legs reaching down for the ground. His feet are where he's drawn only
 * at either end.
 */
export function leaping(k: number, t: number): MimePose {
	const p = Math.max(0, Math.min(1, k))
	const tuck = hump(p)
	const land = smooth((p - 0.7) / 0.3)
	const claw = Math.sin(t * 0.6) * 0.15
	const pose: MimePose = {
		x: 0,
		y: Math.round(-8 * tuck),
		angles: {
			body: -0.35 * (1 - land) - 0.1,
			head: 0.3 * tuck + 0.1,
			beret: -0.35 * tuck,
			upperArmL: mix(1.2, 2.3, tuck) - 0.9 * land,
			forearmL: 0.35 + 0.2 * tuck,
			gloveL: 0.3 + claw,
			upperArmR: mix(0.6, 1.8, tuck) - 0.7 * land,
			forearmR: 0.5,
			gloveR: 0.2 - claw,
		},
	}
	// Pushing off, his feet trail behind; folded, they're drawn up under him; landing, down below
	const [lx, ly] = ANKLES.L
	const [rx, ry] = ANKLES.R
	const back = (1 - smooth(p / 0.3)) * 14
	const up = 34 * tuck * (1 - land)
	limbTo(pose, LIMBS.legL, lx + back + 4 * tuck, ly - up - 4 * tuck, -1, -0.6 * tuck, 1)
	limbTo(pose, LIMBS.legR, rx + back + 2 * tuck, ly + (ry - ly) - up, 1, 0.6 * tuck, 1)
	return pose
}

// --- Reaching out ------------------------------------------------------------------------

/** How far down his glove from the wrist his palm's middle is, as handOf has it. */
const PALM = 6

/**
 * His front arm, aimed straight out at (x, y), from his feet, facing left
 * (as drawn), and stretched `reach` of the way there (0 as long as it is, 1
 * his palm right on it), however far: the sleeve growing, his glove on the
 * end. Sets the arm's angles and the pose's stretch.
 */
export function aimArm(pose: MimePose, x: number, y: number, reach = 1) {
	const a = BONES.upperArmL.joint
	const b = BONES.forearmL.joint
	const c = BONES.gloveL.joint
	const body = pose.angles.body ?? 0
	const [bx, by] = BONES.body.joint
	const cos = Math.cos(body)
	const sin = Math.sin(body)
	// His shoulder, wherever his body's gone
	const sx = bx + (pose.x ?? 0) + cos * (a[0] - bx) - sin * (a[1] - by)
	const sy = by + (pose.y ?? 0) + sin * (a[0] - bx) + cos * (a[1] - by)
	const tx = MIME_FEET.x + x
	const ty = MIME_FEET.y + y
	const toward = Math.atan2(ty - sy, tx - sx)
	pose.angles.upperArmL = toward - dirOf(a, b) - body
	pose.angles.forearmL = dirOf(a, b) - dirOf(b, c)
	pose.angles.gloveL = 0
	pose.stretch = Math.max(0, Math.hypot(tx - sx, ty - sy) - lengthOf(a, b) - lengthOf(b, c) - PALM) * Math.max(0, Math.min(1, reach))
	return pose
}

// --- Tripped, stunned, stepping over ---------------------------------------------------

/** The top of his beret, from his feet, in a pose, facing left (as drawn) or right. */
export function headTopOf(pose: MimePose, facing: -1 | 1 = -1) {
	const b = place(pose).beret
	const x = b.x + Math.sin(b.a) * 8 - (MIME_FEET.x + PAD)
	return { x: facing === -1 ? x : -x, y: b.y - Math.cos(b.a) * 8 - (MIME_FEET.y + PAD) }
}

/** His bones for a rag doll: where his beret, hands and feet end; how thick he is; and how far his neck, knees and elbows fold. */
const SKELETON: Skeleton<BoneName> = {
	bones: BONES,
	tips: { beret: [23.5, 1], gloveL: [7.5, 92], gloveR: [38.5, 92], shoeL: [9, 108], shoeR: [24, 108] },
	ends: { body: 'head' },
	thick: { body: 7, head: 6, beret: 9, 'beret*': 4, upperArmL: 5, upperArmR: 5, thighL: 6, thighR: 6, 'gloveL*': 4, 'gloveR*': 4 },
	keep: [
		['body', 'beret', 0.85],
		['thighL', 'shoeL', 0.45],
		['thighR', 'shoeR', 0.45],
		['upperArmL', 'gloveL', 0.3],
		['upperArmR', 'gloveR', 0.3],
	],
	// His neck a little either way, his elbows bending forward, his knees back
	limits: {
		head: [-0.5, 0.5],
		beret: [-0.3, 0.3],
		forearmL: [-0.1, 2.5],
		forearmR: [-0.1, 2.5],
		gloveL: [-0.9, 0.9],
		gloveR: [-0.9, 0.9],
		thighL: [-0.6, 2.2],
		thighR: [-0.6, 2.2],
		shinL: [-2.5, 0.1],
		shinR: [-2.5, 0.1],
		shoeL: [-0.5, 0.7],
		shoeR: [-0.5, 0.7],
	},
	floor: MIME_FEET.y,
}
/** A rag doll of him, let go from a pose: tripped, or knocked silly; on flat ground, or ground as high as `floorAt` says, as he stands. */
export const ragdollOf = (pose: MimePose, floorAt?: (x: number) => number) => new Ragdoll(SKELETON, place(pose), PAD, floorAt)

/**
 * Stunned: knock-kneed, swaying round and round on the spot, his head
 * lolling, his arms hanging loose and swinging.
 */
export function dazed(t: number): MimePose {
	const w = Math.sin(t * 0.08)
	const v = Math.cos(t * 0.08)
	const pose: MimePose = {
		x: Math.round(w * 3),
		y: 8,
		angles: {
			body: w * 0.12,
			head: 0.25 + v * 0.3,
			beret: -0.2 - v * 0.25,
			upperArmL: 0.2 - w * 0.35,
			forearmL: 0.25 + v * 0.1,
			gloveL: 0.3,
			upperArmR: -0.2 - w * 0.35,
			forearmR: -0.25 + v * 0.1,
			gloveR: -0.3,
		},
	}
	return settle(pose, { L: [ANKLES.L[0] - 5, ANKLES.L[1]], R: [ANKLES.R[0] + 5, ANKLES.R[1]], knees: -1 })
}

/** Getting over something low going under him: how far out each foot goes, wide; how far he sinks between them; how high a foot comes up; how far he leans over the foot that's down. */
const STEP_OVER = { out: 34, sink: 18, foot: 40, lean: 8 }

/** Where his feet are, standing wide `spread` of the way, 0 to 1, across the PSD's canvas: each well out from under him. */
export const steppingWide = (spread: number) => ({ L: ANKLES.L[0] - STEP_OVER.out * smooth(spread), R: ANKLES.R[0] + STEP_OVER.out * smooth(spread) })

/**
 * Getting over something low going under him, a foot at a time: his feet
 * planted wide, `spread` of the way, 0 to 1, and sunk between them; then
 * each foot up off the floor `liftL` and `liftR` of the way, its knee up in
 * front, while it's going under that one, him leaning over the other; his
 * arms out to balance, the higher he's up.
 */
export function steppingOver(liftL: number, liftR: number, t: number, spread = 1): MimePose {
	const l = smooth(liftL)
	const r = smooth(liftR)
	const up = Math.max(l, r)
	const feet = steppingWide(spread)
	const pose: MimePose = {
		x: Math.round((l - r) * STEP_OVER.lean),
		y: Math.round(STEP_OVER.sink * smooth(spread)),
		angles: {
			body: 0.08 * (r - l),
			head: -0.2 * up + Math.sin(t * 0.021) * 0.06,
			beret: 0.25 * up,
			upperArmL: 0.03 + 0.4 * smooth(spread) + 0.9 * up,
			forearmL: 0.04 - 0.5 * up,
			upperArmR: -0.03 - 0.4 * smooth(spread) - 0.9 * up,
			forearmR: -0.02 + 0.5 * up,
		},
	}
	return settle(pose, {
		L: [feet.L - 6 * l, ANKLES.L[1] - STEP_OVER.foot * l, 0.4 * l],
		R: [feet.R - 6 * r, ANKLES.R[1] - STEP_OVER.foot * r, 0.4 * r],
	})
}
