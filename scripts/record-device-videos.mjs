import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { chromium } from 'playwright-core'

const URL_BASE = process.env.PREVIEW_URL || 'http://localhost:4186'
const OUT_DIR = path.resolve('public/media')
const TMP_DIR = path.join(os.tmpdir(), 'spaceloom-device-rec')
const FPS = 30
const FFMPEG = fs.existsSync('C:/Users/mohda/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.0.1-full_build/bin/ffmpeg.exe')
  ? 'C:/Users/mohda/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.0.1-full_build/bin/ffmpeg.exe'
  : 'ffmpeg'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const smoothstep = (t) => t * t * (3 - 2 * t)

function ffmpeg(args) {
  execFileSync(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'warning', ...args], { stdio: 'inherit' })
}

async function waitForWebGL(page) {
  await page.waitForSelector('canvas', { timeout: 20000 })
  await sleep(1800)
}

async function dragSmooth(page, x0, y0, dx, dy, ms = 2200) {
  const steps = Math.max(12, Math.round(ms / 16))
  await page.mouse.move(x0, y0)
  await page.mouse.down()
  for (let i = 1; i <= steps; i++) {
    const k = smoothstep(i / steps)
    await page.mouse.move(x0 + dx * k, y0 + dy * k)
    await sleep(16)
  }
  await page.mouse.up()
}

async function dragJoystick(page, dxNorm, dyNorm, ms = 1800) {
  const pad = page.locator('[role="application"][aria-label="Pan zoomed view in any direction"], [role="application"][aria-label="Walk: drag the knob"]')
  if (!(await pad.count())) return
  const box = await pad.first().boundingBox()
  if (!box) return
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  const r = box.width * 0.34
  await dragSmooth(page, cx, cy, dxNorm * r, dyNorm * r, ms)
}

