import { renameSync } from 'fs'
import { resolve } from 'path'

const source = resolve('../../management/static/management/index.html')
const destination = resolve('../../management/templates/management/index.html')

renameSync(source, destination)