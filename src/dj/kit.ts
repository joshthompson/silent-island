// What the DJ set's pieces are made with: what of the game they use, and
// little drawing and platform helpers (like the demos' own, kept apart so
// either can go without the other).
import { createController } from 'scoopjs'
import * as art from '../art'
import type { Platform, Rope } from '../game'
import { wy } from '../level'

/** What of Blip the pieces read and push about. */
export interface DjPlayer {
	x: number
	y: number
	vx: number
	vy: number
	platform: Platform | null
	jumps: number
	coyoteUntil: number
	hurt: number
	stomping: boolean
	safe: { x: number; y: number }
}

export type Controller = ReturnType<typeof createController>

/** What of the game the pieces use. */
export interface DjWorld {
	player: DjPlayer
	/** Everything he can land on: a piece's platform's in it while it's solid. */
	platforms: Platform[]
	addController: (...c: Controller[]) => void
	/** A plain stage block, its top left at (x, y). */
	addStage: (x: number, w: number, y: number) => Platform
	/** A wall at x from top to bottom; 'right' stops him moving right into it. */
	addWall: (x: number, top: number, bottom: number, blocks: 'right' | 'left') => void
	/** A rope (here an audio lead) hanging from (x, y), he can catch with his flag and swing on. */
	addRope: (x: number, y: number, length: number, colour?: string, plug?: string) => Rope
	/** What's on screen, in the world. */
	view: () => { x: number; y: number; w: number; h: number }
	dust: (x: number, y: number) => void
	shake: (ticks: number) => void
	tick: () => number
}

/** The ground's top along the set. */
export const GY = wy(300)

/** The club's colours: the gear's black and greys, and its lights. */
export const GEAR = { body: '#26262e', light: '#43434f', dark: '#141419', edge: '#5d5d6b' }
export const STEEL = { base: '#c9cbd2', light: '#eceef2', dark: '#8d9099' }
export const NEON = { pink: '#ff4fa3', cyan: '#3fe0ff', lime: '#a6ff4f', amber: '#ffb43f', purple: '#9b5cff', red: '#ff4848' }
export const NEONS = [NEON.pink, NEON.cyan, NEON.lime, NEON.amber, NEON.purple]

export function fill(ctx: CanvasRenderingContext2D, colour: string, x: number, y: number, w: number, h: number) {
	ctx.fillStyle = colour
	ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

export function disc(ctx: CanvasRenderingContext2D, colour: string, cx: number, cy: number, r: number) {
	ctx.fillStyle = colour
	art.drawDisc(ctx, cx, cy, r)
}

export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
export const near = (world: DjWorld, x: number, reach = 420) => Math.abs(world.player.x - x) < reach
export const smooth = (t: number) => {
	const k = clamp(t, 0, 1)
	return k * k * (3 - 2 * k)
}

export function platform(id: string, x: number, y: number, w: number): Platform {
	return { id: `dj-${id}`, kind: 'demo', x, y, w, hit: 99 }
}

/** A block of gear standing up out of a pit: its top to stand on, its sides walls. */
export function pedestal(world: DjWorld, id: string, x: number, top: number, w: number) {
	const p = platform(id, x, top, w)
	world.platforms.push(p)
	world.addWall(x, top, GY + 400, 'right')
	world.addWall(x + w, top, GY + 400, 'left')
	return p
}

/** In the list of things to land on, or out of it, dropping him if he's on it. */
export function setSolid(world: DjWorld, p: Platform, solid: boolean) {
	const i = world.platforms.indexOf(p)
	if (solid && i < 0) world.platforms.push(p)
	if (!solid && i >= 0) {
		world.platforms.splice(i, 1)
		if (world.player.platform === p) {
			world.player.platform = null
			world.player.coyoteUntil = world.tick() + 6
		}
	}
}

/** Moves a platform, carrying him along with it if he's on it (his height follows it by itself). */
export function moveTo(world: DjWorld, p: Platform, x: number, y: number) {
	if (world.player.platform === p) world.player.x += x - p.x
	p.x = x
	p.y = y
}

/** Throws him up off whatever he's on. */
export function launch(world: DjWorld, vy: number) {
	const pl = world.player
	pl.vy = vy
	pl.platform = null
	pl.jumps = 1
	pl.stomping = false
}

/** A controller drawing in the box given, at its top left. */
export function piece(
	id: string,
	box: { x: number; y: number; w: number; h: number },
	onEnterFrame: () => void,
	draw: (ctx: CanvasRenderingContext2D, ox: number, oy: number) => void,
	type = 'platform',
) {
	return createController({
		init: () => ({
			id: `dj-${id}`,
			type,
			x: () => box.x,
			y: () => box.y,
			width: () => box.w,
			height: () => box.h,
		}),
		onEnterFrame,
		draw: ({ ctx }) => draw(ctx, box.x, box.y),
	})
}

/** A little sign on a post, naming what's next, lit up in a colour. */
export function plaque(id: string, text: string, x: number, colour: string, ground = GY) {
	const w = art.textWidth(text) + 8
	const h = 11
	const post = 16
	return createController({
		init: () => ({
			id: `dj-plaque-${id}`,
			type: 'sign',
			x: () => x - Math.round(w / 2),
			y: () => ground - post - h,
			width: () => w,
			height: () => post + h,
		}),
		draw: ({ ctx }) => {
			fill(ctx, art.INK, w / 2 - 2, h - 1, 4, post + 1)
			fill(ctx, GEAR.light, w / 2 - 1, h, 2, post)
			fill(ctx, art.INK, 0, 0, w, h)
			fill(ctx, colour, 1, 1, w - 2, h - 2)
			fill(ctx, GEAR.dark, 2, 2, w - 4, h - 4)
			art.drawText(ctx, text, 4, 3, colour, 1, false)
		},
	})
}
