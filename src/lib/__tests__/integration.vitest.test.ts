import { describe, it, expect } from 'vitest';
import { buildPrompt as buildBriefingSpinPrompt } from '../briefing-spin-service';
import { buildPerformancePrompt } from '../performance-analysis-service';
import { resolveSpecialty, SPECIALTIES, type SpecialtyId } from '../specialty-context';

/**
 * Smoke test de integração — matriz de especialidades × cenários reais.
 *
 * Garante que, para QUALQUER especialidade do catálogo combinada com
 * inputs realistas dos casos de uso (briefing pré-consulta e análise de
 * venda perdida/realizada):
 *
 * - Nenhum prompt lança exceção
 * - Nenhum placeholder Mustache vaza para a IA
 * - O bloco de contexto da especialidade está corretamente injetado
 * - O comportamento de fallback (estética) é determinístico
 */

const ALL_SPECIALTIES: SpecialtyId[] = Object.keys(SPECIALTIES) as SpecialtyId[];

const realisticPatientCases = [
  {
    patientName: 'Maria Santos',
    patientConcern: 'Linhas de expressão e flacidez no rosto, evento social em 2 meses',
  },
  {
    patientName: 'Pedro Manoel',
    patientConcern: 'Cansaço crônico, ganho de peso, qualidade de vida',
  },
  {
    patientName: 'Ana Beatriz',
    patientConcern: 'Dor lombar há 6 meses, dificuldade para dormir',
  },
  {
    patientName: 'João Carlos',
    patientConcern: 'Ansiedade e insônia, alta carga no trabalho',
  },
];

describe('Smoke integração — briefing-spin com TODAS as especialidades × casos reais', () => {
  for (const specialtyId of ALL_SPECIALTIES) {
    const entry = SPECIALTIES[specialtyId];
    for (const patient of realisticPatientCases) {
      it(`I1 — ${entry.label} × "${patient.patientConcern.substring(0, 30)}..." gera prompt válido`, () => {
        const prompt = buildBriefingSpinPrompt({
          patientName: patient.patientName,
          patientConcern: patient.patientConcern,
          doctorSpecialty: entry.label,
        });

        // Smoke checks
        expect(prompt).toBeTruthy();
        expect(prompt.length).toBeGreaterThan(1000);
        expect(prompt).not.toMatch(/\{\{[a-zA-Z_]+\}\}/);
        expect(prompt).toContain(patient.patientName);
        expect(prompt).toContain(entry.label);
      });
    }
  }
});

describe('Smoke integração — performance-analysis com TODAS as especialidades × outcomes', () => {
  const outcomes = ['Venda Realizada', 'Venda Perdida'] as const;

  for (const specialtyId of ALL_SPECIALTIES) {
    const entry = SPECIALTIES[specialtyId];
    for (const outcome of outcomes) {
      it(`I2 — ${entry.label} × ${outcome} gera prompt válido`, () => {
        const prompt = buildPerformancePrompt({
          patientName: 'Paciente Teste',
          outcome,
          transcript: 'Transcrição fictícia de teste de integração',
          doctorName: 'Dr. Teste',
          doctorSpecialty: entry.label,
        });

        expect(prompt).toBeTruthy();
        expect(prompt.length).toBeGreaterThan(2000);
        expect(prompt).not.toMatch(/\{\{[a-zA-Z_]+\}\}/);
        expect(prompt).toContain('Paciente Teste');
        expect(prompt).toContain('Dr. Teste');
        expect(prompt).toContain(outcome);
        expect(prompt).toContain(entry.label);
      });
    }
  }
});