async function captureClip(page, id, width, height, body) {
  const dir = path.join(TMP_DIR, id)
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(dir, { recursive: true })

  const cdp = await page.context().newCDPSession(page)
  const frames = []
  let recording = false

  cdp.on('Page.screencastFrame', (f) => {
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
    if (!recording) return
    const file = path.join(dir, `${String(frames.length).padStart(5, '0')}.jpg`)
    fs.writeFileSync(file, Buffer.from(f.data, 'base64'))
    frames.push({ file, ts: f.metadata.timestamp })
  })

  await cdp.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 92,
    maxWidth: width,
    maxHeight: height,
    everyNthFrame: 1,
  })
  recording = true
  await body()
  const end = Date.now() / 1000
  recording = false
  await cdp.send('Page.stopScreencast')
  await cdp.detach()

  if (frames.length < 2) throw new Error(`${id}: captured too few frames (${frames.length})`)
  const lines = []
  frames.forEach((f, i) => {
    const next = i + 1 < frames.length ? frames[i + 1].ts : Math.max(end, f.ts + 0.04)
    lines.push(`file '${f.file.replace(/\\/g, '/')}'`, `duration ${Math.max(0.008, next - f.ts).toFixed(4)}`)
  })
  lines.push(`file '${frames[frames.length - 1].file.replace(/\\/g, '/')}'`)
  const listPath = path.join(dir, 'list.txt')
  fs.writeFileSync(listPath, lines.join('\n'))

  const outMp4 = path.join(TMP_DIR, `${id}.mp4`)
  ffmpeg([
    '-f', 'concat', '-safe', '0', '-i', listPath,
    '-vf', `fps=${FPS},scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=#05070e,setsar=1,format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '21',
    '-movflags', '+faststart',
    outMp4,
  ])
  console.log(`Captured ${id}: ${frames.length} frames -> ${outMp4}`)
  return outMp4
}

async function recordLaptop(browser) {
  const W = 1280
  const H = 720
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  await page.goto(`${URL_BASE}/#v=orbital&b=earth&r=1`, { waitUntil: 'domcontentloaded' })
  await waitForWebGL(page)

  const clip = await captureClip(page, 'laptop', W, H, async () => {
    // 1. Live Earth orbital sweep
    await dragSmooth(page, 700, 360, -240, 28, 2600)
    await sleep(900)

    // 2. Toggle Spacetime gravity curvature wells and pull out slightly to reveal orbital wells
    const stBtn = page.getByRole('button', { name: /Spacetime/i }).first()
    if (await stBtn.count()) {
      await stBtn.click()
      await sleep(700)
    }
    await dragSmooth(page, 640, 360, 140, 90, 1800)
    await sleep(500)

    // 3. Free Flight + relativistic SpeedHud & nearest landmark
    const ffBtn = page.getByRole('button', { name: /Free flight/i }).first()
    if (await ffBtn.count()) {
      await ffBtn.click()
      await sleep(700)
    }
    await page.mouse.move(640, 360)
    for (let i = 0; i < 14; i++) {
      await page.mouse.wheel(0, 160)
      await sleep(70)
    }
    await sleep(1400)

    // 4. Jump to Saturn + Binoculars zoom + 360 joystick pan + Return to Earth
    await page.evaluate(() => { globalThis.location.hash = 'v=orbital&b=saturn&r=1' })
    await sleep(2200)
    const zoomBtn = page.getByRole('button', { name: /Zoom/i }).first()
    if (await zoomBtn.count()) {
      await zoomBtn.click()
      await sleep(400)
      const binocBtn = page.getByRole('button', { name: /Binoculars/i }).first()
      if (await binocBtn.count()) {
        await binocBtn.click()
        await sleep(1600)
      }
    }
    await dragJoystick(page, 0.72, -0.32, 1400)
    await dragJoystick(page, -0.5, 0.2, 1200)
    await sleep(500)

    const earthBtn = page.getByRole('button', { name: 'Return to Earth', exact: true }).first()
    if (await earthBtn.count()) {
      await earthBtn.hover()
      await sleep(500)
      await earthBtn.click()
      await sleep(2200)
    }
  })

  const finalMp4 = path.join(OUT_DIR, 'walkthrough.mp4')
  const finalPoster = path.join(OUT_DIR, 'walkthrough-poster.jpg')
  fs.copyFileSync(clip, finalMp4)
  ffmpeg(['-ss', '1.4', '-i', finalMp4, '-vframes', '1', '-update', '1', '-q:v', '2', finalPoster])
  await context.close()
  console.log(`Saved Laptop video (${(fs.statSync(finalMp4).size / 1e6).toFixed(2)} MB) + poster`)
}

async function recordPhone(browser) {
  const W = 390
  const H = 844
  const context = await browser.newContext({
    viewport: { width: W, height: H },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  })
  const page = await context.newPage()
  await page.goto(`${URL_BASE}/#v=orbital&b=earth&r=1`, { waitUntil: 'domcontentloaded' })
  await waitForWebGL(page)

  const clip = await captureClip(page, 'phone', W, H, async () => {
    // 1. Mobile Earth portrait sweep
    await dragSmooth(page, 210, 420, -110, 22, 2200)
    await sleep(800)

    // 2. Saturn + mobile Optics ZoomStrip auto-collapse + 360 pan joystick
    await page.evaluate(() => { globalThis.location.hash = 'v=orbital&b=saturn&r=1' })
    await sleep(2200)
    const zoomToggle = page.getByRole('button', { name: /Zoom|Optics/i }).first()
    if (await zoomToggle.count()) {
      await zoomToggle.click()
      await sleep(500)
      const binoc = page.getByRole('button', { name: /Binoculars/i }).first()
      if (await binoc.count()) {
        await binoc.click()
        await sleep(1600)
      }
    }
    await dragJoystick(page, 0.72, -0.35, 1600)
    await sleep(600)

    // 3. Mobile Free Flight + SpeedHud warp
    const ffBtn = page.getByRole('button', { name: /Free flight/i }).first()
    if (await ffBtn.count()) {
      await ffBtn.click()
      await sleep(700)
    }
    await page.mouse.move(195, 400)
    for (let i = 0; i < 14; i++) {
      await page.mouse.wheel(0, -160)
      await sleep(75)
    }
    await sleep(1600)

    // 4. First Person from Mars looking toward Earth + Return to Earth
    await page.evaluate(() => { globalThis.location.hash = 'v=vantage&b=mars&vk=body&vid=earth&t=earth&f=55&r=1' })
    await sleep(2200)
    await dragJoystick(page, -0.6, -0.2, 1400)
    await sleep(600)

    const earthBtn = page.getByRole('button', { name: 'Return to Earth', exact: true }).first()
    if (await earthBtn.count()) {
      await earthBtn.click()
      await sleep(2200)
    }
  })

  const finalMp4 = path.join(OUT_DIR, 'walkthrough-phone.mp4')
  const finalPoster = path.join(OUT_DIR, 'walkthrough-phone-poster.jpg')
  fs.copyFileSync(clip, finalMp4)
  ffmpeg(['-ss', '1.2', '-i', finalMp4, '-vframes', '1', '-update', '1', '-q:v', '2', finalPoster])
  await context.close()
  console.log(`Saved Phone video (${(fs.statSync(finalMp4).size / 1e6).toFixed(2)} MB) + poster`)
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  fs.mkdirSync(TMP_DIR, { recursive: true })
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: false,
    args: ['--window-size=1400,960', '--enable-webgl', '--ignore-gpu-blocklist'],
  })
  try {
    await recordLaptop(browser)
    await recordPhone(browser)
  } finally {
    await browser.close()
    fs.rmSync(TMP_DIR, { recursive: true, force: true })
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
