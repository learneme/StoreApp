import { renameSync } from 'fs'
import { resolve } from 'path'

const source = resolve('../../formations/static/formations/index.html')
const destination = resolve('../../formations/templates/formations/index.html')

renameSync(source, destination)