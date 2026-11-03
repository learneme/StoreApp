import { renameSync } from 'fs'
import { resolve } from 'path'

const source = resolve('../../courses/static/courses/index.html')
const destination = resolve('../../courses/templates/courses/index.html')

renameSync(source, destination)