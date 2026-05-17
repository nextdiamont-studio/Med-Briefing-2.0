/**
 * E2E — Pipeline de gravação de áudio.
 *
 * Esses testes só funcionam contra um Supabase REAL com:
 *   - Bucket `recordings-chunks` criado e policies aplicadas
 *   - Edge function `finalize-recording` deployada
 *   - Usuário de teste com credenciais válidas em E2E_USER_EMAIL / E2E_USER_PASSWORD
 *
 * Skip automático se env vars ausentes — permite rodar localmente sem quebrar CI.
 */
import { test, expect } from '@playwright/test';
import { detectContainer, ffprobeAvailable, probeAudio } from './helpers/audio-validator';
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const E2E_USER_EMAIL = process.env.E2E_USER_EMAIL;
const E2E_USER_PASSWORD = process.env.E2E_USER_PASSWORD;
const HAS_CREDS = !!(E2E_USER_EMAIL && E2E_USER_PASSWORD);

test.describe('Recording pipeline (Streaming → OGG)', () => {
  test.skip(!HAS_CREDS, 'E2E_USER_EMAIL/E2E_USER_PASSWORD não configurados');

  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', E2E_USER_EMAIL!);
    await page.fill('input[type="password"]', E2E_USER_PASSWORD!);
    await page.click('button[type="submit"]');
    await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 15_000 });
  });

  test('grava 30s, finaliza e produz registro no Storage', async ({ page }) => {
    const recordingName = `E2E-${Date.now()}`;
    const consoleLogs: string[] = [];
    let finalizeOk = false;
    let recordingIdFromFinalize: string | null = null;
    let finalAudioPath: string | null = null;
    page.on('console', (msg) => {
      const t = msg.text();
      consoleLogs.push(`${msg.type()}: ${t}`);
      const m = t.match(/Finalize OK.*recordingId=([\w-]+).*path=(\S+)/);
      if (m) {
        finalizeOk = true;
        recordingIdFromFinalize = m[1];
        finalAudioPath = m[2];
      }
    });

    await page.goto('/gravacoes');
    await page.waitForLoadState('networkidle');

    await page.getByRole('button', { name: 'Nova Gravação' }).first().click();
    await page.locator('input[placeholder^="Ex: Consulta"]').fill(recordingName);
    await page.getByRole('button', { name: /Iniciar Gravação/i }).click();

    await page.waitForTimeout(30_000);

    await page.getByRole('button', { name: 'Parar', exact: true }).click();

    // Aguarda o modal fechar (input "Ex: Consulta" some quando o modal desmonta).
    // O fluxo é: stop → flush → drain → finalize → onSuccess() → onClose() → modal some.
    await expect(
      page.locator('input[placeholder^="Ex: Consulta"]')
    ).toHaveCount(0, { timeout: 120_000 });

    // Pequeno settle pra logs do finalize terminarem de fluir
    await page.waitForTimeout(2_000);

    // Verifica que a gravação aparece na lista
    await page.waitForLoadState('networkidle');
    await expect(page.getByText(recordingName)).toBeVisible({ timeout: 15_000 });

    // Imprime logs relevantes
    console.log('=== TODOS os logs do app ===');
    consoleLogs.forEach((l) => console.log(l));

    console.log('=== Resultado finalize ===');
    console.log(`finalizeOk: ${finalizeOk}`);
    console.log(`recordingId: ${recordingIdFromFinalize}`);
    console.log(`finalAudioPath: ${finalAudioPath}`);

    expect(finalizeOk).toBe(true);
    expect(recordingIdFromFinalize).toBeTruthy();
    expect(finalAudioPath).toMatch(/final\.(webm|mp4|ogg|wav)$/);
  });

  test('streaming: gravação longa de 75s faz pelo menos 1 flush intermediário + final', async ({ page }) => {
    const recordingName = `E2E-Stream-${Date.now()}`;
    let flushCount = 0;
    let uploadCount = 0;
    let finalizeOk = false;
    const allLogs: string[] = [];
    page.on('console', (msg) => {
      const t = msg.text();
      allLogs.push(`${msg.type()}: ${t}`);
      if (/Flush #\d+ concluído/.test(t)) flushCount++;
      if (/Chunk \d+ upload OK/.test(t)) uploadCount++;
      // Checa por qualquer ocorrência de "Finalize OK" ou "finalize OK" no log
      if (/[Ff]inalize OK/.test(t) && /recordingId=/.test(t)) finalizeOk = true;
    });

    await page.goto('/gravacoes');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Nova Gravação' }).first().click();
    await page.locator('input[placeholder^="Ex: Consulta"]').fill(recordingName);
    await page.getByRole('button', { name: /Iniciar Gravação/i }).click();

    // 75s > 60s do flushIntervalSeconds → pelo menos 1 flush DURANTE a gravação
    await page.waitForTimeout(75_000);
    await page.getByRole('button', { name: 'Parar', exact: true }).click();

    // Aguarda modal fechar (sinal de finalize completo)
    await expect(
      page.locator('input[placeholder^="Ex: Consulta"]')
    ).toHaveCount(0, { timeout: 120_000 });

    // Aguarda explicitamente pelo log de Finalize OK em vez de só sleep —
    // dá tempo do channel do Playwright entregar todos os console events.
    const start = Date.now();
    while (Date.now() - start < 30_000) {
      if (allLogs.some(l => l.includes('Finalize OK') || l.includes('Finalize falhou'))) break;
      await page.waitForTimeout(500);
    }

    console.log('=== TODOS OS LOGS ===');
    allLogs.filter(l =>
      /ScalableRecorder|RecordingModal|finalize|Finalize|chunk|Chunk|upload|Aguardando|Flush/i.test(l)
    ).forEach(l => console.log(l));
    console.log('=== FIM ===');

    // Checa diretamente nos logs acumulados — mais robusto que variável de closure
    const finalizeOkFromLogs = allLogs.some(l =>
      l.includes('Finalize OK') || l.includes('finalize OK')
    );
    const finalRecordingIdMatch = allLogs
      .map(l => l.match(/recordingId=([\w-]+)/))
      .find(m => m !== null);
    const finalRecordingId = finalRecordingIdMatch ? finalRecordingIdMatch[1] : null;

    console.log(`Flushes detectados durante a gravação (incluindo final): ${flushCount}`);
    console.log(`Uploads de chunks bem-sucedidos: ${uploadCount}`);
    console.log(`Finalize OK (via closure): ${finalizeOk}`);
    console.log(`Finalize OK (via logs): ${finalizeOkFromLogs}`);
    console.log(`Final recordingId: ${finalRecordingId}`);

    // Esperado: pelo menos 2 flushes (1 intermediário aos 60s + 1 final no stop)
    expect(flushCount).toBeGreaterThanOrEqual(2);
    expect(uploadCount).toBeGreaterThanOrEqual(2);
    expect(finalizeOkFromLogs).toBe(true);
    expect(finalRecordingId).toBeTruthy();
  });
});

