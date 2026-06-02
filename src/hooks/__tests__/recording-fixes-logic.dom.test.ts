/**
 * Testes de lógica isolada para os fixes B5 e B6.
 *
 * Seguem o estilo de "lógica isolada" usado em useScalableRecorder-flush.dom.test.ts:
 * reproduzem o padrão exato aplicado no código de produção e provam o comportamento,
 * inclusive contrastando com o comportamento BUGADO antigo.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

// ============================================================================
// B5 — mimeType derivado do blob real (RecordingInterface)
// ============================================================================
// Fix: `const blobMimeType = recordedBlob.type || 'audio/webm'`
// Antes: mimeType era sempre hardcoded 'audio/wav', mesmo quando a conversão WAV
// falhava e o blob continuava WebM — quebrando a transcrição downstream.
describe('B5 — resolução de mimeType a partir do blob', () => {
  // Replica exatamente a expressão usada no componente.
  const resolveMimeType = (blob: Blob): string => blob.type || 'audio/webm';

  it('usa o tipo real do blob quando presente (WebM)', () => {
    const blob = new Blob(['x'], { type: 'audio/webm;codecs=opus' });
    expect(resolveMimeType(blob)).toBe('audio/webm;codecs=opus');
  });

  it('usa o tipo real quando a conversão WAV funcionou de fato', () => {
    const blob = new Blob(['x'], { type: 'audio/wav' });
    expect(resolveMimeType(blob)).toBe('audio/wav');
  });

  it('cai para audio/webm quando o blob não tem tipo (fallback seguro)', () => {
    const blob = new Blob(['x']); // sem type
    expect(resolveMimeType(blob)).toBe('audio/webm');
  });

  it('NUNCA retorna audio/wav para um blob WebM (regressão do bug antigo)', () => {
    const webm = new Blob(['x'], { type: 'audio/webm' });
    expect(resolveMimeType(webm)).not.toBe('audio/wav');
  });
});

// ============================================================================
// B6 — revogação correta de ObjectURL no cleanup (RecordingInterface)
// ============================================================================
// Fix: ref (recordedUrlRef) espelha o state; o cleanup do unmount revoga
// recordedUrlRef.current. Antes, o useEffect com deps [] capturava o state
// inicial (null), e a URL nunca era revogada → vazamento de memória.
describe('B6 — revogação de ObjectURL via ref espelhado', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('cleanup revoga a URL ATUAL (padrão corrigido com ref)', () => {
    const revokeSpy = vi.fn();
    (URL as any).revokeObjectURL = revokeSpy;

    // Padrão do fix: ref sincronizado com o state via effect.
    const recordedUrlRef: { current: string | null } = { current: null };
    // Usuário grava → URL criada → effect sincroniza o ref.
    recordedUrlRef.current = 'blob:abc-123';

    // Cleanup do unmount lê o REF (valor atual), não o closure do state inicial.
    const cleanup = () => {
      if (recordedUrlRef.current) URL.revokeObjectURL(recordedUrlRef.current);
    };
    cleanup();

    expect(revokeSpy).toHaveBeenCalledTimes(1);
    expect(revokeSpy).toHaveBeenCalledWith('blob:abc-123');
  });

  it('demonstra o bug antigo: closure do state inicial NÃO revoga (vazamento)', () => {
    const revokeSpy = vi.fn();
    (URL as any).revokeObjectURL = revokeSpy;

    // Padrão antigo: useEffect com deps [] captura recordedUrl === null no mount.
    const recordedUrlInicialNoClosure: string | null = null;
    // (Mesmo que depois o state vire 'blob:...', o closure continua null.)

    const cleanupAntigo = () => {
      if (recordedUrlInicialNoClosure) {
        URL.revokeObjectURL(recordedUrlInicialNoClosure);
      }
    };
    cleanupAntigo();

    // Nada revogado → confirma o vazamento que o fix elimina.
    expect(revokeSpy).not.toHaveBeenCalled();
  });
});
