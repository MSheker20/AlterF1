#!/usr/bin/env node
// Pull the circuit layout drawings of the pinned F1DB release into the frontend.
//
// F1DB ships one SVG per circuit layout (src/assets/circuits/<variant>/<layout-id>.svg,
// CC BY 4.0, same attribution as the data). The "white" variant is a single <path> on a
// 500x500 canvas, so only its path data is kept: the frontend draws it inline with
// stroke="currentColor" (theme colour, no innerHTML). Output:
// frontend/public/circuits/layouts.json, committed and refreshed by the F1DB update workflow.
//
// Usage: node infra/f1db/sync-circuit-layouts.mjs   (GITHUB_TOKEN is used when set)

import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const envFile = join(repoRoot, 'infra', 'f1db', 'f1db.env')
const outFile = join(repoRoot, 'frontend', 'public', 'circuits', 'layouts.json')
const VARIANT_DIR = 'src/assets/circuits/white/'
const CANVAS = 500
const STROKE_WIDTH = 20

const env = await readFile(envFile, 'utf8')
const version = /^F1DB_VERSION=(v\d{4}\.\d+\.\d+)$/m.exec(env)?.[1]
if (!version) {
  throw new Error(`F1DB_VERSION not found in ${envFile}`)
}

// The token only goes to the GitHub API (rate limit), never to raw.githubusercontent.com.
function headersFor(url) {
  const headers = { 'User-Agent': 'alterf1-sync', Accept: 'application/vnd.github+json' }
  if (process.env.GITHUB_TOKEN && new URL(url).host === 'api.github.com') {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  }
  return headers
}

async function get(url, as) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: headersFor(url) })
    if (res.ok) {
      return as === 'json' ? res.json() : res.text()
    }
    if (attempt >= 3 || res.status === 404) {
      throw new Error(`GET ${url} -> ${res.status}`)
    }
    await new Promise((r) => setTimeout(r, 1000 * attempt))
  }
}

const tree = await get(
  `https://api.github.com/repos/f1db/f1db/git/trees/${version}?recursive=1`,
  'json',
)
if (tree.truncated) {
  throw new Error('F1DB git tree listing was truncated')
}
const files = tree.tree
  .filter((entry) => entry.type === 'blob')
  .map((entry) => entry.path)
  .filter((path) => path.startsWith(VARIANT_DIR) && path.endsWith('.svg'))
  .sort()
if (files.length === 0) {
  throw new Error(`No SVGs under ${VARIANT_DIR} in ${version}`)
}

const LAYOUT_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
// Path data only: commands, numbers, separators. Anything else is rejected.
const PATH_DATA = /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s+-]+$/

function extractPath(id, svg) {
  const size = /<svg\b[^>]*\bwidth="(\d+)"[^>]*\bheight="(\d+)"/.exec(svg)
  if (!size || Number(size[1]) !== CANVAS || Number(size[2]) !== CANVAS) {
    throw new Error(`${id}: expected a ${CANVAS}x${CANVAS} canvas`)
  }
  const paths = [...svg.matchAll(/<path\b[^>]*\bd="([^"]+)"/g)]
  const elements = svg.match(/<[a-zA-Z][\w:-]*/g) ?? []
  if (paths.length !== 1 || elements.length !== 2) {
    throw new Error(`${id}: expected exactly one <path> inside <svg>, found ${elements.join(' ')}`)
  }
  const d = paths[0][1].replace(/\s+/g, ' ').trim()
  if (!PATH_DATA.test(d)) {
    throw new Error(`${id}: unexpected characters in path data`)
  }
  return d
}

// Bounding box of the path from its end and control points (a slight overestimate for curves,
// which is fine for framing). Arcs use their end points only.
function pathBounds(d) {
  const tokens = d.match(/[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? []
  const arity = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 }
  let x = 0, y = 0, startX = 0, startY = 0, i = 0, cmd = null
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  const add = (px, py) => {
    minX = Math.min(minX, px); maxX = Math.max(maxX, px)
    minY = Math.min(minY, py); maxY = Math.max(maxY, py)
  }
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) {
      cmd = tokens[i++]
      if (cmd === 'Z' || cmd === 'z') {
        x = startX; y = startY
        continue
      }
    }
    if (!cmd) throw new Error('path data does not start with a command')
    const upper = cmd.toUpperCase()
    const rel = cmd !== upper
    const n = tokens.slice(i, i + arity[upper]).map(Number)
    if (n.length < arity[upper] || n.some(Number.isNaN)) throw new Error(`bad ${cmd} arguments`)
    i += arity[upper]
    const ox = rel ? x : 0, oy = rel ? y : 0
    if (upper === 'H') { x = n[0] + (rel ? x : 0); add(x, y); continue }
    if (upper === 'V') { y = n[0] + (rel ? y : 0); add(x, y); continue }
    if (upper === 'A') { x = n[5] + ox; y = n[6] + oy; add(x, y); continue }
    for (let k = 0; k < n.length; k += 2) add(n[k] + ox, n[k + 1] + oy)
    x = n[n.length - 2] + ox
    y = n[n.length - 1] + oy
    if (upper === 'M') {
      startX = x; startY = y
      cmd = rel ? 'l' : 'L' // extra pairs after M are line-tos
    }
  }
  return { minX, minY, maxX, maxY }
}

// Drawings that leave the 500x500 canvas (F1DB's ain-diab-1 does) get their own square viewBox.
function viewBoxOverride(d) {
  const b = pathBounds(d)
  const pad = STROKE_WIDTH
  if (b.minX >= -pad && b.minY >= -pad && b.maxX <= CANVAS + pad && b.maxY <= CANVAS + pad) {
    return null
  }
  const size = Math.max(b.maxX - b.minX, b.maxY - b.minY) * 1.1 + 2 * pad
  const cx = (b.minX + b.maxX) / 2
  const cy = (b.minY + b.maxY) / 2
  return [cx - size / 2, cy - size / 2, size, size].map((v) => Math.round(v * 10) / 10).join(' ')
}

const layouts = {}
const viewBoxes = {}
const errors = []
const queue = [...files]
async function worker() {
  for (let path = queue.shift(); path; path = queue.shift()) {
    const id = path.slice(VARIANT_DIR.length, -'.svg'.length)
    try {
      if (!LAYOUT_ID.test(id)) {
        throw new Error(`${id}: unexpected layout id`)
      }
      const svg = await get(`https://raw.githubusercontent.com/f1db/f1db/${version}/${path}`, 'text')
      layouts[id] = extractPath(id, svg)
      const viewBox = viewBoxOverride(layouts[id])
      if (viewBox) {
        viewBoxes[id] = viewBox
      }
    } catch (e) {
      errors.push(e.message)
    }
  }
}
await Promise.all(Array.from({ length: 8 }, worker))

if (errors.length > 0) {
  console.error(errors.sort().join('\n'))
  process.exit(1)
}

const sorted = Object.fromEntries(Object.keys(layouts).sort().map((id) => [id, layouts[id]]))
const json = {
  f1dbVersion: version,
  viewBox: `0 0 ${CANVAS} ${CANVAS}`,
  strokeWidth: STROKE_WIDTH,
  viewBoxes: Object.fromEntries(Object.keys(viewBoxes).sort().map((id) => [id, viewBoxes[id]])),
  layouts: sorted,
}
await mkdir(dirname(outFile), { recursive: true })
await writeFile(outFile, `${JSON.stringify(json, null, 1)}\n`)
console.log(`Wrote ${Object.keys(sorted).length} layouts from F1DB ${version} to ${outFile}`)
