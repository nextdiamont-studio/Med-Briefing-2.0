import { describe, it, expect } from 'vitest';
import { buildPerformancePrompt } from '../performance-analysis-service';

/**
 * Testes da função pura `buildPerformancePrompt`.
 *
 * Cobertura:
 * - Substituição de TODOS os placeholders {{...}}
 * - Retrocompatibilidade (sem doctorSpecialty → fallback estética)
 * - Adaptação por especialidade (Nutrologia, Ginecologia, etc.)
 * - Comportamento idêntico ao legado quando doctorSpecialty for null/vazio
 * - Outcome (Venda Realizada / Perdida) corretamente interpolado
 */

const baseInput = {
  patientName: 'Maria Souza',
  outcome: 'Venda Perdida' as const,
  transcript: 'transcrição-de-teste-12345',
};

describe('buildPerformancePrompt — Substituição de placeholders', () => {
  it('P1.1 — nenhum placeholder {{...}} permanece no output', () => {
    const prompt = buildPerformancePrompt({ ...baseInput, doctorName: 'Dr. João', doctorSpecialty: 'Nutrologia' });
    // Placeholders Mustache não podem vazar para a IA
    expect(prompt).not.toMatch(/\{\{[a-zA-Z_]+\}\}/);
  });

  it('P1.2 — patientName interpolado', () => {
    const prompt = buildPerformancePrompt({ ...baseInput, patientName: 'Carlos Test' });
    expect(prompt).toContain('Carlos Test');
  });

  it('P1.3 — outcome interpolado', () => {
    const promptPerdida = buildPerformancePrompt({ ...baseInput, outcome: 'Venda Perdida' });
    const promptRealizada = buildPerformancePrompt({ ...baseInput, outcome: 'Venda Realizada' });
    expect(promptPerdida).toContain('Venda Perdida');
    expect(promptRealizada).toContain('Venda Realizada');
  });

  it('P1.4 — transcript interpolado', () => {
    const prompt = buildPerformancePrompt({ ...baseInput, transcript: 'TRANSCRIPT_SENTINEL_42' });
    expect(prompt).toContain('TRANSCRIPT_SENTINEL_42');
  });

  it('P1.5 — doctorName interpolado quando fornecido', () => {
    const prompt = buildPerformancePrompt({ ...baseInput, doctorName: 'Dr. Pedro Manoel' });
    expect(prompt).toContain('Dr. Pedro Manoel');
  });

  it('P1.6 — doctorName usa "Profissional" como fallback quando omitido', () => {
    const prompt = buildPerformancePrompt(baseInput);
    expect(prompt).toContain('Profissional');
  });

  it('P1.7 — doctorName usa "Profissional" quando string vazia', () => {
    const prompt = buildPerformancePrompt({ ...baseInput, doctorName: '' });
    expect(prompt).toContain('Profissional');
  });
});

describe('buildPerformancePrompt — Retrocompatibilidade (sem especialidade)', () => {
  it('P2.1 — sem doctorSpecialty → fallback "Medicina Estética"', () => {
    const prompt = buildPerformancePrompt(baseInput);
    expect(prompt).toContain('Medicina Estética');
    expect(prompt).toContain('toxina botulínica');
  });

  it('P2.2 — doctorSpecialty=null → fallback', () => {
    const prompt = buildPerformancePrompt({ ...baseInput, doctorSpecialty: null });
    expect(prompt).toContain('Medicina Estética');
  });

  it('P2.3 — doctorSpecialty="" → fallback', () => {
    const prompt = buildPerformancePrompt({ ...baseInput, doctorSpecialty: '' });
    expect(prompt).toContain('Medicina Estética');
  });
});

