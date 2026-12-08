import { execFile } from 'node:child_process'
import { createReadStream } from 'node:fs'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'

const exec = promisify(execFile)
const port = Number(process.env.PORT || 8080)
const root = path.resolve(process.env.DIST || path.join(process.cwd(), 'dist'))
const kadBin = process.env.KAD_BIN || path.join(process.cwd(), 'kad')
const maxBody = 2 * 1024 * 1024

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
}

function sendJson(response, status, body) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
  response.end(JSON.stringify(body))
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    request.on('data', (chunk) => {
      size += chunk.length
      if (size > maxBody) {
        reject(new Error('request is too large'))
        request.destroy()
        return
      }
      chunks.push(chunk)
    })
    request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    request.on('error', reject)
  })
}

async function generate(settings) {
  const dir = mkdtempSync(path.join(tmpdir(), 'kad-'))
  try {
    const settingsPath = path.join(dir, 'layout.json')
    writeFileSync(settingsPath, settings)
    const out = path.join(dir, 'out')
    mkdirSync(out)
    await exec(kadBin, ['-formats', 'svg,dxf,eps', '-out', out, settingsPath], { timeout: 120000 })
    return readdirSync(out).map((name) => {
      const bytes = readFileSync(path.join(out, name))
      const ext = path.extname(name).slice(1)
      return {
        name,
        ext,
        text: ext === 'svg' ? bytes.toString('utf8') : '',
        base64: ext === 'svg' ? '' : bytes.toString('base64'),
      }
    })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function safeFile(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0])
  const relative = path.normalize(decoded).replace(/^[/\\]+/, '')
  if (relative.startsWith('..') || path.isAbsolute(relative)) return null
  const file = path.resolve(root, relative)
  if (file !== root && !file.startsWith(`${root}${path.sep}`)) return null
  return file
}

function serveFile(response, file) {
  const type = types[path.extname(file).toLowerCase()] || 'application/octet-stream'
  response.writeHead(200, { 'content-type': type })
  createReadStream(file).pipe(response)
}

const server = createServer((request, response) => {
  const pathname = new URL(request.url || '/', 'http://localhost').pathname
  if (pathname === '/api/kad') {
    if (request.method !== 'POST') {
      sendJson(response, 405, { error: 'POST only' })
      return
    }
    void readBody(request)
      .then((settings) => generate(settings))
      .then((files) => sendJson(response, 200, { files }))
      .catch((error) => {
        const message = error instanceof Error ? error.message : 'kad failed'
        if (!response.headersSent) sendJson(response, 500, { error: message })
      })
    return
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    sendJson(response, 405, { error: 'method not allowed' })
    return
  }
  const requested = safeFile(pathname === '/' ? '/index.html' : pathname)
  let file = requested
  try {
    if (!file || !statSync(file).isFile()) file = path.join(root, 'index.html')
  } catch {
    file = path.join(root, 'index.html')
  }
  if (request.method === 'HEAD') {
    response.writeHead(200, { 'content-type': types[path.extname(file).toLowerCase()] || 'text/html; charset=utf-8' })
    response.end()
    return
  }
  serveFile(response, file)
})

server.listen(port, '0.0.0.0', () => {
  console.log(`listening on ${port}`)
})
