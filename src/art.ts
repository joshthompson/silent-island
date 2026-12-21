// Pixel art made in code, in Blip's style: black outlines, flat colours, one
// art pixel per canvas pixel. The Scene is drawn at 2×, so each art pixel is
// 2×2 on the screen.
import type { Part } from './music/song'

export const INK = '#000000'
export const PAPER = '#ffffff'
export const RED = '#e00909'
export const BACKGROUND = '#e9e1d0'

export const PART_COLOUR: Record<Part, string> = {
	lead: '#2f7bf0',
	strings: '#2fbf62',
	bass: '#a24de8',
	drums: '#f2b632',
}

type Paint = (x: number, y: number, w?: number, h?: number) => void

export interface Painter {
	g: CanvasRenderingContext2D
	/** A colour's rectangle painter. */
	fill: (colour: string) => Paint
	disc: (cx: number, cy: number, r: number, colour: string) => void
	ellipse: (cx: number, cy: number, rx: number, ry: number, colour: string) => void
	map: (x: number, y: number, rows: string[], palette: Record<string, string>) => void
}

function painter(g: CanvasRenderingContext2D): Painter {
	const fill =
		(colour: string): Paint =>
		(x, y, w = 1, h = 1) => {
			g.fillStyle = colour
			g.fillRect(x, y, w, h)
		}
	const ellipse = (cx: number, cy: number, rx: number, ry: number, colour: string) => {
		g.fillStyle = colour
		for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
			for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
				const dx = (x + 0.5 - cx) / rx
				const dy = (y + 0.5 - cy) / ry
				if (dx * dx + dy * dy <= 1) g.fillRect(x, y, 1, 1)
			}
		}
	}
	return {
		g,
		fill,
		ellipse,
		disc: (cx, cy, r, colour) => ellipse(cx, cy, r, r, colour),
		map: (x, y, rows, palette) => {
			rows.forEach((row, j) => {
				for (let i = 0; i < row.length; i++) {
					const colour = palette[row[i]]
					if (colour) fill(colour)(x + i, y + j)
				}
			})
		},
	}
}

/** Paints a sprite into a canvas and gives it back as an image URL. */
export function bake(w: number, h: number, draw: (p: Painter) => void): string {
	const canvas = document.createElement('canvas')
	canvas.width = w
	canvas.height = h
	const g = canvas.getContext('2d')
	if (!g) throw new Error('No 2D canvas')
	draw(painter(g))
	return canvas.toDataURL()
}

// --- Blip ------------------------------------------------------------------
// Half the size of blip.png and simpler: a round body, a stem and flag, two
// eyes and a red cape. Facing left, as blip.png does. The body is baked; the
// legs and cape are drawn each paint so they can move smoothly.

/** The upper body's box: everything above the legs. */
export const BLIP_BODY = { w: 46, h: 46 }
/** The whole Sprite: the body and the legs under it. */
export const BLIP_SIZE = { w: 46, h: 51 }
/** Where the feet touch the ground, in the Sprite's pixels. */
export const BLIP_FEET = { x: 14, y: 51 }
/** Where the legs start: a little inside the body, under it, so they're joined to it. */
export const BLIP_HIPS = { y: 43, left: 8, right: 19 }
/** Where the cape hangs from: its neck at the top of the back, and the corner
 * that lies against the bottom of the back. */
export const BLIP_CAPE = { neck: { x: 27, y: 27 }, corner: { x: 23, y: 44 } }

/** The stem and flag, row by row, traced from blip.png at half size: [from, to] spans. */
const STEM: [number, number][][] = [
	[[21, 21]],
	[[20, 21]],
	[[20, 22]],
	[[20, 23]],
	[[20, 23]],
	[[20, 24]],
	[[20, 25]],
	[[20, 26]],
	[[20, 27]],
	[[20, 28]],
	[[20, 28]],
	[[20, 24], [26, 29]],
	[[20, 24], [27, 30]],
	[[21, 24], [28, 31]],
	[[21, 25], [29, 32]],
	[[21, 25], [31, 33]],
	[[21, 25], [33, 34]],
	[[21, 25], [35, 35]],
	[[21, 25]],
	[[21, 25]],
	[[21, 26]],
	[[21, 26]],
	[[21, 26]],
	[[21, 27]],
	[[21, 27]],
	// Down into the body, so the stem's base meets its curved top
	[[21, 27]],
	[[21, 28]],
	[[21, 28]],
	[[22, 28]],
]
/** The row where the stem meets the body: it bends above this, not below. */
export const BLIP_NECK = 26

