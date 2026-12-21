/**
 * DJ: a DJ set to play in, its own level for now, off past the end of the
 * demos: with `?dj` in the URL, Blip starts there, and can't get back.
 *
 * To take it out: delete this folder, and the lines marked `// DJ` in
 * game.tsx (the ropes there are the game's own: audio leads are ropes).
 *
 * Under the club's lights, left to right:
 * 1. Turntables: two decks in a pit, their records carrying him round: one
 *    turning steady, one being scratched back and forth. Run on one to
 *    scratch it.
 * 2. Audio leads: hanging off a lighting truss over a wide pit. Catch one
 *    with your flag, push to swing, jump to the next.
 * 3. Travelling leads: on trolleys running back and forth along a truss.
 * 4. Faders: a mixer's faders going up and down in a wave, sinking under him.
 * 5. Crossfader: its cap sliding over a pit from A to B and back.
 * 6. Subwoofers: every other beat they thump and throw him up off them.
 * 7. Step sequencer: land on its pads to light them and make a tune; the
 *    playhead plays them, and pops him up. Stomp to clear them.
 * 8. Record crate: records flung over a pit in an arc; ride one.
 * 9. Strobe floor: panels that only show when the strobe flashes.
 * 10. Disco ball: swinging on a long lead over a pit; ride it on its top.
 */
import { CROSSFADER_W, crossfader, faders, FADERS_W, recordCrate, sequencer, SEQUENCER_W, SUBWOOFERS_W, subwoofers, turntables, TURNTABLES_W } from './gear'
import { GY, NEON, plaque, type Controller, type DjPlayer, type DjWorld } from './kit'
import { audioLeads, clubLights, DISCO_LEDGE, DISCO_W, discoBall, neonSign, STROBE_W, strobeFloor, travellingLeads } from './rig'

export type { DjWorld } from './kit'

/** With `?dj` in the URL: the DJ set's built, and he starts there. */
export const ON = typeof location !== 'undefined' && new URLSearchParams(location.search).has('dj')

/** Where the set starts: well past the end of everything else. */
export const START = 30000

interface Stage {
	x: number
	w: number
	y: number
}
const stages: Stage[] = []
const signs: { id: string; text: string; x: number; colour: string }[] = []
const pieces: ((world: DjWorld) => Controller | Controller[])[] = []
let at = START

/** Ground, or a ledge, from here on; where it starts. */
function ground(w: number, y = GY) {
	stages.push({ x: at, w, y })
	at += w
	return at - w
}

/** A pit, and what's in it or over it, its sign on the ground just before it. */
function pit(w: number, id: string, text: string, colour: string, make: (world: DjWorld, x: number) => Controller | Controller[], signAt = -55) {
	const x = at
	signs.push({ id, text, x: x + signAt, colour })
	pieces.push((world) => make(world, x))
	at += w
	return x
}

// In: the sign over the way in
ground(360)
const SIGN_X = START + 210
export const START_AT = { x: START + 70, y: GY }

// 1. Turntables
pit(TURNTABLES_W, 'turntables', 'TURNTABLES', NEON.amber, turntables)
ground(160)

// 2. Audio leads, hanging off a truss
pit(620, 'leads', 'AUDIO LEADS', NEON.red, (world, x) => audioLeads(world, x, 620))
ground(170)

// 3. Leads on trolleys, going back and forth
pit(560, 'trolleys', 'TRAVELLING LEADS', NEON.amber, (world, x) => travellingLeads(world, x, 560), -70)
ground(170)

// 4. The mixer's faders
pit(FADERS_W, 'faders', 'FADERS', NEON.lime, faders)
ground(150)

// 5. The crossfader
pit(CROSSFADER_W, 'crossfader', 'CROSSFADER', NEON.cyan, crossfader)
ground(170)

// 6. Subwoofers, up to a high ledge, and down again
pit(SUBWOOFERS_W, 'subs', 'SUBWOOFERS', NEON.purple, subwoofers)
ground(170, GY - 200)
ground(170)

// 7. A step sequencer, on the floor
{
	const x = ground(SEQUENCER_W + 120)
	signs.push({ id: 'sequencer', text: 'STEP SEQUENCER', x: x + 30, colour: NEON.pink })
	pieces.push((world) => sequencer(world, x + 80))
}
ground(60)

// 8. A crate flinging records over a pit
pit(420, 'records', 'RECORD CRATE', NEON.amber, (world, x) => recordCrate(world, x, 420), -100)
ground(180)

// 9. The strobe floor
pit(STROBE_W, 'strobe', 'STROBE', NEON.cyan, strobeFloor, -80)
ground(170)

// 10. The disco ball, ledge to ledge: a step up to each
ground(60, GY - 50)
ground(80, GY - DISCO_LEDGE)
pit(DISCO_W, 'disco', 'DISCO BALL', NEON.pink, discoBall, -150)
ground(80, GY - DISCO_LEDGE)
ground(60, GY - 50)

// Out: the end of the set
ground(420)
const END_SIGN_X = at - 240

/** How far the world goes, with the set. */
export const END = at

export function startAt(player: DjPlayer) {
	player.x = START_AT.x
	player.y = START_AT.y - 40
	player.safe = { x: START_AT.x, y: START_AT.y }
}

export function build(world: DjWorld) {
	// Their sides, where they show, are walls, added with every other stage's
	for (const s of stages) world.addStage(s.x, s.w, s.y)
	// The ends: nothing past them
	world.addWall(START, GY - 1000, GY + 400, 'left')
	world.addWall(END, GY - 1000, GY + 400, 'right')
	world.addController(
		clubLights(world),
		neonSign('in', 'DJ SET', SIGN_X),
		neonSign('out', 'END OF SET!', END_SIGN_X),
		...pieces.flatMap((make) => make(world)),
		...signs.map((s) => plaque(s.id, s.text, s.x, s.colour)),
	)
}
