import { defineConfig } from 'vite'
import solid from 'vite-plugin-solid'

export default defineConfig({
	plugins: [solid()],
	// scoopjs is linked from ../scoopjs: share one copy of Solid with it
	resolve: { dedupe: ['solid-js'] },
})