function blipBody(p: Painter) {
	const ink = p.fill(INK)
	STEM.forEach((spans, y) => {
		for (const [from, to] of spans) ink(from, y, to - from + 1, 1)
	})
	p.ellipse(15, 34.5, 15.5, 11.5, INK)
}

/** Blip without his eyes: they're drawn over it, so they can blink. */
export const BLIP_FRAME = bake(BLIP_BODY.w, BLIP_BODY.h, blipBody)

/** The rows each blink frame shows of the eyes: open, lidded, half shut. */
const EYE_ROWS: [number, number][] = [
	[0, BLIP_BODY.h],
	[32, 38],
	[34, 36],
]

/**
 * Blip's eyes, the same size as the body so they're drawn the same way:
 * open, lidded, half shut and shut. A big one and a small one, their pupils
 * looking ahead, or across (-1 ahead, 1 back, as he's drawn facing left) and
 * up or down (-2 up to 2 down).
 */
function blipEyesArt(frame: number, lx = 0, ly = 0) {
	return bake(BLIP_BODY.w, BLIP_BODY.h, (p) => {
		if (frame === 3) {
			p.fill(PAPER)(14, 35, 7, 1)
			p.fill(PAPER)(3, 35, 5, 1)
			return
		}
		p.disc(17.5, 34.5, 4.5, PAPER)
		p.fill(INK)(16 + lx, 34 + ly, 2, 2)
		// The small one's pupil goes only a pixel up or down, so it stays inside it
		p.map(3, 32, ['.www.', 'wwwww', 'wwwww', 'wwwww', 'wwwww', '.www.'], { w: PAPER })
		p.fill(INK)(4 + lx, 34 + Math.max(-1, Math.min(1, ly)), 2, 2)
		// The lids: the body shows through above and below
		const [top, bottom] = EYE_ROWS[frame]
		p.g.clearRect(0, 0, BLIP_BODY.w, top)
		p.g.clearRect(0, bottom + 1, BLIP_BODY.w, BLIP_BODY.h)
	})
}
export const BLIP_EYES = [0, 1, 2, 3].map((frame) => blipEyesArt(frame))
/** FOREST: no eyes at all: Blip seen from behind, climbing a ladder. */
export const BLIP_NO_EYES = bake(BLIP_BODY.w, BLIP_BODY.h, () => {})
/** Where his pupils can look: across and up and down. */
const LOOK_X = [-1, 0, 1]
const LOOK_Y = [-2, -1, 0, 1, 2]
/** His open eyes (and lidded, and half shut) looking every way, [frame][across][up or down]. */
export const BLIP_EYES_LOOK = [0, 1, 2].map((frame) => LOOK_X.map((lx) => LOOK_Y.map((ly) => blipEyesArt(frame, lx, ly))))
/** His eyes, for a blink frame, looking this way. */
export function blipEyes(frame: number, lx: number, ly: number) {
	if (frame >= 3 || (lx === 0 && ly === 0)) return BLIP_EYES[frame]
	return BLIP_EYES_LOOK[frame][Math.max(-1, Math.min(1, lx)) + 1][Math.max(-2, Math.min(2, ly)) + 2]
}

// --- Tokens: a gold quaver -------------------------------------------------

export const TOKEN_SIZE = { w: 11, h: 14 }

/** A chubby quaver: a round head with a glint ('w') and a shade ('s'), a gold stem up to a point, a curly gold flag. */
const TOKEN_MAP = [
	'.....#.....',
	'....#o#....',
	'....#oo#...',
	'....#o#o#..',
	'....#o##o#.',
	'....#o#.#o#',
	'....#o#.#o#',
	'....#o#..#.',
	'..###o#....',
	'.#wooo#....',
	'#wwooo#....',
	'#oooos#....',
	'.#osss#....',
	'..####.....',
]
export const GOLD = '#f2b632'
export const GOLD_LIGHT = '#fff3c4'
export const GOLD_DARK = '#c98a1c'

