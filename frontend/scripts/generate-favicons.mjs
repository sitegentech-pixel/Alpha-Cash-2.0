import sharp from 'sharp'
import { readFileSync, copyFileSync } from 'fs'

const svgBuffer = readFileSync('public/alpha-cash-icon.svg')

// favicon 32x32 → src/app/icon.png (usado pelo Next.js App Router como favicon padrão)
await sharp(svgBuffer).resize(32, 32).png().toFile('src/app/icon.png')
console.log('✓ src/app/icon.png (32x32)')

// apple-touch-icon 180x180 → src/app/apple-icon.png
await sharp(svgBuffer).resize(180, 180).png().toFile('src/app/apple-icon.png')
console.log('✓ src/app/apple-icon.png (180x180)')

// PWA icon 512x512 → src/app/icon512.png
await sharp(svgBuffer).resize(512, 512).png().toFile('src/app/icon512.png')
console.log('✓ src/app/icon512.png (512x512)')

// SVG original → src/app/icon.svg
copyFileSync('public/alpha-cash-favicon.svg', 'src/app/icon.svg')
console.log('✓ src/app/icon.svg')

console.log('\nFavicons gerados com sucesso!')
