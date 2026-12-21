import { GOLD, INK, PAPER, drawText, textWidth } from './art'
import { wrap } from './dialog'

/**
 * FOREST: a conversation that stops the game: someone's lines in a box along
 * the bottom of the screen, over the music bar, typed out a letter at a time.
 * A key shows the rest of a line at once, or goes on to the next; past the
 * last, it's over. While it's open the game stands still (`game.tsx` holds
 * it, as it does pausing), so it runs on the page's clock, not the game's.
 * A little marker bobs over whoever's speaking, where they are on the screen.
 * If the box would hide any of them (down on the forest floor, the camera as
 * low as it goes), it's along the top instead.
 */

export interface Line {
	/** Who's saying it: under their picture, or on a tab over the box with none. */
	who: string
	text: string
	/** Where they are in the world, for the marker over them. */
	at?: () => { x: number; y: number }
	/** How high over their feet the marker over them goes, if not the usual. */
	over?: number
	/** An idea: a lightbulb lights up over them as they say it. */
	bulb?: boolean
	/** Something to happen as the line starts: a sound, say. */
	onShow?: () => void
	/** How they look just now, facing left, and the part of it to show in their picture, turned to face the words. */
	face?: { image: () => CanvasImageSource; box: { x: number; y: number; w: number; h: number } }
}

/** Letters out each second. */
const LETTERS_PER_S = 45
/** The words' size, and the box's room round them. */
const SIZE = 2
const ROW_H = 7 * SIZE
const PAD = 10
/** How wide its words go before they wrap, and how many rows it has room for. */
const TEXT_W = 500
const ROWS = 3
/** The speaker's picture, in a frame at the box's left: this big inside it, and how many times bigger than they are. */
const FACE = { w: 84, h: 58, zoom: 2 }
/** Their name, on a plate under their picture: how tall. */
const PLATE_H = 11
/** How far over the box's top they can stand out of their picture. */
const STAND_OUT = 80
/** The box: across the screen, its bottom this far up from the screen's. */
const MARGIN = 12
const BOX_H = Math.max(PAD * 2 + ROWS * ROW_H - 2 * SIZE, 7 + FACE.h + 4 + PLATE_H + 5)
/** Behind the speaker's picture: a warm light. */
const FACE_BACK = '#f6dca0'
/** How high over someone's feet their marker goes. */
const OVER_HEAD = 60
/** Along the top instead: its top this far down, for room for them to stand out of their picture. */
const TOP_Y = 30

let open: { lines: Line[]; i: number; from: number; rows: string[]; done?: () => void } | null = null

/** The page's clock, in seconds. */
const now = () => performance.now() / 1000

function show(i: number) {
	if (!open) return
	open.i = i
	open.from = now()
	open.rows = wrap(open.lines[i].text, Math.round(TEXT_W / SIZE)).slice(0, ROWS)
	open.lines[i].onShow?.()
}

/** How many letters of the line are out. */
const shown = () => (open ? Math.floor((now() - open.from) * LETTERS_PER_S) : 0)
const letters = () => (open ? open.rows.join(' ').length : 0)