describe('Smoke — anti-viés estético em especialidades clínicas', () => {
  const clinicalSpecialties: SpecialtyId[] = [
    'nutrologia',
    'ginecologia',
    'endocrinologia',
    'ortopedia',
    'cardiologia',
    'psiquiatria',
    'urologia',
    'pediatria',
    'clinica_geral',
    'medicina_esporte',
  ];

  for (const id of clinicalSpecialties) {
    const entry = SPECIALTIES[id];

    it(`I3.A — briefing-spin para ${entry.label} NÃO descreve a especialidade como estética`, () => {
      const prompt = buildBriefingSpinPrompt({
        patientName: 'Test',
        patientConcern: 'Test',
        doctorSpecialty: entry.label,
      });

      // O domain name desta especialidade NÃO pode mencionar estética
      expect(entry.promptContext.domainName.toLowerCase()).not.toContain('estética');

      // Os procedimentos típicos da especialidade não devem incluir os clássicos estéticos
      expect(entry.promptContext.typicalProcedures.toLowerCase()).not.toContain('toxina botulínica');
      expect(entry.promptContext.typicalProcedures.toLowerCase()).not.toContain('preenchimento');
      expect(entry.promptContext.typicalProcedures.toLowerCase()).not.toContain('harmonização');

      // O bloco de contexto deve estar presente no prompt (case-insensitive)
      expect(prompt.toLowerCase()).toContain(entry.promptContext.domainName.toLowerCase());
    });

    it(`I3.B — performance-analysis para ${entry.label} afirma metodologia universal`, () => {
      const prompt = buildPerformancePrompt({
        patientName: 'Test',
        outcome: 'Venda Perdida',
        transcript: 'Test',
        doctorSpecialty: entry.label,
      });

      // A metodologia avaliada é universal — IA não deve penalizar táticas comerciais
      // por causa da especialidade ser não-estética.
      expect(prompt).toMatch(/REGRA UNIVERSAL/i);
      expect(prompt).toMatch(/NÃO baixe a nota/i);
    });
  }
});

describe('Smoke — consistência entre os dois services', () => {
  it('I4.1 — mesma especialidade → label idêntica em ambos os prompts', () => {
    const briefing = buildBriefingSpinPrompt({
      patientName: 'X',
      patientConcern: 'Y',
      doctorSpecialty: 'Nutrologia',
    });
    const performance = buildPerformancePrompt({
      patientName: 'X',
      outcome: 'Venda Perdida',
      transcript: 'Y',
      doctorSpecialty: 'Nutrologia',
    });

    // Ambos resolvem para o mesmo label
    expect(briefing).toContain('Nutrologia');
    expect(performance).toContain('Nutrologia');

    // Ambos afirmam metodologia universal e instrução anti-punição
    expect(briefing).toMatch(/REGRA UNIVERSAL/i);
    expect(performance).toMatch(/REGRA UNIVERSAL/i);
    expect(briefing).toMatch(/NÃO baixe a nota/i);
    expect(performance).toMatch(/NÃO baixe a nota/i);
  });

  it('I4.2 — resolveSpecialty é a fonte única — mesma chave deve resolver pra mesma entry', () => {
    const inputs = ['Nutrologia', 'nutrologia', 'NUTROLOGIA', 'Nutrólogo', 'Nutrologia Funcional'];
    const resolved = inputs.map((i) => resolveSpecialty(i).id);
    expect(new Set(resolved).size).toBe(1);
    expect(resolved[0]).toBe('nutrologia');
  });
});

describe('Smoke — retrocompatibilidade total (cenário "médico não preencheu")', () => {
  it('I5.1 — briefing-spin sem especialidade idêntico a com "Medicina Estética"', () => {
    const sem = buildBriefingSpinPrompt({ patientName: 'X', patientConcern: 'Y' });
    const com = buildBriefingSpinPrompt({
      patientName: 'X',
      patientConcern: 'Y',
      doctorSpecialty: 'Medicina Estética',
    });
    expect(sem).toEqual(com);
  });

  it('I5.2 — performance-analysis sem especialidade idêntico a com "Medicina Estética"', () => {
    const sem = buildPerformancePrompt({
      patientName: 'X',
      outcome: 'Venda Perdida',
      transcript: 'Y',
    });
    const com = buildPerformancePrompt({
      patientName: 'X',
      outcome: 'Venda Perdida',
      transcript: 'Y',
      doctorSpecialty: 'Medicina Estética',
    });
    expect(sem).toEqual(com);
  });
});
