import { renameSync } from 'fs'
import { resolve } from 'path'

const source = resolve('../../store/static/store/index.html')
const destination = resolve('../../store/templates/store/index.html')

renameSync(source, destination)