/**
 * The level's backdrop, the "instrument skyline": a sky that warms from a
 * morning cream to a sunset orange as Blip goes along the level, a cymbal
 * for a sun that sinks as it does, and two layers that scroll slower than
 * the level, so they seem far off.
 *
 * - The far layer is a skyline of giant instruments in a hazy lilac: an
 *   organ's pipes, a grand piano with its lid up, the scrolls of a double
 *   bass and a cello, a trumpet's bell and a timpani.
 * - The near layer is rolling hills, the front ones in sage with the five
 *   lines of a stave along them, big notes standing on them like trees, a
 *   treble clef for a landmark and a fence of piano keys.
 *
 * Each layer is painted once, a tile wide, and repeats without a seam.
 * Nothing in it is outlined in ink, and all of it is lighter than the
 * stages, so Blip and what he stands on stand out against it.
 */
import * as art from './art'

type Point = { x: number; y: number }

/** How much of the camera's movement each part follows: 0 stays put, 1 moves with the level. */
const SUN_PARALLAX = 0.03
const FAR_PARALLAX = 0.15
const NEAR_PARALLAX = 0.4

/** How wide each layer's tile is before it repeats. */
const TILE_W = 1280

const SKY_TOP = '#dcdfd8'
const SKY_HORIZON = '#efe7d3'
/** What the sky (and all behind the level) is multiplied by at sunset, top and bottom. */
const SUNSET_TOP = '#e3bccb'
const SUNSET_HORIZON = '#fbc78e'

const FAR = { base: '#d5ccd6', shade: '#cac0cc', detail: '#bdb2c0', light: '#e0d9df' }
const NEAR = {
	back: '#d9d3b4',
	backShade: '#d0caa9',
	backLight: '#e3ddc2',
	front: '#c6cca9',
	frontLight: '#d3d8b8',
	stave: '#b3ba96',
	note: '#a5ad89',
	noteLight: '#b8bf9e',
	key: '#ebe7d5',
	keyBlack: '#8d9478',
}
const SUN = { face: '#f2dc9f', groove: '#e8cf8a', bell: '#f8e8bd', glint: '#fff6dc' }

/** Where the far layer's ground is in its tile, and how tall the tile is. */
const FAR_GROUND = 200
const FAR_H = 240
/** How tall the near layer's tile is: its hills, and ground below them. */
const NEAR_H = 220

