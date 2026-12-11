/**
 * 生成站点图标：favicon.svg、apple-touch-icon、PWA 图标。
 *
 * 唯一来源是 design/brand/mark.svg（VectorCraft 导出的「鳃冠」标记，
 * viewBox 即标记外框）。调整标记后跑 npm run icons，不要手改产物。
 */

import { readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

const MARK = 'design/brand/mark.svg'
const OUT = 'public'

/** 站点 token：--ink / --paper */
const INK = '#111111'
const PAPER = '#ffffff'

const mark = readFileSync(MARK, 'utf8')
const paths = mark.replace(/[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>[\s\S]*/, '').trim()
const [, vbX, vbY, vbW, vbH] = mark
  .match(/viewBox="([\d.\-]+) ([\d.\-]+) ([\d.\-]+) ([\d.\-]+)"/)
  .map(Number)
const cx = vbX + vbW / 2
const cy = vbY + vbH / 2

/**
 * 方形字牌：ink 底 + paper 标记。
 * heightRatio 是标记高度占牌面的比例；重心上提 1%。
 */
function tile(heightRatio) {
  const s = (heightRatio * 100) / vbH
  return (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="${INK}"/>
  <g fill="${PAPER}" transform="translate(50 49) scale(${s.toFixed(4)}) translate(${-cx} ${-cy})">${paths}</g>
</svg>`
}

const targets = [
  { file: 'apple-touch-icon.png', size: 180, ratio: 0.62 },
  { file: 'pwa-192x192.png', size: 192, ratio: 0.62 },
  { file: 'pwa-512x512.png', size: 512, ratio: 0.62 },
  // maskable：内容收在 80% 安全圆内，四周多留白
  { file: 'pwa-maskable-512.png', size: 512, ratio: 0.44 },
]

writeFileSync(`${OUT}/favicon.svg`, tile(0.64)(100))

for (const { file, size, ratio } of targets) {
  await sharp(Buffer.from(tile(ratio)(size)), { density: 384 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(`${OUT}/${file}`)
}

console.log(`icons: favicon.svg + ${targets.map((t) => t.file).join(', ')}`)

