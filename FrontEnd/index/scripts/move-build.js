import { mkdirSync, renameSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const source = resolve('../../index/static/index/index.html')
const destination = resolve('../../index/templates/index/index.html')

mkdirSync(dirname(destination), { recursive: true })
renameSync(source, destination)
console.log(`Moved built landing page to ${destination}`)