test.describe('Validação de container de áudio (offline)', () => {
  test('detectContainer reconhece OGG, WebM e MP4 por header', () => {
    const ogg = new Uint8Array([0x4f, 0x67, 0x67, 0x53, 0, 0, 0, 0]); // 'OggS'
    const webm = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0]);
    const mp4 = new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70]); // ...ftyp
    const random = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);

    expect(detectContainer(ogg)).toBe('ogg');
    expect(detectContainer(webm)).toBe('webm');
    expect(detectContainer(mp4)).toBe('mp4');
    expect(detectContainer(random)).toBe('unknown');
  });

  test('ffprobe disponível imprime status', () => {
    const ok = ffprobeAvailable();
    console.log(`ffprobe disponível: ${ok}`);
    // Não falha se ausente — é informativo
    expect(typeof ok).toBe('boolean');
  });
});

/**
 * Helper para download e validação do arquivo final do bucket.
 * Use após uma gravação E2E bem-sucedida para verificar metadata.
 */
export async function downloadAndValidateOgg(
  page: import('@playwright/test').Page,
  storagePath: string
) {
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  if (!supabaseUrl) throw new Error('VITE_SUPABASE_URL ausente');

  const cookieJar = await page.context().cookies();
  const accessToken = cookieJar.find((c) => c.name.includes('access-token'))?.value;
  if (!accessToken) throw new Error('Token não encontrado');

  const url = `${supabaseUrl}/storage/v1/object/recordings/${storagePath}`;
  const resp = await page.request.get(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  expect(resp.ok()).toBeTruthy();

  const buffer = Buffer.from(await resp.body());
  const container = detectContainer(new Uint8Array(buffer.slice(0, 16)));
  expect(container).toBe('ogg');

  if (ffprobeAvailable()) {
    const tmpDir = path.resolve(process.cwd(), 'e2e/.tmp');
    await mkdir(tmpDir, { recursive: true });
    const tmpPath = path.join(tmpDir, `validation-${Date.now()}.ogg`);
    await writeFile(tmpPath, buffer);
    const meta = await probeAudio(tmpPath);
    expect(meta.codec).toBe('opus');
    expect(meta.channels).toBe(1);
    expect(meta.sampleRate).toBe(16000);
    return meta;
  }
  return null;
}
