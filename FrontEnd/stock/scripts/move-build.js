import { renameSync } from 'fs'
import { resolve } from 'path'

const source = resolve('../../stock/static/stock/index.html')
const destination = resolve('../../stock/templates/stock/index.html')

renameSync(source, destination)