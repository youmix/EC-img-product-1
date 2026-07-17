import fs from 'node:fs'
import sharp from 'sharp'
import { getAlphaBoundingBox } from '../src/alphaBbox.js'
import {
  calcObjectSizeFor85Rule,
  makeAmazonMainImage,
} from '../src/amazonImage.js'

async function main() {
  const withAlpha = await sharp({
    create: {
      width: 100,
      height: 80,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      {
        input: await sharp({
          create: {
            width: 40,
            height: 30,
            channels: 4,
            background: { r: 200, g: 50, b: 50, alpha: 1 },
          },
        })
          .png()
          .toBuffer(),
        left: 20,
        top: 15,
      },
    ])
    .png()
    .toBuffer()

  const bbox = await getAlphaBoundingBox(withAlpha, 12)
  console.log('bbox', bbox)
  if (!bbox || bbox.width !== 40) throw new Error('bbox fail')

  const r = calcObjectSizeFor85Rule(473, 364, 2000, 0.85)
  if (Math.max(r.width, r.height) !== 1700) throw new Error('85% fail')

  const photo = await sharp({
    create: {
      width: 800,
      height: 600,
      channels: 3,
      background: { r: 60, g: 100, b: 140 },
    },
  })
    .composite([
      {
        input: await sharp({
          create: {
            width: 240,
            height: 300,
            channels: 3,
            background: { r: 220, g: 80, b: 50 },
          },
        })
          .png()
          .toBuffer(),
        left: 280,
        top: 120,
      },
    ])
    .jpeg()
    .toBuffer()

  const out = await makeAmazonMainImage(photo, {
    skipBgRemoval: true,
    format: 'jpeg',
    canvasSize: 2000,
    originalName: 'smoke.jpg',
  })
  console.log('meta', {
    fill: out.meta.objectFillRatio,
    edgeCleaned: out.meta.edgeCleaned,
    bg: out.meta.background,
  })
  if (out.meta.objectFillRatio !== 0.85) throw new Error('fill ratio')

  const raw = await sharp(out.buffer).raw().toBuffer()
  if (raw[0] !== 255 || raw[1] !== 255 || raw[2] !== 255) {
    throw new Error('corner not white')
  }
  fs.writeFileSync('/tmp/smoke-clean.jpg', out.buffer)
  console.log('OK clean pipeline')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
