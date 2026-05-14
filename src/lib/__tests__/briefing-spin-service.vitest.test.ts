import { describe, it, expect } from 'vitest';
import { buildPrompt } from '../briefing-spin-service';

/**
 * Testes da função pura `buildPrompt` do serviço de briefing SPIN.
 *
 * Cobertura:
 * - Retrocompatibilidade (sem doctorSpecialty → fallback estética)
 * - Adaptação por especialidade (nutrologia, ginecologia, etc.)
 * - Preservação do schema JSON esperado pela IA (não pode quebrar a UI)
 * - Interpolação do nome do paciente
 * - Limites razoáveis de tamanho do prompt
 */

const baseInput = {
  patientName: 'Maria Souza',
  patientConcern: 'queixa principal teste',
};

describe('buildPrompt — Retrocompatibilidade (fallback estética)', () => {
  it('B1.1 — sem doctorSpecialty, usa fallback "Medicina Estética"', () => {
    const prompt = buildPrompt(baseInput);
    expect(prompt).toContain('Medicina Estética');
    expect(prompt).toContain('toxina botulínica');
  });

  it('B1.2 — doctorSpecialty=null usa fallback estética', () => {
    const prompt = buildPrompt({ ...baseInput, doctorSpecialty: null });
    expect(prompt).toContain('Medicina Estética');
  });

  it('B1.3 — doctorSpecialty="" usa fallback estética', () => {
    const prompt = buildPrompt({ ...baseInput, doctorSpecialty: '' });
    expect(prompt).toContain('Medicina Estética');
  });

  it('B1.4 — doctorSpecialty="Medicina Estética" idêntico ao fallback', () => {
    const promptA = buildPrompt(baseInput);
    const promptB = buildPrompt({ ...baseInput, doctorSpecialty: 'Medicina Estética' });
    expect(promptA).toEqual(promptB);
  });
});

describe('buildPrompt — Adaptação por especialidade', () => {
  it('B2.1 — Nutrologia injeta bloco de nutrologia (sem viés estético)', () => {
    const prompt = buildPrompt({ ...baseInput, doctorSpecialty: 'Nutrologia' });
    expect(prompt).toContain('Nutrologia');
    expect(prompt).toContain('metabólica');
    expect(prompt).toContain('plano terapêutico de médio/longo prazo');
    expect(prompt).toMatch(/REGRA UNIVERSAL/i);
    expect(prompt).toMatch(/vocabul[áa]rio/i);
  });

  it('B2.2 — Ginecologia injeta bloco de ginecologia', () => {
    const prompt = buildPrompt({ ...baseInput, doctorSpecialty: 'Ginecologia' });
    expect(prompt).toContain('Ginecologia');
    expect(prompt).toMatch(/TPM|menstruais|climatério/);
  });

  it('B2.3 — Psiquiatria adapta tom para vínculo terapêutico', () => {
    const prompt = buildPrompt({ ...baseInput, doctorSpecialty: 'Psiquiatria' });
    expect(prompt).toContain('Psiquiatria');
    expect(prompt).toMatch(/v[íi]nculo terap[êe]utico|alian[çc]a terap[êe]utica/i);
  });

  it('B2.4 — Pediatria adapta tom para acolhimento dos pais', () => {
    const prompt = buildPrompt({ ...baseInput, doctorSpecialty: 'Pediatria' });
    expect(prompt).toContain('Pediatria');
    expect(prompt).toMatch(/pais buscam confiança/i);
  });

  it('B2.5 — Especialidade não-reconhecida → "outra" afirma metodologia universal', () => {
    const prompt = buildPrompt({ ...baseInput, doctorSpecialty: 'Especialidade Inventada XYZ' });
    expect(prompt).toContain('Outra especialidade médica');
    expect(prompt).toMatch(/REGRA UNIVERSAL/i);
  });

  it('B2.6 — sinônimo case-insensitive também funciona', () => {
    const promptA = buildPrompt({ ...baseInput, doctorSpecialty: 'Nutrologia' });
    const promptB = buildPrompt({ ...baseInput, doctorSpecialty: 'nutrólogo' });
    const promptC = buildPrompt({ ...baseInput, doctorSpecialty: 'NUTROLOGIA' });
    // Todos devem resolver para o mesmo bloco de contexto de Nutrologia
    expect(promptA).toContain('Nutrologia');
    expect(promptB).toContain('Nutrologia');
    expect(promptC).toContain('Nutrologia');
  });
});