export const TOKEN = bake(TOKEN_SIZE.w, TOKEN_SIZE.h, (p) =>
	p.map(0, 0, TOKEN_MAP, { '#': INK, o: GOLD, w: GOLD_LIGHT, s: GOLD_DARK }),
)
/** The token all white, for the flash as it lands. */
export const TOKEN_FLASH = bake(TOKEN_SIZE.w, TOKEN_SIZE.h, (p) =>
	p.map(0, 0, TOKEN_MAP, { '#': PAPER, o: PAPER, w: PAPER, s: PAPER }),
)

// --- Riffs: a disc in the part's colour, with a mark ------------------------

const MARKS: Record<Part, string[]> = {
	lead: ['..##', '..#.', '..#.', '###.', '##..'],
	strings: ['#.#.#', '#.#.#', '#####', '#.#.#', '#.#.#'],
	bass: ['###..', '...#.', '...#.', '..#..', '##...'],
	drums: ['#...#', '.#.#.', '#####', '#.#.#', '#####'],
}

export const PICKUP_SIZE = 13

export const riffArt = (part: Part) =>
	bake(PICKUP_SIZE, PICKUP_SIZE, (p) => {
		p.disc(6.5, 6.5, 6.5, INK)
		p.disc(6.5, 6.5, 5.5, PART_COLOUR[part])
		const mark = MARKS[part]
		p.map(7 - Math.ceil(mark[0].length / 2), 4, mark, { '#': part === 'drums' ? INK : PAPER })
	})

/** A riff all white, for the flash as it's picked up and lands. */
export const RIFF_FLASH = bake(PICKUP_SIZE, PICKUP_SIZE, (p) => p.disc(6.5, 6.5, 6.5, PAPER))

// --- The music bar's treble clef ----------------------------------------------

/** Its spiral curls round row 15, the G line. */
export const CLEF_SIZE = { w: 12, h: 30 }
export const CLEF_G_ROW = 15
export const CLEF_MAP = [
	'......##....',
	'.....#..#...',
	'.....#..#...',
	'.....#..#...',
	'.....#.##...',
	'.....#.#....',
	'.....###....',
	'.....##.....',
	'....##......',
	'...###......',
	'..##.#......',
	'.##..#......',
	'##...####...',
	'#...##.#.#..',
	'#..#...#..#.',
	'#..#...#..#.',
	'#..#...#..#.',
	'##..#..#.#..',
	'.##....#....',
	'..#####.....',
	'.......#....',
	'.......#....',
	'.......#....',
	'.......#....',
	'..##...#....',
	'.####..#....',
	'.####..#....',
	'..##..#.....',
	'...###......',
	'............',
]
export const CLEF = bake(CLEF_SIZE.w, CLEF_SIZE.h, (p) => p.map(0, 0, CLEF_MAP, { '#': INK }))

// --- The spearfish: a fish with a spear for a nose, on little legs ---------

export const SPEARFISH_SIZE = { w: 24, h: 14 }

export const spearfish = (step: number) =>
	bake(SPEARFISH_SIZE.w, SPEARFISH_SIZE.h, (p) => {
		const ink = p.fill(INK)
		ink(0, 5, 7, 1)
		// Tail
		for (let i = 0; i < 5; i++) ink(18 + i, 5 - i, 1, 2 + i * 2)
		// Red fin
		ink(11, 0, 4, 1)
		p.fill(RED)(12, 1, 3, 1)
		// Body
		p.ellipse(13, 6, 7, 4.5, INK)
		p.ellipse(13, 6, 6, 3.5, '#4f86b6')
		// Eye
		p.fill(PAPER)(8, 4, 2, 2)
		ink(8, 5, 1, 1)
		// Legs
		const a = step === 0 ? 0 : 1
		ink(11 - a, 10, 1, 3)
		ink(15 + a, 10, 1, 3)
		ink(10 - a - 1, 13, 2, 1)
		ink(15 + a - 1, 13, 2, 1)
	})

