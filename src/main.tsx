import { render } from 'solid-js/web'
import { loadSounds } from './audio'
import { Game } from './game'

// Arrow keys and space play the game, not scroll the page
const GAME_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '])
window.addEventListener('keydown', (event) => {
	if (GAME_KEYS.has(event.key)) event.preventDefault()
})

void loadSounds()

const root = document.getElementById('app')
if (root) render(() => <Game />, root)
