import { mkdirSync, renameSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const source = resolve('../../store/static/store/index.html')
const destination = resolve('../../store/templates/store/index.html')

mkdirSync(dirname(destination), { recursive: true })
renameSync(source, destination)
console.log(`Moved built store page to ${destination}`)