// --- The flying cup: a mug of coffee on feathered wings, with an evil look --
// Facing left, its handle behind it. Two frames: wings up, wings down.

export const CUP_SIZE = { w: 34, h: 28 }
export const CUP_CHINA = '#f4efe4'
const CUP_SHADE = '#d8d0c0'
export const CUP_COFFEE = '#5b3720'
export const CUP_BAND = '#d8423a'
const CUP_STEAM = '#b9b2a4'

/** A wing, its shoulder at its bottom right: raised, and lowered (shoulder at its top right). */
const CUP_WING_UP = [
	'##.........',
	'#o#........',
	'#oo##......',
	'#oooo##....',
	'.#ooooo###.',
	'.#oooooooo#',
	'..#o#oooo#.',
	'...#.####..',
]
const CUP_WING_DOWN = [
	'...#######.',
	'.##ooooooo#',
	'#oooooooo#.',
	'#oo#ooo##..',
	'.#.#o##....',
	'....#......',
]
/** Its face: brows down to the middle, eyes looking ahead, a crooked grin with a fang. */
const CUP_FACE = [
	'##.....##',
	'.##...##.',
	'.oo#.#oo.',
	'.#o...#o.',
	'.........',
	'.......#.',
	'.######..',
	'..#o#....',
	'...#.....',
]

export const cup = (step: number) =>
	bake(CUP_SIZE.w, CUP_SIZE.h, (p) => {
		const ink = p.fill(INK)
		const g = p.g
		const palette = { '#': INK, o: PAPER }
		const wing = step === 0 ? CUP_WING_UP : CUP_WING_DOWN
		const wingY = step === 0 ? 5 : 14
		// Its far wing, behind it, off its back, mirrored
		p.map(23, wingY - 1, wing.map((row) => [...row].reverse().join('')), palette)
		// Its handle: an inked ring, open in the middle
		p.ellipse(25, 17, 4, 4.5, INK)
		p.ellipse(25, 17, 3, 3.5, CUP_CHINA)
		for (let y = 14; y <= 20; y++) for (let x = 24; x <= 26; x++) if (((x + 0.5 - 25) / 1.6) ** 2 + ((y + 0.5 - 17) / 2.2) ** 2 <= 1) g.clearRect(x, y, 1, 1)
		// The mug: a little narrower at the bottom, shaded down its back, a red band
		const cx = 17
		for (let y = 9; y <= 25; y++) {
			const half = 8 - (y - 9) * 0.1
			const left = Math.round(cx - half)
			const right = Math.round(cx + half)
			ink(left, y, right - left, 1)
			if (y < 25) {
				p.fill(CUP_CHINA)(left + 1, y, right - left - 2, 1)
				p.fill(CUP_SHADE)(right - 4, y, 3, 1)
				if (y === 22 || y === 23) p.fill(CUP_BAND)(left + 1, y, right - left - 2, 1)
			}
		}
		// Its rim, and the coffee in it
		p.ellipse(cx, 9, 8.5, 3, INK)
		p.ellipse(cx, 9, 7.3, 2, CUP_CHINA)
		p.ellipse(cx, 9.4, 6, 1.4, CUP_COFFEE)
		// A wisp of steam off it, wavering
		const sway = step === 0 ? 0 : 1
		p.fill(CUP_STEAM)(15 + sway, 4, 1, 2)
		p.fill(CUP_STEAM)(16 - sway, 2, 1, 2)
		p.fill(CUP_STEAM)(15 + sway, 0, 1, 2)
		p.map(11, 12, CUP_FACE, palette)
		// Its near wing, in front, off its side
		p.map(0, wingY, wing, palette)
	})

// --- The big fish: a fat, angry spearfish, twice the size, on stomping legs

export const BIGFISH_SIZE = { w: 44, h: 24 }
const BIGFISH_BLUE = '#3f6f9a'
const BIGFISH_DARK = '#2c5274'
const BIGFISH_BELLY = '#9cc0dc'

