import { execFile } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import type { Connect, Plugin } from 'vite'

const exec = promisify(execFile)

function kadBinary() {
  return path.resolve(process.cwd(), '.tools/kad')
}

async function readBody(request: IncomingMessage) {
  const chunks: Buffer[] = []
  for await (const chunk of request) chunks.push(Buffer.from(chunk))
  return Buffer.concat(chunks).toString('utf8')
}

function send(response: ServerResponse, status: number, body: unknown) {
  response.statusCode = status
  response.setHeader('content-type', 'application/json')
  response.end(JSON.stringify(body))
}

/** Generate plate files with the local kad binary. */
export function kadApi(): Plugin {
  const handle: Connect.NextHandleFunction = (request, response, next) => {
    if (request.url?.split('?')[0] !== '/api/kad') {
      next()
      return
    }
    if (request.method !== 'POST') {
      send(response, 405, { error: 'POST only' })
      return
    }
    void (async () => {
      const dir = mkdtempSync(path.join(tmpdir(), 'kad-'))
      try {
        const binary = kadBinary()
        const settings = await readBody(request)
        const settingsPath = path.join(dir, 'layout.json')
        writeFileSync(settingsPath, settings)
        mkdirSync(path.join(dir, 'out'))
        await exec(binary, ['-formats', 'svg,dxf,eps', '-out', path.join(dir, 'out'), settingsPath], { timeout: 120000 })
        const files = readdirSync(path.join(dir, 'out')).map((name) => {
          const file = path.join(dir, 'out', name)
          const ext = path.extname(name).slice(1)
          const bytes = readFileSync(file)
          return {
            name,
            ext,
            text: ext === 'svg' ? bytes.toString('utf8') : '',
            base64: ext === 'svg' ? '' : bytes.toString('base64'),
          }
        })
        send(response, 200, { files })
      } catch (error) {
        const message = error instanceof Error ? error.message : 'kad failed'
        send(response, 500, { error: message })
      } finally {
        rmSync(dir, { recursive: true, force: true })
      }
    })()
  }
  return {
    name: 'kad-api',
    configureServer(server) {
      server.middlewares.use(handle)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handle)
    },
  }
}
