import { mkdirSync, renameSync } from 'fs'
import { dirname, resolve } from 'path'

const source = resolve('../../index/static/index/index.html')
const destination = resolve('../../index/templates/index/index.html')

mkdirSync(dirname(destination), { recursive: true })
renameSync(source, destination)