export const bigfish = (step: number, flash = false) =>
	bake(BIGFISH_SIZE.w, BIGFISH_SIZE.h, (p) => {
		const ink = p.fill(INK)
		const blue = flash ? PAPER : BIGFISH_BLUE
		// Its spear: thick, a glint along it
		ink(0, 10, 13, 2)
		p.fill('#c9ccd3')(1, 10, 10, 1)
		ink(0, 9, 2, 4)
		// A spiky red fin along its back
		for (const [x, tall] of [
			[17, 3],
			[20, 5],
			[23, 6],
			[26, 5],
			[29, 4],
		]) {
			ink(x, 4 - tall, 3, tall)
			p.fill(RED)(x + 1, 5 - tall, 1, tall - 1)
		}
		// Its tail, a big fan
		for (let i = 0; i < 7; i++) {
			ink(36 + i, 11 - i, 1, 2 + i * 2)
			if (i > 0 && i < 6) p.fill(blue)(36 + i, 12 - i, 1, i * 2)
		}
		// Its body, fat, a pale belly, dark scales on its back
		p.ellipse(24, 12, 13.5, 8.5, INK)
		p.ellipse(24, 12, 12.5, 7.5, blue)
		if (!flash) {
			p.ellipse(23, 15.5, 9.5, 3.2, BIGFISH_BELLY)
			const dark = p.fill(BIGFISH_DARK)
			for (const [x, y] of [
				[22, 7],
				[26, 6],
				[30, 8],
				[25, 10],
				[29, 11],
				[33, 10],
			])
				dark(x, y, 2, 1)
		}
		// An angry eye, its brow down, and a mouth full of teeth
		p.fill(PAPER)(13, 8, 4, 3)
		ink(13, 9, 2, 2)
		ink(12, 6, 2, 1)
		ink(14, 7, 2, 1)
		ink(16, 8, 2, 1)
		ink(12, 13, 7, 1)
		p.fill(PAPER)(13, 14, 1, 1)
		p.fill(PAPER)(15, 14, 1, 1)
		p.fill(PAPER)(17, 14, 1, 1)
		ink(12, 14, 1, 1)
		// Thick legs, stomping
		const a = step === 0 ? 0 : 1
		ink(19 - a, 19, 2, 4)
		ink(28 + a, 19, 2, 4)
		ink(17 - a, 23, 5, 1)
		ink(27 + a, 23, 5, 1)
	})

// --- Hearts ----------------------------------------------------------------

const HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...']
export const HEART_SIZE = { w: HEART[0].length + 2, h: HEART.length + 2 }

/** A heart, outlined: full, red with a glint, or lost, only its outline. */
export function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, full: boolean) {
	const at = (dx: number, dy: number) => HEART[dy]?.[dx] === 'X'
	ctx.fillStyle = INK
	for (let dy = -1; dy <= HEART.length; dy++) {
		for (let dx = -1; dx <= HEART[0].length; dx++) {
			if (at(dx, dy)) continue
			if (at(dx - 1, dy) || at(dx + 1, dy) || at(dx, dy - 1) || at(dx, dy + 1)) ctx.fillRect(x + 1 + dx, y + 1 + dy, 1, 1)
		}
	}
	for (let dy = 0; dy < HEART.length; dy++) {
		for (let dx = 0; dx < HEART[0].length; dx++) {
			if (!at(dx, dy)) continue
			ctx.fillStyle = full ? (dx === 1 && dy === 1 ? PAPER : RED) : '#cfc5b2'
			ctx.fillRect(x + 1 + dx, y + 1 + dy, 1, 1)
		}
	}
}

// --- Landing dust ----------------------------------------------------------

export const puff = (frame: number) =>
	bake(16, 5, (p) => {
		const spread = 2 + frame * 2
		const colour = frame < 2 ? PAPER : '#c9bfae'
		for (const side of [-1, 1]) {
			p.fill(colour)(8 + side * spread - 1, 3 - Math.min(frame, 2), 2, 2)
		}
	})

// --- A 3×5 pixel font ------------------------------------------------------

