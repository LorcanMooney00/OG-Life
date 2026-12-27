// The wall and the whiteboard in pictures, as the scene draws them: public/board, and the
// light in src/books/board/still-light.css. To be run again whenever the board or the light
// in the room has changed. It needs Chrome and cwebp, and takes about a minute:
//
//   node test/room/still/make.ts
import { execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buffer } from 'node:stream/consumers'
import { createServer } from 'vite'

const chrome =
  process.env.CHROME ??
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const root = join(import.meta.dirname, '../../..')
const rest = mkdtempSync(join(tmpdir(), 'still-'))
/** How well each kind is kept. The rest is small anyway. */
const QUALITY: Record<string, string[]> = {
  light: ['-q', '80', '-alpha_q', '100'],
  plaster: ['-q', '60'],
  bare: ['-q', '80', '-sharp_yuv'],
  panelling: ['-lossless'],
  field: ['-q', '70'],
  mirrored: ['-q', '70', '-alpha_q', '72'],
}
const USUAL = ['-q', '78', '-alpha_q', '90', '-sharp_yuv']

function keep(name: string, body: Buffer) {
  if (name === 'light.css') {
    const file = join(root, 'src/books/board/still-light.css')
    writeFileSync(file, body.toString().trimStart())
    execFileSync('npx', [
      ...['prettier', '--no-semi', '--single-quote', '--write', file],
    ])
    return
  }
  const [picture] = name.split('.')
  const from = join(rest, name)
  const to = join(root, 'public/board', picture + '.webp')
  writeFileSync(from, body)
  const how = QUALITY[picture.split('-')[0]] ?? USUAL
  execFileSync('cwebp', ['-quiet', '-m', '6', ...how, from, '-o', to])
  console.log(picture, statSync(to).size)
}

const done = Promise.withResolvers<void>()
const server = await createServer({
  configFile: false,
  root: import.meta.dirname,
  publicDir: join(root, 'public'),
  cacheDir: join(rest, 'vite'),
  server: {
    host: '127.0.0.1',
    port: Number(process.env.PORT ?? 6112),
    hmr: false,
  },
  plugins: [
    {
      name: 'keep',
      configureServer({ middlewares }) {
        middlewares.use('/keep', async (request, response) => {
          const name = request.url!.slice(1)
          const body = await buffer(request)
          if (name === 'done') done.resolve()
          else if (name === 'failed') done.reject(new Error(body.toString()))
          else keep(name, body)
          response.end()
        })
      },
    },
  ],
})
await server.listen()
const browser = spawn(
  chrome,
  [
    ...['--headless=new', '--no-first-run', '--window-size=1440,900'],
    ...[
      '--user-data-dir=' + join(rest, 'chrome'),
      server.resolvedUrls!.local[0],
    ],
  ],
  { stdio: 'ignore' },
)
const late = setTimeout(
  () => done.reject(new Error('The page has not finished')),
  180000,
)
try {
  await done.promise
} finally {
  clearTimeout(late)
  browser.kill()
  await server.close()
  rmSync(rest, { recursive: true, force: true, maxRetries: 5 })
}