describe('buildPrompt — Schema JSON preservado (regressão crítica)', () => {
  it('B3.1 — prompt continua exigindo o schema JSON com chaves obrigatórias', () => {
    const prompt = buildPrompt({ ...baseInput, doctorSpecialty: 'Nutrologia' });
    // Chaves que a UI consome do JSON retornado pela IA
    const requiredJsonKeys = [
      'pacienteNome',
      'perfilComportamental',
      'resumoExecutivo',
      'medos',
      'analisePerfilDetalhada',
      'fases',
      'etapas',
    ];
    for (const key of requiredJsonKeys) {
      expect(prompt).toContain(key);
    }
  });

  it('B3.2 — todas as 4 fases continuam mencionadas', () => {
    const prompt = buildPrompt({ ...baseInput, doctorSpecialty: 'Nutrologia' });
    expect(prompt).toContain('CONEXÃO INICIAL');
    expect(prompt).toContain('MAPEAMENTO EMOCIONAL');
    expect(prompt).toContain('DIRECIONAMENTO EDUCATIVO');
    expect(prompt).toContain('NEGOCIAÇÃO E FECHAMENTO');
  });

  it('B3.3 — todas as 15 etapas continuam numeradas', () => {
    const prompt = buildPrompt({ ...baseInput, doctorSpecialty: 'Nutrologia' });
    for (let i = 1; i <= 15; i++) {
      expect(prompt).toContain(`Etapa ${i}:`);
    }
  });
});

describe('buildPrompt — Interpolação do paciente', () => {
  it('B4.1 — nome do paciente aparece múltiplas vezes', () => {
    const prompt = buildPrompt({ ...baseInput, patientName: 'João Silva' });
    const occurrences = (prompt.match(/João Silva/g) || []).length;
    expect(occurrences).toBeGreaterThanOrEqual(5);
  });

  it('B4.2 — queixa do paciente aparece interpolada', () => {
    const prompt = buildPrompt({ ...baseInput, patientConcern: 'queixa exclusiva XYZ123' });
    expect(prompt).toContain('queixa exclusiva XYZ123');
  });

  it('B4.3 — idade opcional não causa falha', () => {
    expect(() => buildPrompt({ ...baseInput, patientAge: 42 })).not.toThrow();
    expect(() => buildPrompt({ ...baseInput })).not.toThrow();
  });
});

describe('buildPrompt — Sanidade', () => {
  it('B5.1 — prompt nunca é vazio', () => {
    expect(buildPrompt(baseInput).length).toBeGreaterThan(1000);
  });

  it('B5.2 — prompt nunca tem placeholders {{...}} vazados', () => {
    const variants = [
      buildPrompt(baseInput),
      buildPrompt({ ...baseInput, doctorSpecialty: 'Nutrologia' }),
      buildPrompt({ ...baseInput, doctorSpecialty: 'XYZ' }),
    ];
    for (const p of variants) {
      // Apenas placeholders Mustache (não comentários markdown)
      expect(p).not.toMatch(/\{\{[a-zA-Z_]+\}\}/);
    }
  });

  it('B5.3 — prompt tem tamanho razoável (<60KB)', () => {
    const prompt = buildPrompt({ ...baseInput, doctorSpecialty: 'Nutrologia' });
    expect(prompt.length).toBeLessThan(60000);
  });
});