const GLYPHS: Record<string, string> = {
	'0': '111101101101111',
	'1': '010110010010111',
	'2': '111001111100111',
	'3': '111001111001111',
	'4': '101101111001001',
	'5': '111100111001111',
	'6': '111100111101111',
	'7': '111001001010010',
	'8': '111101111101111',
	'9': '111101111001111',
	A: '010101111101101',
	B: '110101110101110',
	C: '011100100100011',
	D: '110101101101110',
	E: '111100110100111',
	F: '111100110100100',
	G: '011100101101011',
	H: '101101111101101',
	I: '111010010010111',
	J: '001001001101010',
	K: '101101110101101',
	L: '100100100100111',
	M: '101111111101101',
	N: '110101101101101',
	O: '010101101101010',
	P: '110101110100100',
	Q: '010101101110011',
	R: '110101110101101',
	S: '011100010001110',
	T: '111010010010010',
	U: '101101101101111',
	V: '101101101101010',
	W: '101101111111101',
	X: '101101010101101',
	Y: '101101010010010',
	Z: '111001010100111',
	'+': '000010111010000',
	'-': '000000111000000',
	'/': '001001010100100',
	':': '000010000010000',
	'!': '010010010000010',
	'?': '111001011000010',
	'.': '000000000000010',
	',': '000000000010100',
	"'": '010010000000000',
	'<': '001010111010001',
	'>': '100010111010100',
	'^': '010111101000000',
	'↓': '101111010000000',
	' ': '000000000000000',
}

/** Width of a line of text, in art pixels. */
export const textWidth = (text: string, size = 1) => Math.max(0, text.length * 4 * size - size)

/** Draws text in the pixel font, with an ink outline so it reads over anything (or plain, without). */
export function drawText(
	ctx: CanvasRenderingContext2D,
	text: string,
	x: number,
	y: number,
	colour = PAPER,
	size = 1,
	outline = true,
) {
	const glyphs = text.toUpperCase().split('')
	for (const pass of outline ? [0, 1] : [1]) {
		ctx.fillStyle = pass === 0 ? INK : colour
		glyphs.forEach((ch, i) => {
			const bits = GLYPHS[ch] ?? GLYPHS[' ']
			for (let b = 0; b < 15; b++) {
				if (bits[b] !== '1') continue
				const gx = x + i * 4 * size + (b % 3) * size
				const gy = y + Math.floor(b / 3) * size
				if (pass === 0) ctx.fillRect(gx - 1, gy - 1, size + 2, size + 2)
				else ctx.fillRect(gx, gy, size, size)
			}
		})
	}
}

/** A one-pixel ring, for the beat pulse. */
/** A filled circle, pixel by pixel, in the context's fill colour. */
export function drawDisc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
	for (let y = Math.floor(cy - r); y <= cy + r; y++) {
		const half = Math.sqrt(Math.max(0, r * r - (y + 0.5 - cy) ** 2))
		const from = Math.round(cx - half)
		const to = Math.round(cx + half)
		if (to > from) ctx.fillRect(from, y, to - from, 1)
	}
}

export function drawRing(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
	for (let a = 0; a < 360; a += 6) {
		const t = (a * Math.PI) / 180
		ctx.fillRect(Math.round(cx + Math.cos(t) * r), Math.round(cy + Math.sin(t) * r), 1, 1)
	}
}

type Plot = (x: number, y: number, w: number, h: number) => void

function linePixels(x0: number, y0: number, x1: number, y1: number, thickness: number, plot: Plot) {
	const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)
	for (let i = 0; i <= steps; i++) {
		plot(Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps), thickness, 1)
	}
}

/** A line, for legs. */
export function drawLine(
	ctx: CanvasRenderingContext2D,
	x0: number,
	y0: number,
	x1: number,
	y1: number,
	thickness = 1,
) {
	// Thick across the way it runs: a flat line thickens downwards, a steep
	// one sideways, so a leg is as thick whichever way it points
	const flat = Math.abs(x1 - x0) > Math.abs(y1 - y0)
	linePixels(x0, y0, x1, y1, thickness, (x, y, w, h) => (flat ? ctx.fillRect(x, y, h, w) : ctx.fillRect(x, y, w, h)))
}

/** Fills a polygon with whole pixels, so it stays crisp when scaled. Overlaps fill too. */
export function fillPolygon(ctx: CanvasRenderingContext2D, points: { x: number; y: number }[]) {
	polygonPixels(points, (x, y, w, h) => ctx.fillRect(x, y, w, h))
}