describe('buildPerformancePrompt — Adaptação por especialidade', () => {
  it('P3.1 — Nutrologia: bloco afirma metodologia universal', () => {
    const prompt = buildPerformancePrompt({ ...baseInput, doctorSpecialty: 'Nutrologia' });
    expect(prompt).toContain('Nutrologia');
    expect(prompt).toContain('metabólica');
    expect(prompt).toMatch(/REGRA UNIVERSAL/i);
    expect(prompt).toMatch(/NÃO baixe a nota/i);
  });

  it('P3.2 — Ginecologia: terminologia ginecológica presente', () => {
    const prompt = buildPerformancePrompt({ ...baseInput, doctorSpecialty: 'Ginecologia' });
    expect(prompt).toContain('Ginecologia');
    expect(prompt).toMatch(/menstruais|TPM|climatério/);
  });

  it('P3.3 — Cardiologia: contexto cardiovascular', () => {
    const prompt = buildPerformancePrompt({ ...baseInput, doctorSpecialty: 'Cardiologia' });
    expect(prompt).toContain('Cardiologia');
    expect(prompt).toMatch(/cardiovascular|hipertens/i);
  });

  it('P3.4 — Especialidade desconhecida → "Outra especialidade médica" (metodologia universal)', () => {
    const prompt = buildPerformancePrompt({ ...baseInput, doctorSpecialty: 'Especialidade XYZ' });
    expect(prompt).toContain('Outra especialidade médica');
    expect(prompt).toMatch(/REGRA UNIVERSAL/i);
    expect(prompt).toMatch(/NÃO baixe a nota/i);
  });

  it('P3.5 — sinônimo case-insensitive', () => {
    const promptA = buildPerformancePrompt({ ...baseInput, doctorSpecialty: 'Nutrologia' });
    const promptB = buildPerformancePrompt({ ...baseInput, doctorSpecialty: 'Nutrólogo Funcional' });
    expect(promptA).toContain('Nutrologia');
    expect(promptB).toContain('Nutrologia');
  });
});

describe('buildPerformancePrompt — Schema JSON preservado', () => {
  it('P4.1 — chaves obrigatórias do JSON de resposta continuam mencionadas', () => {
    const prompt = buildPerformancePrompt({ ...baseInput, doctorSpecialty: 'Nutrologia' });
    const requiredKeys = [
      'executiveSummary',
      'behavioralAnalysis',
      'criticalObservations',
      'stages',
      'stageNumber',
      'stageName',
      'scriptCorrection',
      'crucialDifference',
    ];
    for (const key of requiredKeys) {
      expect(prompt).toContain(key);
    }
  });

  it('P4.2 — as 15 etapas continuam descritas', () => {
    const prompt = buildPerformancePrompt({ ...baseInput, doctorSpecialty: 'Nutrologia' });
    // Verifica algumas etapas-chave por nome
    expect(prompt).toContain('CONEXÃO GENUÍNA');
    expect(prompt).toContain('INVESTIGAÇÃO DE DORES EMOCIONAIS');
    expect(prompt).toContain('FECHAMENTO E PRÓXIMOS PASSOS');
  });

  it('P4.3 — regras de tom (Venda Perdida vs Venda Realizada) preservadas', () => {
    const prompt = buildPerformancePrompt({ ...baseInput, doctorSpecialty: 'Nutrologia' });
    expect(prompt).toMatch(/Venda Perdida/);
    expect(prompt).toMatch(/Venda Realizada/);
    expect(prompt).toMatch(/CONSTRUTIVO|CELEBRATÓRIO/);
  });
});

describe('buildPerformancePrompt — Sanidade', () => {
  it('P5.1 — sempre retorna string não-vazia', () => {
    expect(buildPerformancePrompt(baseInput).length).toBeGreaterThan(2000);
  });

  it('P5.2 — não lança exceção para qualquer combinação razoável', () => {
    expect(() =>
      buildPerformancePrompt({ ...baseInput, doctorSpecialty: 'qualquer string aqui', doctorName: 'X' }),
    ).not.toThrow();
    expect(() => buildPerformancePrompt({ ...baseInput, doctorSpecialty: undefined })).not.toThrow();
    expect(() => buildPerformancePrompt({ ...baseInput, doctorSpecialty: null })).not.toThrow();
  });

  it('P5.3 — comportamento idêntico para "" e null em doctorSpecialty', () => {
    const promptA = buildPerformancePrompt({ ...baseInput, doctorSpecialty: '' });
    const promptB = buildPerformancePrompt({ ...baseInput, doctorSpecialty: null });
    expect(promptA).toEqual(promptB);
  });
});