/** Linear colour mix of two #rrggbb colours. */
function mix(a: string, b: string, t: number) {
	const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16))
	const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16))
	return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`
}

function canvas(w: number, h: number) {
	const c = document.createElement('canvas')
	c.width = w
	c.height = h
	const g = c.getContext('2d')
	if (!g) throw new Error('no 2d context')
	return { c, g }
}

/**
 * A vertical blend in bands of `band` rows, each band's last row a
 * checkerboard of it and the next, so it steps like pixel art rather than
 * smoothly.
 */
function bands(w: number, h: number, top: string, bottom: string, band: number) {
	const { c, g } = canvas(w, h)
	const count = Math.ceil(h / band)
	for (let i = 0; i < count; i++) {
		g.fillStyle = mix(top, bottom, i / Math.max(1, count - 1))
		g.fillRect(0, i * band, w, band)
		if (i === count - 1) break
		g.fillStyle = mix(top, bottom, (i + 1) / Math.max(1, count - 1))
		const y = i * band + band - 1
		for (let x = i % 2; x < w; x += 2) g.fillRect(x, y, 1, 1)
	}
	return c
}

/** A filled ellipse, whole pixels only, turned by `tilt` radians. */
function blot(g: CanvasRenderingContext2D, cx: number, cy: number, a: number, b: number, tilt: number) {
	const cos = Math.cos(tilt)
	const sin = Math.sin(tilt)
	const reach = Math.ceil(Math.max(a, b))
	for (let y = -reach; y <= reach; y++) {
		for (let x = -reach; x <= reach; x++) {
			const px = x + 0.5
			const py = y + 0.5
			const u = (px * cos + py * sin) / a
			const v = (-px * sin + py * cos) / b
			if (u * u + v * v <= 1) g.fillRect(Math.floor(cx) + x, Math.floor(cy) + y, 1, 1)
		}
	}
}

function poly(g: CanvasRenderingContext2D, colour: string, points: [number, number][]) {
	g.fillStyle = colour
	art.fillPolygon(
		g,
		points.map(([x, y]): Point => ({ x, y })),
	)
}

function rect(g: CanvasRenderingContext2D, colour: string, x: number, y: number, w: number, h: number) {
	g.fillStyle = colour
	g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

function disc(g: CanvasRenderingContext2D, colour: string, cx: number, cy: number, r: number) {
	g.fillStyle = colour
	art.drawDisc(g, cx, cy, r)
}

// --- The sun: a cymbal -----------------------------------------------------

function cymbal() {
	const R = 26
	const size = R * 2 + 2
	const { c, g } = canvas(size, size)
	const m = size / 2
	disc(g, SUN.face, m, m, R)
	// The lathe's grooves, ring on ring out from the bell
	g.fillStyle = SUN.groove
	for (let r = 9; r < R - 1; r += 4) art.drawRing(g, m - 0.5, m - 0.5, r)
	disc(g, SUN.bell, m, m, 7)
	disc(g, SUN.glint, m - 2, m - 2, 2.5)
	// A glint along its upper left edge
	g.fillStyle = SUN.glint
	for (let a = 200; a <= 250; a += 4) {
		const t = (a * Math.PI) / 180
		g.fillRect(Math.round(m + Math.cos(t) * (R - 3)), Math.round(m + Math.sin(t) * (R - 3)), 2, 1)
	}
	return c
}

// --- The far layer: instruments on the skyline --------------------------------

function farLayer() {
	const { c, g } = canvas(TILE_W, FAR_H)
	const G = FAR_GROUND

	organ(g, 70, G)
	piano(g, 360, G)
	bass(g, 700, G, 1)
	bass(g, 770, G, 0.78)
	trumpet(g, 930, G)
	timpani(g, 1160, G)

	// Low rises along the ground, so the instruments stand on land
	for (let x = 0; x < TILE_W; x++) {
		const t = (x / TILE_W) * Math.PI * 2
		const rise = 10 + 5 * Math.sin(t * 3 + 0.6) + 3 * Math.sin(t * 7 + 2.1)
		rect(g, FAR.base, x, G - rise, 1, FAR_H - G + rise)
		if (x % 2 === 0) rect(g, FAR.light, x, G - Math.round(rise), 1, 1)
	}
	return c
}

/** An organ's case with a façade of pipes: tall in the middle and at the towers on each end. */
function organ(g: CanvasRenderingContext2D, left: number, G: number) {
	const PIPES = 15
	const PIPE_W = 10
	const GAP = 2
	const width = PIPES * (PIPE_W + GAP) - GAP
	const caseTop = G - 34
	// The case, with a cornice along its top
	rect(g, FAR.base, left - 6, caseTop, width + 12, G - caseTop)
	rect(g, FAR.light, left - 8, caseTop - 3, width + 16, 3)
	rect(g, FAR.shade, left - 6, caseTop, width + 12, 2)
	for (let i = 0; i < 4; i++) rect(g, FAR.shade, left + 10 + i * ((width - 20) / 3) - 6, caseTop + 9, 12, 16)
	for (let i = 0; i < PIPES; i++) {
		const k = Math.abs(i - (PIPES - 1) / 2) / ((PIPES - 1) / 2)
		// Tall at the middle, dipping, then rising to a tower each end
		const height = 70 + 52 * (1 - k) ** 2 + (k > 0.8 ? 46 : 0)
		const x = left + i * (PIPE_W + GAP)
		const top = caseTop - height
		rect(g, FAR.base, x, top, PIPE_W, height)
		rect(g, FAR.light, x + 1, top + 2, 1, height - 4)
		rect(g, FAR.shade, x + PIPE_W - 2, top + 2, 2, height - 2)
		// A rounded top, and the pipe's mouth
		g.clearRect(x, top, 1, 1)
		g.clearRect(x + PIPE_W - 1, top, 1, 1)
		const mouth = caseTop - 16
		poly(g, FAR.detail, [
			[x + 2, mouth],
			[x + PIPE_W - 2, mouth],
			[x + PIPE_W - 3, mouth - 4],
			[x + 3, mouth - 4],
		])
	}
}

/** A grand piano, side on, its lid propped up. */
function piano(g: CanvasRenderingContext2D, left: number, G: number) {
	const bodyTop = G - 84
	const bodyBottom = G - 56
	const right = left + 230
	// The legs, the pedal lyre and the body, its tail curving round
	for (const lx of [left + 14, right - 40]) {
		rect(g, FAR.shade, lx, bodyBottom, 8, G - bodyBottom)
		rect(g, FAR.base, lx - 2, G - 4, 12, 4)
	}
	rect(g, FAR.shade, left + 44, bodyBottom, 3, G - bodyBottom - 6)
	rect(g, FAR.shade, left + 40, G - 8, 11, 3)
	rect(g, FAR.base, left, bodyTop, right - left - 20, bodyBottom - bodyTop)
	disc(g, FAR.base, right - 34, (bodyTop + bodyBottom) / 2 + 1, (bodyBottom - bodyTop) / 2 + 1)
	poly(g, FAR.base, [
		[right - 40, bodyTop],
		[right - 8, bodyTop + 6],
		[right - 6, bodyBottom],
		[right - 40, bodyBottom],
	])
	rect(g, FAR.light, left, bodyTop, right - left - 30, 2)
	rect(g, FAR.shade, left, bodyBottom - 4, right - left - 24, 4)
	// The keyboard sticking out the front
	rect(g, FAR.base, left - 18, bodyTop + 10, 20, 10)
	rect(g, FAR.light, left - 18, bodyTop + 10, 20, 2)
	// The lid, propped up off the body: a great slope like a mountainside
	poly(g, FAR.shade, [
		[left + 2, bodyTop - 2],
		[right - 10, bodyTop - 2],
		[left + 40, bodyTop - 118],
		[left + 26, bodyTop - 112],
	])
	poly(g, FAR.base, [
		[left + 8, bodyTop - 6],
		[right - 26, bodyTop - 6],
		[left + 42, bodyTop - 110],
		[left + 30, bodyTop - 106],
	])
	// The prop holding it, and its edge catching the light
	art.drawLine(g, left + 120, bodyTop - 2, left + 96, bodyTop - 58, 2)
	g.fillStyle = FAR.light
	art.drawLine(g, left + 40, bodyTop - 118, right - 10, bodyTop - 2, 1)
}

/** The neck and scroll of a double bass (or, smaller, a cello) rising over the land like a spire. */
function bass(g: CanvasRenderingContext2D, x: number, G: number, size: number) {
	const s = (v: number) => Math.round(v * size)
	// Its shoulders, just over the ground
	disc(g, FAR.base, x, G + s(6), s(34))
	disc(g, FAR.base, x, G - s(30), s(22))
	poly(g, FAR.shade, [
		[x - 1, G - s(48)],
		[x + 2, G - s(48)],
		[x + 2, G],
		[x - 1, G],
	])
	// The f-holes
	for (const side of [-1, 1]) {
		rect(g, FAR.detail, x + side * s(11) - 1, G - s(36), 2, s(16))
		rect(g, FAR.detail, x + side * s(11) - 2, G - s(36), 1, 2)
		rect(g, FAR.detail, x + side * s(11) + 1, G - s(22), 1, 2)
	}
	// The neck, its strings, the pegbox and its pegs, and the scroll
	const neckTop = G - s(196)
	rect(g, FAR.base, x - 3, neckTop, 7, G - s(48) - neckTop)
	rect(g, FAR.light, x - 3, neckTop, 1, G - s(48) - neckTop)
	rect(g, FAR.detail, x, neckTop + 22, 1, G - s(48) - neckTop - 22)
	const box = neckTop - 2
	for (let i = 0; i < 3; i++) {
		rect(g, FAR.shade, x - 9, box + 6 + i * 6, 6, 3)
		rect(g, FAR.shade, x + 4, box + 8 + i * 6, 6, 3)
	}
	disc(g, FAR.base, x + 1, box - 2, 7)
	disc(g, FAR.shade, x + 2, box - 3, 4)
	disc(g, FAR.base, x + 3, box - 4, 2)
}

/** A trumpet's bell, mouth up, flaring like a hill, its valves off to one side. */
function trumpet(g: CanvasRenderingContext2D, x: number, G: number) {
	const RIM = 66
	const rim = G - 96
	for (let y = rim; y < G; y++) {
		const d = y - rim
		const half = 6 + (RIM - 6) * Math.exp(-d / 16)
		rect(g, FAR.base, x - half, y, half * 2, 1)
		rect(g, FAR.shade, x + half - Math.max(2, half * 0.25), y, Math.max(2, half * 0.25), 1)
	}
	// Its rim, seen a little from above
	disc(g, FAR.shade, x, rim + 1, 4)
	for (let dx = -RIM; dx <= RIM; dx++) {
		const dy = Math.round(5 * Math.sqrt(1 - (dx / RIM) ** 2))
		rect(g, FAR.detail, x + dx, rim - dy + 1, 1, dy * 2)
	}
	for (let dx = -RIM + 2; dx <= RIM - 2; dx++) {
		const dy = Math.round(5 * Math.sqrt(1 - (dx / RIM) ** 2))
		rect(g, FAR.light, x + dx, rim + dy, 1, 1)
	}
	// The pipe going off along the ground, and the three valves
	const pipeY = G - 22
	rect(g, FAR.base, x, pipeY, 150, 8)
	rect(g, FAR.light, x, pipeY, 150, 1)
	for (let i = 0; i < 3; i++) {
		const vx = x + 70 + i * 16
		rect(g, FAR.base, vx, pipeY - 26, 10, 26)
		rect(g, FAR.light, vx + 1, pipeY - 25, 1, 24)
		rect(g, FAR.shade, vx + 2, pipeY - 34, 6, 8)
		rect(g, FAR.base, vx, pipeY - 38, 10, 4)
	}
}

/** A kettledrum: a bowl on legs with a skin across its top. */
function timpani(g: CanvasRenderingContext2D, x: number, G: number) {
	const R = 40
	const skin = G - 64
	for (const lx of [x - 24, x + 20]) rect(g, FAR.shade, lx, skin + 30, 5, G - skin - 30)
	for (let y = skin; y <= skin + R - 4; y++) {
		const half = Math.sqrt(Math.max(0, R * R - (y - skin) ** 2))
		rect(g, FAR.base, x - half, y, half * 2, 1)
		rect(g, FAR.shade, x + half * 0.55, y, half * 0.45, 1)
	}
	rect(g, FAR.light, x - R - 2, skin - 3, R * 2 + 4, 3)
	rect(g, FAR.detail, x - R - 2, skin, R * 2 + 4, 2)
	// The tuning rods down the bowl
	for (let i = -3; i <= 3; i++) rect(g, FAR.detail, x + i * 11, skin + 2, 1, Math.round(14 - Math.abs(i) * 2))
}

// --- The near layer: hills of sheet music ----------------------------------------

/** How high each hill's crest is across the tile, from its top: it wraps, so the tile repeats. */
function backHill(x: number) {
	const t = (x / TILE_W) * Math.PI * 2
	return 44 + 14 * Math.sin(t * 2 + 0.8) + 9 * Math.sin(t * 5 + 2.2) + 4 * Math.sin(t * 9)
}

function frontHill(x: number) {
	const t = (x / TILE_W) * Math.PI * 2
	return 74 + 16 * Math.sin(t * 3 + 0.2) + 8 * Math.sin(t * 4 + 1.6) + 4 * Math.sin(t * 7 + 0.9)
}

function nearLayer() {
	const { c, g } = canvas(TILE_W, NEAR_H)
	for (let x = 0; x < TILE_W; x++) {
		const b = Math.round(backHill(x))
		rect(g, NEAR.back, x, b, 1, NEAR_H - b)
		rect(g, NEAR.backLight, x, b, 1, 1)
	}
	// Notes standing on the back hills, small with distance
	for (const [x, kind] of [
		[150, 'crotchet'],
		[520, 'quaver'],
		[880, 'crotchet'],
		[1130, 'quaver'],
	] as const)
		note(g, x, backHill(x) + 2, kind, 0.7, NEAR.backShade)

	for (let x = 0; x < TILE_W; x++) {
		const f = Math.round(frontHill(x))
		rect(g, NEAR.front, x, f, 1, NEAR_H - f)
		rect(g, NEAR.frontLight, x, f, 1, 1)
		// The stave's five lines along the hill
		for (let k = 0; k < 5; k++) rect(g, NEAR.stave, x, f + 8 + k * 5, 1, 1)
	}

	// Big notes on the front hills for trees, a clef for a landmark, and a fence of keys
	for (const [x, kind] of [
		[60, 'quaver'],
		[96, 'crotchet'],
		[330, 'crotchet'],
		[430, 'pair'],
		[690, 'crotchet'],
		[960, 'quaver'],
		[1000, 'crotchet'],
		[1210, 'pair'],
	] as const)
		note(g, x, frontHill(x) + 2, kind, 1, NEAR.note)
	clef(g, 600, frontHill(606))
	keys(g, 760, 26)
	return c
}

/** A note standing on its head: a crotchet, a quaver with a flag, or two quavers beamed. */
function note(
	g: CanvasRenderingContext2D,
	x: number,
	ground: number,
	kind: 'crotchet' | 'quaver' | 'pair',
	size: number,
	colour: string,
) {
	const a = 6 * size
	const b = 4.2 * size
	const stem = Math.round(38 * size)
	const head = (hx: number, gy: number) => {
		const cy = gy - b + 1
		g.fillStyle = colour
		blot(g, hx, cy, a, b, -0.4)
		if (size === 1) {
			g.fillStyle = NEAR.noteLight
			g.fillRect(Math.round(hx - 3), Math.round(cy - 2), 2, 1)
		}
		const sx = Math.round(hx + a - 2)
		rect(g, colour, sx, cy - stem, Math.max(1, Math.round(2 * size)), stem)
		return { sx, top: cy - stem }
	}
	if (kind === 'pair') {
		const gap = Math.round(24 * size)
		const right = frontHill(x + gap) + 2
		const one = head(x, ground)
		const two = head(x + gap, right)
		poly(g, colour, [
			[one.sx, one.top],
			[two.sx + 2, two.top],
			[two.sx + 2, two.top + 5],
			[one.sx, one.top + 5],
		])
		return
	}
	const { sx, top } = head(x, ground)
	if (kind === 'quaver') {
		// A flag curling off the top of the stem
		const flag = [
			[0, 0, 3],
			[1, 3, 3],
			[2, 6, 3],
			[4, 9, 2],
			[5, 12, 2],
			[5, 15, 2],
			[4, 18, 1],
		]
		for (const [dx, dy, h] of flag) rect(g, colour, sx + 2 + dx * size, top + dy * size, Math.max(1, 3 * size), h)
	}
}

/** The treble clef, in blocks twice the size of the one on the music bar. */
function clef(g: CanvasRenderingContext2D, x: number, ground: number) {
	const top = Math.round(ground - art.CLEF_SIZE.h * 2 + 10)
	g.fillStyle = NEAR.note
	art.CLEF_MAP.forEach((row, y) => {
		for (let i = 0; i < row.length; i++) if (row[i] === '#') g.fillRect(x + i * 2, top + y * 2, 2, 2)
	})
}

/** A run of piano keys along the hill, like a fence: white keys, and black ones in twos and threes. */
function keys(g: CanvasRenderingContext2D, left: number, count: number) {
	const KEY_W = 7
	const groundAt = (x: number) => Math.round(frontHill(x)) + 2
	for (let i = 0; i < count; i++) {
		const x = left + i * KEY_W
		const ground = groundAt(x + KEY_W / 2)
		rect(g, NEAR.note, x, ground - 19, KEY_W, 19)
		rect(g, NEAR.key, x + 1, ground - 18, KEY_W - 2, 18)
	}
	for (let i = 0; i < count - 1; i++) {
		if (i % 7 === 2 || i % 7 === 6) continue
		const x = left + (i + 1) * KEY_W - 2
		const ground = groundAt(x)
		rect(g, NEAR.keyBlack, x, ground - 19, 4, 11)
	}
}

// --- Putting it together ---------------------------------------------------

export type Backdrop = {
	/**
	 * Paints the backdrop over a `w` by `h` view whose camera is at
	 * `cameraX`, `cameraY`. `lift` is how far the camera is above its lowest,
	 * and `day` how far along the level it is, 0 at the start to 1 at the end.
	 */
	draw: (ctx: CanvasRenderingContext2D, cameraX: number, lift: number, day: number) => void
}

export function backdrop(w: number, h: number): Backdrop {
	const sky = bands(w, h, SKY_TOP, SKY_HORIZON, 12)
	const sunset = bands(w, h, SUNSET_TOP, SUNSET_HORIZON, 12)
	const sun = cymbal()
	const far = farLayer()
	const near = nearLayer()

	/** Draws a tile across the view, repeating, `scroll` pixels along, with its top at `top`. */
	const across = (ctx: CanvasRenderingContext2D, tile: HTMLCanvasElement, scroll: number, top: number, fill: string) => {
		const shift = ((Math.round(scroll) % TILE_W) + TILE_W) % TILE_W
		for (let x = -shift; x < w; x += TILE_W) ctx.drawImage(tile, x, top)
		// Under the tile, the ground it stands on, to the bottom of the view
		if (top + tile.height < h) {
			ctx.fillStyle = fill
			ctx.fillRect(0, top + tile.height, w, h - top - tile.height)
		}
	}

	return {
		draw: (ctx, cameraX, lift, day) => {
			ctx.drawImage(sky, 0, 0)
			// The sun sinks and drifts as the day goes on
			const sunX = Math.round(w * 0.78 - cameraX * SUN_PARALLAX)
			const sunY = Math.round(38 + day * 150 + lift * SUN_PARALLAX)
			ctx.drawImage(sun, sunX - sun.width / 2, sunY - sun.height / 2)
			across(ctx, far, cameraX * FAR_PARALLAX, Math.round(232 - FAR_GROUND + lift * FAR_PARALLAX), FAR.base)
			across(ctx, near, cameraX * NEAR_PARALLAX, Math.round(150 + lift * NEAR_PARALLAX), NEAR.front)
			// The light warms towards sunset, over all of it
			if (day > 0.02) {
				ctx.globalCompositeOperation = 'multiply'
				ctx.globalAlpha = Math.min(1, day)
				ctx.drawImage(sunset, 0, 0)
				ctx.globalAlpha = 1
				ctx.globalCompositeOperation = 'source-over'
			}
		},
	}
}
