import { renameSync } from 'fs'
import { resolve } from 'path'

const source = resolve('../../articles/static/articles/index.html')
const destination = resolve('../../articles/templates/articles/index.html')

renameSync(source, destination)