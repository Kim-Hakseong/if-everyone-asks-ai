// Node loader for the delivered files
import fs from 'node:fs'; import { assemble } from '../src/decode.js'
const B = new URL('../../web/public/d/', import.meta.url).pathname, J = p => JSON.parse(fs.readFileSync(B + p)), A = p => { const b = fs.readFileSync(B + p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }
const S = new URL('../../server-data/', import.meta.url).pathname, SJ = p => JSON.parse(fs.readFileSync(S + p)) // full answers: local only, never public
let meta; export const getMeta = () => meta ||= { trades: J('trade.json'), ...J('districts.json') }
export const has = id => [S + `named/${id}.json`, B + `points/${id}.bin`, B + `demand/${id}.bin`, B + `demand/${id}.json`].every(p => fs.existsSync(p)) && Date.now() - fs.statSync(B + `demand/${id}.json`).mtimeMs > 5000 // written in this order; leave a file alone while it is being written
export const rawNamed = id => SJ(`named/${id}.json`)
export const real = (id, named) => assemble({ points: A(`points/${id}.bin`), demand: A(`demand/${id}.bin`), demandInfo: J(`demand/${id}.json`), named: named || (fs.existsSync(S + `named/${id}.json`)) ? named || SJ(`named/${id}.json`) : null, trades: getMeta().trades })