export const conversation = {
	/** Opens one, from its first line; `done` once it's over. */
	open(lines: Line[], done?: () => void) {
		if (!lines.length) {
			done?.()
			return
		}
		open = { lines, i: 0, from: now(), rows: [], done }
		show(0)
	},
	active: () => open !== null,
	/**
	 * A key: the rest of the line out at once if it's still typing, or on to
	 * the next. Whether that was the end of it.
	 */
	press() {
		if (!open) return true
		if (shown() < letters()) {
			open.from = now() - letters() / LETTERS_PER_S
			return false
		}
		if (open.i + 1 < open.lines.length) {
			show(open.i + 1)
			return false
		}
		const done = open.done
		open = null
		done?.()
		return true
	},
	/** The box, over the bottom (or the top) of a `w` by `h` screen; the view's top left in the world is (vx, vy), for the marker. */
	draw(ctx: CanvasRenderingContext2D, w: number, h: number, vx: number, vy: number) {
		if (!open) return
		const line = open.lines[open.i]
		const t = now()
		// The marker over whoever's speaking: a little gold wedge, bobbing
		if (line.at) {
			const p = line.at()
			const mx = Math.round(p.x - vx)
			const my = Math.round(p.y - vy - (line.over ?? OVER_HEAD) + Math.sin(t * 6) * 2)
			if (mx > 0 && mx < w && my > 0 && my < h) {
				for (let i = 0; i < 6; i++) {
					ctx.fillStyle = INK
					ctx.fillRect(mx - 6 + i, my + i - 1, 13 - 2 * i, 3)
				}
				ctx.fillStyle = GOLD
				for (let i = 0; i < 5; i++) ctx.fillRect(mx - 5 + i, my + i, 11 - 2 * i, 1)
				if (line.bulb) drawBulb(ctx, mx, my - 22, t - open.from)
			}
		}
		const x = MARGIN
		const bw = w - MARGIN * 2
		// Along the bottom, unless any of them would be behind it there
		const low = h - MARGIN - BOX_H
		const y = open.lines.some((l) => l.at && l.at().y - vy > low - 6) ? TOP_Y : low
		// Ink, then paper inside it, corners cut round
		ctx.fillStyle = INK
		ctx.fillRect(x + 2, y, bw - 4, BOX_H)
		ctx.fillRect(x, y + 2, bw, BOX_H - 4)
		ctx.fillRect(x + 1, y + 1, bw - 2, BOX_H - 2)
		ctx.fillStyle = PAPER
		ctx.fillRect(x + 3, y + 2, bw - 6, BOX_H - 4)
		ctx.fillRect(x + 2, y + 3, bw - 4, BOX_H - 6)
		const name = line.who.toUpperCase()
		const plate = (px: number, py: number, pw: number) => {
			ctx.fillStyle = INK
			ctx.fillRect(px - 1, py - 1, pw + 2, PLATE_H + 2)
			ctx.fillStyle = GOLD
			ctx.fillRect(px, py, pw, PLATE_H)
			drawText(ctx, name, Math.round(px + (pw - textWidth(name)) / 2), py + 3, INK, 1, false)
		}
		let tx = x + PAD + 2
		if (line.face) {
			// Their picture, framed, turned to face the words: stood in it, their feet at its
			// bottom, and as much of them as there is up out of its top, over the box
			const fx = x + 7
			const fy = y + 7
			ctx.fillStyle = INK
			ctx.fillRect(fx - 2, fy - 2, FACE.w + 4, FACE.h + 4)
			ctx.fillStyle = FACE_BACK
			ctx.fillRect(fx, fy, FACE.w, FACE.h)
			const b = line.face.box
			const z = FACE.zoom
			ctx.save()
			ctx.beginPath()
			ctx.rect(fx, fy - STAND_OUT, FACE.w, FACE.h + STAND_OUT)
			ctx.clip()
			ctx.translate(fx + FACE.w, fy)
			ctx.scale(-1, 1)
			ctx.imageSmoothingEnabled = false
			ctx.drawImage(line.face.image(), b.x, b.y, b.w, b.h, Math.round((FACE.w - b.w * z) / 2), FACE.h - b.h * z, b.w * z, b.h * z)
			ctx.restore()
			// Their name, on a plate under it
			plate(fx - 2, fy + FACE.h + 4, Math.max(FACE.w + 4, textWidth(name) + 10))
			tx = fx + FACE.w + 12
		} else plate(x + 10, y - 10, textWidth(name) + 10)
		// The words, typed out a letter at a time
		let left = shown()
		open.rows.forEach((row, i) => {
			if (left <= 0) return
			drawText(ctx, row.slice(0, left), tx, y + PAD + i * ROW_H, INK, SIZE, false)
			left -= row.length + 1
		})
		// All out: a wedge in the corner, blinking, for a key to go on
		if (shown() >= letters() && Math.floor(t * 2.5) % 2 === 0) {
			const ax = x + bw - 18
			const ay = y + BOX_H - 14
			ctx.fillStyle = INK
			for (let i = 0; i < 4; i++) ctx.fillRect(ax + i, ay + i, 8 - 2 * i, 1)
		}
	},
}

/** A lightbulb at (x, y), its middle, lighting up over `age` seconds: glass, a glow, rays, its screw base. */
const BULB = ['..####..', '.#gggg#.', '#gggwgg#', '#ggwggg#', '#gggggg#', '.#gggg#.', '..#gg#..', '..####..', '..#ss#..', '..####..']
function drawBulb(ctx: CanvasRenderingContext2D, x: number, y: number, age: number) {
	const lit = Math.min(1, age / 0.25)
	const ox = x - 4
	const oy = y - 5
	if (lit >= 1) {
		// Rays out from it, flickering a little
		ctx.fillStyle = '#ffe9a8'
		const on = Math.floor(age * 8) % 2 === 0
		for (const [dx, dy, w, h] of [
			[-9, -1, 3, 1],
			[14, -1, 3, 1],
			[3, -10, 1, 3],
			[-6, -8, 2, 2],
			[12, -8, 2, 2],
		])
			if (on || dx !== 3) ctx.fillRect(ox + dx, oy + 4 + dy, w, h)
	}
	BULB.forEach((row, j) => {
		for (let i = 0; i < row.length; i++) {
			const c = row[i]
			if (c === '.') continue
			ctx.fillStyle = c === '#' ? INK : c === 's' ? '#9a9aa6' : c === 'w' ? PAPER : lit >= 1 ? '#ffd84a' : '#d8d2c0'
			ctx.fillRect(ox + i, oy + j, 1, 1)
		}
	})
}
