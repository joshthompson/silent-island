/**
 * A rag doll of a pixel rig: its joints, and the ends of its last bones,
 * let go as points, falling under gravity, flopping about, held the length
 * of its bones apart, and stopped by the floor, sliding along it a little;
 * and turned back into a pose of the rig, each tick, to draw.
 *
 * A bone with more than one joint on it (a body, its head and shoulders and
 * hips) is held rigid between all of them. Each joint turns only so far, as
 * a body's do: knees one way, elbows the other, a neck a little.
 */

type Point = { x: number; y: number; px: number; py: number; r: number }
type Stick = { a: Point; b: Point; len: number; least?: boolean }

/** A rig's bones as it stands, for its rag doll. Points are its bones' names (their joints), and `name*` (the ends of its last bones). */
export interface Skeleton<B extends string> {
	/** Each bone, after the one it hangs from, and the joint it turns about, standing. */
	bones: Record<B, { parent?: B; joint: [number, number] }>
	/** The far end of each bone nothing hangs from, standing. */
	tips: Partial<Record<B, [number, number]>>
	/** Which bone's joint a bone's turn is measured to, where more than one hang from it. */
	ends: Partial<Record<B, B>>
	/** How far a point's kept off the floor: how thick the rig is round it. Unlisted, 2. */
	thick: Partial<Record<string, number>>
	/** Points that never come nearer each other than this much of how far apart they stand: so a knee or an elbow never folds right up. */
	keep: [string, string, number][]
	/** How far each bone can turn from the one it hangs from, as it stands, either way: [least, most], in radians, clockwise forward. Unlisted, as far as it likes. */
	limits: Partial<Record<B, [number, number]>>
	/** The floor, as the rig stands: where its feet are. */
	floor: number
}

/** A pose of the rig: where its middle's moved, and each bone's turn from the one it hangs from. */
export interface RagPose<B extends string> {
	x: number
	y: number
	angles: Partial<Record<B, number>>
}

/** How much speed a point keeps each tick; along the floor, touching it. */
const DAMP = 0.985
const SLIP = 0.55
/** Gravity, a tick. */
const G = 0.42
/** Passes at holding the sticks, a tick. */
const PASSES = 8
/** How much of the way back inside its limits a joint's turned each pass. */
const STIFF = 0.35
/** And never more than this much at once. */
const TURN_MOST = 0.15
/** As fast as a point goes, a tick. */
const FASTEST = 14
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
const TAU = Math.PI * 2
const wrap = (a: number) => a - TAU * Math.round(a / TAU)

export class Ragdoll<B extends string> {
	private readonly points = new Map<string, Point>()
	private readonly sticks: Stick[] = []
	private readonly order: B[]
	private readonly rest = new Map<string, [number, number]>()
	/** Each bone: the point its turn's measured to, which way that is standing, and every point it carries. */
	private readonly reach = new Map<B, { end: string; was: number; carries: Point[] }>()
	/** The ground's height at x, as the rig stands, if it isn't flat. */
	private readonly floorAt: (x: number) => number

