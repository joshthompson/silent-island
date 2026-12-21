import { defineConfig } from 'vite'
import solid from 'vite-plugin-solid'

export default defineConfig({
	plugins: [solid()],
	// GitHub Pages serves the game from joshthompson.github.io/silent-island/
	base: '/silent-island/',
	// One Solid for the game and ScoopJS. A linked ScoopJS would otherwise bring its own, and signals would
	// silently stop updating
	resolve: { dedupe: ['solid-js'] },
})
