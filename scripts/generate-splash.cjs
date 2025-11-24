/**
 * Script para gerar splash screens para iOS PWA
 * Gera imagens para todas as resolucoes de dispositivos Apple
 */

const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

// Resolucoes de splash screen para dispositivos iOS
// Formato: [largura, altura, nome_dispositivo]
const SPLASH_SIZES = [
  // iPhone
  [640, 1136, 'iphone5'],           // iPhone 5, SE 1st gen
  [750, 1334, 'iphone6'],           // iPhone 6, 7, 8, SE 2nd/3rd gen
  [1242, 2208, 'iphone6plus'],      // iPhone 6+, 7+, 8+
  [1125, 2436, 'iphonex'],          // iPhone X, XS, 11 Pro
  [1242, 2688, 'iphonexsmax'],      // iPhone XS Max, 11 Pro Max
  [828, 1792, 'iphonexr'],          // iPhone XR, 11
  [1170, 2532, 'iphone12'],         // iPhone 12, 12 Pro, 13, 13 Pro, 14
  [1284, 2778, 'iphone12promax'],   // iPhone 12 Pro Max, 13 Pro Max, 14 Plus
  [1179, 2556, 'iphone14pro'],      // iPhone 14 Pro, 15, 15 Pro
  [1290, 2796, 'iphone14promax'],   // iPhone 14 Pro Max, 15 Plus, 15 Pro Max
  // iPad
  [1536, 2048, 'ipad'],             // iPad Mini, iPad Air
  [1668, 2224, 'ipadpro105'],       // iPad Pro 10.5"
  [1668, 2388, 'ipadpro11'],        // iPad Pro 11"
  [2048, 2732, 'ipadpro129'],       // iPad Pro 12.9"
];

const OUTPUT_DIR = path.join(__dirname, '../public/splash');
const ICON_PATH = path.join(__dirname, '../public/icons/icon-512x512.png');

// Cores do tema
const BG_COLOR = '#0f172a';  // Fundo escuro
const ACCENT_COLOR = '#0891b2'; // Cor de destaque

async function generateSplashScreens() {
  console.log('Gerando splash screens para iOS...\n');

  // Cria diretorio de saida se nao existir
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  // Verifica se o icone existe
  if (!fs.existsSync(ICON_PATH)) {
    console.error('Erro: Icone nao encontrado em', ICON_PATH);
    console.log('Execute primeiro: node scripts/generate-icons.cjs');
    process.exit(1);
  }

  // Carrega o icone
  const iconBuffer = fs.readFileSync(ICON_PATH);

  for (const [width, height, name] of SPLASH_SIZES) {
    const outputPath = path.join(OUTPUT_DIR, `splash-${name}.png`);

    try {
      // Calcula tamanho do icone (25% da menor dimensao)
      const iconSize = Math.floor(Math.min(width, height) * 0.25);

      // Redimensiona o icone
      const resizedIcon = await sharp(iconBuffer)
        .resize(iconSize, iconSize)
        .toBuffer();

      // Cria imagem de fundo com o icone centralizado
      const splash = await sharp({
        create: {
          width: width,
          height: height,
          channels: 4,
          background: BG_COLOR
        }
      })
        .composite([
          {
            input: resizedIcon,
            top: Math.floor((height - iconSize) / 2),
            left: Math.floor((width - iconSize) / 2),
          }
        ])
        .png()
        .toFile(outputPath);

      console.log(`  Gerado: splash-${name}.png (${width}x${height})`);
    } catch (error) {
      console.error(`  Erro ao gerar splash-${name}.png:`, error.message);
    }
  }

  console.log('\nSplash screens gerados com sucesso!');
  console.log(`\nArquivos em: ${OUTPUT_DIR}`);
}

generateSplashScreens().catch(console.error);
