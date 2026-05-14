import { describe, it, expect } from 'vitest';
import {
  resolveSpecialty,
  buildSpecialtyContextBlock,
  getSpecialtyDomainName,
  SPECIALTIES,
} from '../specialty-context';

describe('resolveSpecialty', () => {
  it('T1.1 — resolve nome canônico exato', () => {
    expect(resolveSpecialty('Nutrologia').id).toBe('nutrologia');
  });

  it('T1.2 — resolve com case diferente', () => {
    expect(resolveSpecialty('NUTROLOGIA').id).toBe('nutrologia');
    expect(resolveSpecialty('nutrologia').id).toBe('nutrologia');
  });

  it('T1.3 — resolve por sinônimo', () => {
    expect(resolveSpecialty('nutrólogo').id).toBe('nutrologia');
    expect(resolveSpecialty('nutrologa').id).toBe('nutrologia');
    expect(resolveSpecialty('Dermatologista').id).toBe('dermatologia');
    expect(resolveSpecialty('gineco').id).toBe('ginecologia');
  });

  it('T1.4 — resolve com acentuação inconsistente e palavras compostas', () => {
    expect(resolveSpecialty('Nutrologia Funcional').id).toBe('nutrologia');
    expect(resolveSpecialty('Ginecologia e Obstetrícia').id).toBe('ginecologia');
    expect(resolveSpecialty('clinico geral').id).toBe('clinica_geral');
    expect(resolveSpecialty('Clínico Geral').id).toBe('clinica_geral');
  });

  it('T1.5 — string vazia → fallback estética (preserva legado)', () => {
    expect(resolveSpecialty('').id).toBe('estetica');
    expect(resolveSpecialty('   ').id).toBe('estetica');
  });

  it('T1.6 — null/undefined → fallback estética', () => {
    expect(resolveSpecialty(null).id).toBe('estetica');
    expect(resolveSpecialty(undefined).id).toBe('estetica');
  });

  it('T1.7 — texto não reconhecido → "outra" (genérico, sem viés estético)', () => {
    expect(resolveSpecialty('Astrologia Médica').id).toBe('outra');
    expect(resolveSpecialty('xyz123').id).toBe('outra');
  });

  it('T1.bonus — não confunde dermatologia com estética', () => {
    expect(resolveSpecialty('Dermatologia').id).toBe('dermatologia');
    expect(resolveSpecialty('Dermato').id).toBe('dermatologia');
  });

  it('T1.bonus2 — psiquiatria, urologia, cardiologia resolvem corretamente', () => {
    expect(resolveSpecialty('Psiquiatra').id).toBe('psiquiatria');
    expect(resolveSpecialty('Urologista').id).toBe('urologia');
    expect(resolveSpecialty('cardio').id).toBe('cardiologia');
  });
});

describe('buildSpecialtyContextBlock', () => {
  it('T1.8 — bloco para nutrologia contém o label correto', () => {
    const block = buildSpecialtyContextBlock('Nutrologia');
    expect(block).toContain('Nutrologia');
  });

  it('T1.9 — bloco para nutrologia NÃO contém viés estético', () => {
    const block = buildSpecialtyContextBlock('Nutrologia');
    // Comparação case-insensitive porque o label vem capitalizado.
    expect(block.toLowerCase()).toContain('nutrologia');
    expect(block).toContain('metabólica');
    expect(block).toContain('plano terapêutico de médio/longo prazo');
    // Não pode mencionar procedimentos estéticos típicos como característica da especialidade
    expect(block.toLowerCase()).not.toContain('toxina botulínica');
    expect(block.toLowerCase()).not.toContain('preenchimento');
    // Deve conter o aviso explícito anti-viés
    expect(block).toMatch(/NÃO assuma que a consulta é estética/i);
  });

  it('T1.10 — bloco para estetica contém terminologia estética', () => {
    const block = buildSpecialtyContextBlock('Medicina Estética');
    expect(block.toLowerCase()).toContain('estética');
    expect(block.toLowerCase()).toContain('toxina botulínica');
  });

  it('T1.bonus3 — bloco para psiquiatria adverte contra venda agressiva', () => {
    const block = buildSpecialtyContextBlock('Psiquiatria');
    expect(block).toMatch(/relação terapêutica/i);
  });

  it('T1.bonus4 — bloco para "outra" instrui IA a não assumir nenhum viés', () => {
    const block = buildSpecialtyContextBlock('Astrologia Médica');
    expect(block).toMatch(/NÃO assuma viés estético/i);
  });
});

describe('catálogo SPECIALTIES — invariantes estruturais', () => {
  it('T1.11 — todos os ids são únicos', () => {
    const ids = Object.values(SPECIALTIES).map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('T1.11b — chave do objeto bate com o id da entry', () => {
    for (const [key, entry] of Object.entries(SPECIALTIES)) {
      expect(entry.id).toBe(key);
    }
  });

  it('T1.12 — toda entry tem todos os campos obrigatórios preenchidos', () => {
    for (const entry of Object.values(SPECIALTIES)) {
      expect(entry.id).toBeTruthy();
      expect(entry.label).toBeTruthy();
      expect(entry.synonyms).toBeInstanceOf(Array);
      expect(entry.promptContext.domainName).toBeTruthy();
      expect(entry.promptContext.typicalProcedures).toBeTruthy();
      expect(entry.promptContext.typicalPainPoints).toBeTruthy();
      expect(entry.promptContext.consultationFocus).toBeTruthy();
    }
  });

  it('T1.12b — toda entry (exceto "outra") tem pelo menos 2 sinônimos', () => {
    for (const entry of Object.values(SPECIALTIES)) {
      if (entry.id === 'outra') continue;
      expect(entry.synonyms.length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('getSpecialtyDomainName', () => {
  it('retorna domainName resolvido', () => {
    expect(getSpecialtyDomainName('Nutrologia')).toBe('nutrologia');
    expect(getSpecialtyDomainName('Dermatologia')).toBe('dermatologia clínica e estética');
    expect(getSpecialtyDomainName('')).toBe('medicina estética');
    expect(getSpecialtyDomainName('xyz')).toBe('medicina (especialidade geral)');
  });
});