function polygonPixels(points: { x: number; y: number }[], plot: Plot) {
	let top = Infinity
	let bottom = -Infinity
	for (const p of points) {
		top = Math.min(top, p.y)
		bottom = Math.max(bottom, p.y)
	}
	for (let y = Math.floor(top); y <= Math.ceil(bottom); y++) {
		const row = y + 0.5
		// Where each edge crosses this row, and which way it's going
		const crossings: [number, number][] = []
		for (let i = 0; i < points.length; i++) {
			const a = points[i]
			const b = points[(i + 1) % points.length]
			if (a.y <= row !== b.y <= row) {
				crossings.push([a.x + ((row - a.y) / (b.y - a.y)) * (b.x - a.x), a.y < b.y ? 1 : -1])
			}
		}
		crossings.sort((m, n) => m[0] - n[0])
		// Non-zero winding: where the outline crosses itself it stays filled,
		// rather than leaving holes
		let winding = 0
		let from = 0
		for (const [x, dir] of crossings) {
			if (winding === 0) from = x
			winding += dir
			if (winding === 0) {
				const x0 = Math.round(from)
				const x1 = Math.round(x)
				if (x1 > x0) plot(x0, y, x1 - x0, 1)
			}
		}
	}
}

/**
 * Fills an outline, traces its edge too so a thin fold stays joined, and
 * fills any pixel-sized holes left between them. `solid` says where
 * something drawn over it (Blip's body) already covers, so a gap against it
 * counts as a hole too.
 */
export function drawCloth(
	ctx: CanvasRenderingContext2D,
	outline: { x: number; y: number }[],
	edge: { x: number; y: number }[],
	solid: (x: number, y: number) => boolean,
) {
	let l = Infinity
	let t = Infinity
	let r = -Infinity
	let b = -Infinity
	for (const p of outline) {
		l = Math.min(l, Math.floor(p.x))
		t = Math.min(t, Math.floor(p.y))
		r = Math.max(r, Math.ceil(p.x))
		b = Math.max(b, Math.ceil(p.y))
	}
	l -= 2
	t -= 2
	const w = r + 4 - l
	const h = b + 4 - t
	const grid = new Uint8Array(w * h)
	const plot: Plot = (x, y, pw, ph) => {
		for (let j = y; j < y + ph; j++) {
			for (let i = x; i < x + pw; i++) {
				if (i >= l && i < l + w && j >= t && j < t + h) grid[(j - t) * w + (i - l)] = 1
			}
		}
	}
	polygonPixels(outline, plot)
	for (let i = 1; i < edge.length; i++) {
		const a = edge[i - 1]
		const c = edge[i]
		linePixels(Math.round(a.x), Math.round(a.y), Math.round(c.x), Math.round(c.y), 2, plot)
	}
	// Holes: an empty pixel with cloth (or body) on three or four sides
	const covered = (i: number, j: number) =>
		i >= 0 && i < w && j >= 0 && j < h && (grid[j * w + i] === 1 || solid(i + l, j + t))
	// Filling one can close in the next, so it goes round until none are left
	for (let changed = true, pass = 0; changed && pass < 8; pass++) {
		changed = false
		for (let j = 0; j < h; j++) {
			for (let i = 0; i < w; i++) {
				// Under the body too: it's hidden there, and the body may not quite reach
				if (grid[j * w + i]) continue
				const sides = +covered(i - 1, j) + +covered(i + 1, j) + +covered(i, j - 1) + +covered(i, j + 1)
				const touches = grid[j * w + i - 1] || grid[j * w + i + 1] || grid[(j - 1) * w + i] || grid[(j + 1) * w + i]
				if (sides >= 3 && touches) {
					grid[j * w + i] = 1
					changed = true
				}
			}
		}
	}
	for (let j = 0; j < h; j++) {
		let from = -1
		for (let i = 0; i <= w; i++) {
			const on = i < w && grid[j * w + i] === 1
			if (on && from < 0) from = i
			if (!on && from >= 0) {
				ctx.fillRect(from + l, j + t, i - from, 1)
				from = -1
			}
		}
	}
}
