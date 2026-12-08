import { mkdirSync, renameSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { build } from 'vite'

const source = resolve('../../index/static/index/index.html')
const destination = resolve('../../index/templates/index/index.html')

mkdirSync(dirname(destination), { recursive: true })
renameSync(source, destination)
console.log(`Moved built landing page to ${destination}`)
await build({
  configFile: false,
  build: {
    outDir: resolve('../../index/static/index'),
    emptyOutDir: false,
    lib: { entry: resolve('../shared/server-language.ts'), formats: ['es'], fileName: () => 'language.js' },
  },
})