	/**
	 * Let go from where the rig is: each bone placed, its joint at (x, y) and
	 * turned `a` in all, `pad` in from the rig's own top left.
	 */
	constructor(
		private readonly skeleton: Skeleton<B>,
		placed: Record<B, { a: number; x: number; y: number }>,
		pad: number,
		floorAt?: (x: number) => number,
	) {
		this.floorAt = floorAt ?? (() => skeleton.floor)
		const { bones, tips, thick } = skeleton
		this.order = Object.keys(bones) as B[]
		const add = (key: string, at: [number, number], x: number, y: number) => {
			this.rest.set(key, at)
			this.points.set(key, { x, y, px: x, py: y, r: thick[key] ?? 2 })
		}
		for (const name of this.order) {
			const b = placed[name]
			add(name, bones[name].joint, b.x - pad, b.y - pad)
			const tip = tips[name]
			if (tip) {
				const dx = tip[0] - bones[name].joint[0]
				const dy = tip[1] - bones[name].joint[1]
				const c = Math.cos(b.a)
				const s = Math.sin(b.a)
				add(`${name}*`, tip, b.x - pad + c * dx - s * dy, b.y - pad + s * dx + c * dy)
			}
		}
		// Each bone rigid between every joint on it
		for (const name of this.order) {
			const on = [name as string, ...this.order.filter((c) => bones[c].parent === name), ...(tips[name] ? [`${name}*`] : [])]
			for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) this.stick(on[i], on[j])
		}
		for (const [a, b, k] of skeleton.keep) this.stick(a, b, k)
		// What turns with each bone: its far end, and all that hangs from it
		const under = (name: B): string[] => [...(tips[name] ? [`${name}*`] : []), ...this.order.filter((c) => bones[c].parent === name).flatMap((c) => [c as string, ...under(c)])]
		for (const name of this.order) {
			const end = this.endOf(name)
			if (!end) continue
			const ra = bones[name].joint
			const rb = this.rest.get(end) as [number, number]
			this.reach.set(name, { end, was: Math.atan2(rb[1] - ra[1], rb[0] - ra[0]), carries: under(name).map((k) => this.points.get(k) as Point) })
		}
	}

	/** The point a bone's turn is measured to: the joint it ends at, or its far end. */
	private endOf(name: B) {
		const { bones, tips, ends } = this.skeleton
		return ends[name] ?? this.order.find((c) => bones[c].parent === name) ?? (tips[name] ? `${name}*` : undefined)
	}

	/** How far a bone's turned in all, from how it stands. */
	private turn(name: B) {
		const r = this.reach.get(name)
		if (!r) return 0
		const a = this.points.get(name) as Point
		const b = this.points.get(r.end) as Point
		return Math.atan2(b.y - a.y, b.x - a.x) - r.was
	}

	/** Each joint turned back inside its limits, some of the way, and all that hangs from it with it. */
	private limit() {
		for (const name of this.order) {
			const range = this.skeleton.limits[name]
			const parent = this.skeleton.bones[name].parent
			if (!range || !parent) continue
			const rel = wrap(this.turn(name) - this.turn(parent))
			const over = rel < range[0] ? rel - range[0] : rel > range[1] ? rel - range[1] : 0
			if (!over) continue
			const by = clamp(-over * STIFF, -TURN_MOST, TURN_MOST)
			const c = Math.cos(by)
			const s = Math.sin(by)
			const o = this.points.get(name) as Point
			// Moved, and where it was moved with it: turned back, without being flung
			for (const p of (this.reach.get(name) as { carries: Point[] }).carries) {
				const dx = p.x - o.x
				const dy = p.y - o.y
				const nx = o.x + c * dx - s * dy
				const ny = o.y + s * dx + c * dy
				p.px += nx - p.x
				p.py += ny - p.y
				p.x = nx
				p.y = ny
			}
		}
	}

	private stick(a: string, b: string, least?: number) {
		const ra = this.rest.get(a) as [number, number]
		const rb = this.rest.get(b) as [number, number]
		const len = Math.hypot(rb[0] - ra[0], rb[1] - ra[1])
		this.sticks.push({ a: this.points.get(a) as Point, b: this.points.get(b) as Point, len: least ? len * least : len, least: least !== undefined })
	}

	/** Pushes points (all of them, with none named) on: (vx, vy) more a tick. */
	push(vx: number, vy: number, keys?: string[]) {
		for (const [key, p] of this.points) {
			if (keys && !keys.includes(key)) continue
			p.px -= vx
			p.py -= vy
		}
	}

	/** On a tick: falling, flopping, held together, and on the floor. */
	step() {
		for (const p of this.points.values()) {
			const vx = clamp((p.x - p.px) * DAMP, -FASTEST, FASTEST)
			const vy = clamp((p.y - p.py) * DAMP, -FASTEST, FASTEST)
			p.px = p.x
			p.py = p.y
			p.x += vx
			p.y += vy + G
		}
		for (let n = 0; n < PASSES; n++) {
			for (const s of this.sticks) {
				const dx = s.b.x - s.a.x
				const dy = s.b.y - s.a.y
				const d = Math.hypot(dx, dy) || 0.001
				if (s.least && d >= s.len) continue
				const k = (d - s.len) / d / 2
				s.a.x += dx * k
				s.a.y += dy * k
				s.b.x -= dx * k
				s.b.y -= dy * k
			}
			this.limit()
			for (const p of this.points.values()) {
				const floor = this.floorAt(p.x)
				if (p.y <= floor - p.r) continue
				p.y = floor - p.r
				// Stopped by it, not bounced off it; dragging along it
				p.py = p.y
				p.px = p.x - (p.x - p.px) * SLIP
			}
		}
	}

	/** The rig's pose, as the rag doll lies. */
	pose(): RagPose<B> {
		const { bones } = this.skeleton
		const abs = {} as Record<B, number>
		const angles: Partial<Record<B, number>> = {}
		let root: B | undefined
		for (const name of this.order) {
			if (!this.reach.has(name)) continue
			abs[name] = this.turn(name)
			const parent = bones[name].parent
			angles[name] = parent ? abs[name] - abs[parent] : abs[name]
			if (!parent) root = name
		}
		const r = this.points.get(root as B) as Point
		const [rx, ry] = bones[root as B].joint
		return { x: r.x - rx, y: Math.round(r.y - ry), angles }
	}
}
