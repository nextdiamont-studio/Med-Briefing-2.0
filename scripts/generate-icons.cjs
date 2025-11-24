/**
 * Script para gerar icones PNG para PWA a partir do SVG
 * Gera todos os tamanhos necessarios para iOS e Android
 */

const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

// Tamanhos de icones necessarios
const ICON_SIZES = [
  72,   // Android
  96,   // Android
  128,  // Android
  144,  // Android
  152,  // iOS iPad
  167,  // iOS iPad Pro
  180,  // iOS iPhone
  192,  // Android
  384,  // Android
  512,  // Android / iOS
];

// Caminho do SVG fonte
const SVG_PATH = path.join(__dirname, '../public/icons/icon.svg');
const OUTPUT_DIR = path.join(__dirname, '../public/icons');

async function generateIcons() {
  console.log('Gerando icones PNG para PWA...\n');

  // Verifica se o SVG existe
  if (!fs.existsSync(SVG_PATH)) {
    console.error('Erro: SVG nao encontrado em', SVG_PATH);
    process.exit(1);
  }

  // Le o SVG
  const svgBuffer = fs.readFileSync(SVG_PATH);

  // Gera cada tamanho
  for (const size of ICON_SIZES) {
    const outputPath = path.join(OUTPUT_DIR, `icon-${size}x${size}.png`);

    try {
      await sharp(svgBuffer)
        .resize(size, size)
        .png()
        .toFile(outputPath);

      console.log(`  Gerado: icon-${size}x${size}.png`);
    } catch (error) {
      console.error(`  Erro ao gerar icon-${size}x${size}.png:`, error.message);
    }
  }

  // Gera favicon.png (32x32)
  try {
    await sharp(svgBuffer)
      .resize(32, 32)
      .png()
      .toFile(path.join(OUTPUT_DIR, '../favicon.png'));
    console.log('  Gerado: favicon.png (32x32)');
  } catch (error) {
    console.error('  Erro ao gerar favicon.png:', error.message);
  }

  // Gera apple-touch-icon.png (180x180) - padrao iOS
  try {
    await sharp(svgBuffer)
      .resize(180, 180)
      .png()
      .toFile(path.join(OUTPUT_DIR, '../apple-touch-icon.png'));
    console.log('  Gerado: apple-touch-icon.png (180x180)');
  } catch (error) {
    console.error('  Erro ao gerar apple-touch-icon.png:', error.message);
  }

  console.log('\nIcones gerados com sucesso!');
}

generateIcons().catch(console.error);
