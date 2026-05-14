// AUTO-SYNC: este arquivo deve ser idêntico em conteúdo a src/lib/specialty-context.ts
// Mantenha os dois em sincronia ao adicionar novas especialidades.

/**
 * Specialty Context — Fonte única do catálogo de especialidades médicas
 *
 * Resolve a string livre `profiles.specialty` para um id canônico e gera
 * um bloco de contexto pronto para injetar nos prompts da IA, fazendo com
 * que análises e briefings sejam adaptados à especialidade do médico em
 * vez de assumir "medicina estética" para todos.
 *
 * Fallback: especialidade vazia/null/não reconhecida → 'estetica' (preserva
 * o comportamento legado).
 */

export type SpecialtyId =
  | 'estetica'
  | 'dermatologia'
  | 'nutrologia'
  | 'ginecologia'
  | 'endocrinologia'
  | 'ortopedia'
  | 'cardiologia'
  | 'psiquiatria'
  | 'urologia'
  | 'pediatria'
  | 'clinica_geral'
  | 'medicina_esporte'
  | 'outra';

export interface SpecialtyPromptContext {
  domainName: string;
  typicalProcedures: string;
  typicalPainPoints: string;
  consultationFocus: string;
}

export interface SpecialtyEntry {
  id: SpecialtyId;
  label: string;
  synonyms: string[];
  promptContext: SpecialtyPromptContext;
}

export const SPECIALTIES: Record<SpecialtyId, SpecialtyEntry> = {
  estetica: {
    id: 'estetica',
    label: 'Medicina Estética',
    synonyms: [
      'estetica',
      'estética',
      'medicina estetica',
      'medicina estética',
      'medico esteta',
      'médico esteta',
      'dermato esteta',
      'esteta',
      'harmonizacao orofacial',
      'harmonização orofacial',
      'hof',
    ],
    promptContext: {
      domainName: 'medicina estética',
      typicalProcedures:
        'toxina botulínica, preenchimentos com ácido hialurônico, bioestimuladores de colágeno, fios de PDO, peelings, lasers, harmonização facial e corporal',
      typicalPainPoints:
        'envelhecimento facial, rugas, flacidez, manchas, perda de volume, gordura localizada, autoestima e aparência',
      consultationFocus:
        'avaliação visual estética + venda consultiva de protocolo personalizado, com ancoragem emocional e fechamento por etapas',
    },
  },

  dermatologia: {
    id: 'dermatologia',
    label: 'Dermatologia',
    synonyms: [
      'dermatologia',
      'dermatologista',
      'dermato',
      'dermatologia clinica',
      'dermatologia clínica',
    ],
    promptContext: {
      domainName: 'dermatologia clínica e estética',
      typicalProcedures:
        'avaliação dermatoscópica, tratamento de acne, rosácea, melasma, dermatites, mapeamento de nevos, procedimentos estéticos (toxina, preenchedor, laser) e prevenção oncológica',
      typicalPainPoints:
        'acne, manchas, queda de cabelo, lesões suspeitas, sensibilidade da pele, envelhecimento cutâneo',
      consultationFocus:
        'diagnóstico dermatológico + plano terapêutico (medicamentoso e/ou procedimental) com educação sobre cuidados diários',
    },
  },

  nutrologia: {
    id: 'nutrologia',
    label: 'Nutrologia',
    synonyms: [
      'nutrologia',
      'nutrologo',
      'nutrólogo',
      'nutróloga',
      'nutrologa',
      'nutrologia funcional',
      'nutrologia esportiva',
      'nutro',
    ],
    promptContext: {
      domainName: 'nutrologia',
      typicalProcedures:
        'anamnese metabólica e alimentar, avaliação de composição corporal, exames laboratoriais (perfil hormonal, vitaminas, minerais), prescrição nutricional, suplementação, modulação intestinal e, quando indicado, terapia medicamentosa para obesidade',
      typicalPainPoints:
        'obesidade, sobrepeso, fadiga crônica, baixa imunidade, desequilíbrio hormonal, problemas intestinais, qualidade de vida, performance e longevidade',
      consultationFocus:
        'anamnese aprofundada + plano terapêutico de médio/longo prazo com acompanhamento contínuo. NÃO é procedimento estético pontual: o produto é o tratamento e o acompanhamento.',
    },
  },

  ginecologia: {
    id: 'ginecologia',
    label: 'Ginecologia',
    synonyms: [
      'ginecologia',
      'ginecologista',
      'gineco',
      'ginecologia e obstetricia',
      'ginecologia e obstetrícia',
      'obstetricia',
      'obstetrícia',
    ],
    promptContext: {
      domainName: 'ginecologia',
      typicalProcedures:
        'exame ginecológico, ultrassom, colposcopia, prescrição contraceptiva, reposição hormonal, acompanhamento de gestação, procedimentos ginecológicos íntimos (quando aplicável)',
      typicalPainPoints:
        'TPM, alterações menstruais, climatério, contracepção, infertilidade, saúde íntima, dor pélvica, planejamento familiar',
      consultationFocus:
        'escuta clínica + investigação + plano terapêutico (medicamentoso, hormonal ou procedimental) com construção de vínculo de longo prazo',
    },
  },

  endocrinologia: {
    id: 'endocrinologia',
    label: 'Endocrinologia',
    synonyms: [
      'endocrinologia',
      'endocrinologista',
      'endocrino',
      'endócrino',
    ],
    promptContext: {
      domainName: 'endocrinologia',
      typicalProcedures:
        'avaliação de eixos hormonais, exames laboratoriais, manejo de diabetes, tireoide, obesidade, reposição hormonal e acompanhamento metabólico',
      typicalPainPoints:
        'ganho de peso, alterações de glicemia, problemas de tireoide, fadiga, alterações de libido, irregularidades menstruais ligadas a hormônios',
      consultationFocus:
        'investigação laboratorial + ajuste terapêutico contínuo com retornos periódicos',
    },
  },

  ortopedia: {
    id: 'ortopedia',
    label: 'Ortopedia',
    synonyms: [
      'ortopedia',
      'ortopedista',
      'orto',
      'ortopedia e traumatologia',
      'traumatologia',
    ],
    promptContext: {
      domainName: 'ortopedia',
      typicalProcedures:
        'avaliação musculoesquelética, exames de imagem (RX, RM), infiltrações, prescrição de fisioterapia, indicação cirúrgica quando necessária',
      typicalPainPoints:
        'dor lombar, dor cervical, lesões esportivas, artrose, tendinites, limitação de movimento, recuperação pós-operatória',
      consultationFocus:
        'exame físico + diagnóstico funcional + plano conservador ou cirúrgico, com retornos para acompanhamento da evolução',
    },
  },

  cardiologia: {
    id: 'cardiologia',
    label: 'Cardiologia',
    synonyms: ['cardiologia', 'cardiologista', 'cardio'],
    promptContext: {
      domainName: 'cardiologia',
      typicalProcedures:
        'avaliação clínica cardiovascular, eletrocardiograma, ecocardiograma, teste ergométrico, MAPA, Holter, ajuste de anti-hipertensivos e prevenção primária/secundária',
      typicalPainPoints:
        'hipertensão, colesterol elevado, dor torácica, arritmias, risco cardiovascular, fadiga aos esforços, histórico familiar',
      consultationFocus:
        'estratificação de risco + plano terapêutico medicamentoso e de estilo de vida com acompanhamento longitudinal',
    },
  },

  psiquiatria: {
    id: 'psiquiatria',
    label: 'Psiquiatria',
    synonyms: ['psiquiatria', 'psiquiatra', 'psiq'],
    promptContext: {
      domainName: 'psiquiatria',
      typicalProcedures:
        'entrevista psiquiátrica, avaliação de sintomas, diagnóstico nosológico, psicofarmacologia, acompanhamento contínuo',
      typicalPainPoints:
        'ansiedade, depressão, insônia, transtornos de humor, burnout, dependências, dificuldades de relacionamento',
      consultationFocus:
        'escuta cuidadosa + diagnóstico psiquiátrico + plano terapêutico (medicamentoso e/ou psicoterápico). O vínculo terapêutico é central nesta especialidade: nos scripts de correção, use tom acolhedor e foque na construção de aliança terapêutica de longo prazo. Adapte técnicas de ancoragem e fechamento para essa linguagem de vínculo, sem perder a estrutura das etapas.',
    },
  },

  urologia: {
    id: 'urologia',
    label: 'Urologia',
    synonyms: ['urologia', 'urologista', 'uro'],
    promptContext: {
      domainName: 'urologia',
      typicalProcedures:
        'avaliação urológica, exames de imagem, PSA, tratamentos para disfunção erétil, infecções urinárias, cálculos, próstata, vasectomia',
      typicalPainPoints:
        'disfunção erétil, sintomas urinários, infertilidade masculina, prevenção de câncer de próstata, qualidade de vida sexual',
      consultationFocus:
        'investigação clínica + plano terapêutico medicamentoso, procedimental ou cirúrgico, com tom respeitoso à intimidade do paciente',
    },
  },

  pediatria: {
    id: 'pediatria',
    label: 'Pediatria',
    synonyms: ['pediatria', 'pediatra', 'pedia'],
    promptContext: {
      domainName: 'pediatria',
      typicalProcedures:
        'avaliação clínica infantil, acompanhamento de crescimento e desenvolvimento, vacinação, orientação aos pais, manejo de doenças agudas',
      typicalPainPoints:
        'alimentação, sono, alergias, infecções recorrentes, marcos do desenvolvimento, dúvidas dos pais',
      consultationFocus:
        'consulta centrada na família (pais + criança), com educação, acolhimento e construção de vínculo de longo prazo. Os pais buscam confiança e segurança. Nos scripts de correção, prefira tom educativo e empático ao redigir ancoragem, apresentação de protocolo e fechamento — a estrutura das etapas permanece a mesma, só o tom é adaptado.',
    },
  },

  clinica_geral: {
    id: 'clinica_geral',
    label: 'Clínica Médica / Medicina de Família',
    synonyms: [
      'clinica geral',
      'clínica geral',
      'clinico geral',
      'clínico geral',
      'clinica medica',
      'clínica médica',
      'medicina interna',
      'medicina de familia',
      'medicina de família',
    ],
    promptContext: {
      domainName: 'clínica médica / medicina de família',
      typicalProcedures:
        'anamnese ampla, exame físico geral, solicitação de exames, manejo de comorbidades, encaminhamentos a especialistas, acompanhamento integral',
      typicalPainPoints:
        'cansaço, dores difusas, múltiplas comorbidades, prevenção, cuidado integral, busca por médico de referência',
      consultationFocus:
        'visão integral do paciente + coordenação de cuidado + vínculo longitudinal',
    },
  },

  medicina_esporte: {
    id: 'medicina_esporte',
    label: 'Medicina do Esporte',
    synonyms: [
      'medicina do esporte',
      'medicina esportiva',
      'medico do esporte',
      'médico do esporte',
    ],
    promptContext: {
      domainName: 'medicina do esporte',
      typicalProcedures:
        'avaliação física e cardiovascular pré-atividade, prevenção de lesões, manejo de lesões esportivas, prescrição de atividade física, suporte nutricional e farmacológico (quando indicado)',
      typicalPainPoints:
        'lesões esportivas, performance, recuperação, retorno ao esporte, prevenção, condicionamento',
      consultationFocus:
        'avaliação funcional + plano de retorno/performance, com foco em objetivos atléticos e qualidade de vida',
    },
  },

  outra: {
    id: 'outra',
    label: 'Outra especialidade médica',
    synonyms: ['*'],
    promptContext: {
      domainName: 'medicina (especialidade geral)',
      typicalProcedures:
        'avaliação clínica, exame físico, solicitação de exames complementares, plano terapêutico conforme a especialidade médica do profissional',
      typicalPainPoints:
        'queixas clínicas variadas conforme a especialidade do médico',
      consultationFocus:
        'consulta médica centrada na queixa do paciente, com investigação e plano terapêutico adequados à especialidade do profissional. O vocabulário nos scripts de correção deve ser inferido do conteúdo da transcrição (procedimentos, exames e termos que o médico já usou), sem assumir nenhuma especialidade específica de antemão.',
    },
  },
};

/**
 * Normaliza string removendo acentos, caixa e pontuação para comparação
 * fuzzy contra os sinônimos do catálogo.
 */
function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Resolve uma string livre (vinda de `profiles.specialty`) para um id
 * canônico do catálogo. Faz match case-insensitive contra label e sinônimos.
 *
 * Regras de fallback (em ordem):
 * 1. Vazio/null/undefined → 'estetica' (preserva comportamento legado)
 * 2. Casa com label ou sinônimo → id correspondente
 * 3. Não casa com nada → 'outra' (genérico médico, sem viés estético)
 */
export function resolveSpecialty(raw: string | null | undefined): SpecialtyEntry {
  if (!raw || !raw.trim()) {
    return SPECIALTIES.estetica;
  }

  const needle = normalize(raw);

  for (const entry of Object.values(SPECIALTIES)) {
    if (entry.id === 'outra') continue;

    if (normalize(entry.label) === needle) return entry;

    for (const syn of entry.synonyms) {
      const synNorm = normalize(syn);
      if (synNorm === needle) return entry;
      if (synNorm.length >= 4 && needle.includes(synNorm)) return entry;
    }
  }

  return SPECIALTIES.outra;
}

/**
 * Gera o bloco de texto que vai dentro do prompt para contextualizar
 * a IA sobre a especialidade do médico.
 *
 * DESIGN — Bloco DESCRITIVO (não prescritivo):
 *
 * O bloco fornece CONTEXTO da especialidade para adaptar VOCABULÁRIO e
 * exemplos, mas afirma EXPLICITAMENTE que a METODOLOGIA de avaliação
 * (as 15 etapas, escala 0-10, regras "Seja GENEROSO") é UNIVERSAL e
 * INDEPENDENTE da especialidade.
 *
 * Por que isso importa: na versão anterior, o bloco continha instruções
 * proibitivas ("NUNCA recomende protocolo estético", "NÃO assuma X")
 * que a IA aplicava à AVALIAÇÃO em vez de só à EXECUÇÃO — penalizando
 * médicos não-estéticos por terem usado táticas comerciais legítimas
 * (apresentação de protocolo, ancoragem, fechamento). Esta versão
 * separa claramente "vocabulário (muda)" de "metodologia (não muda)".
 */
export function buildSpecialtyContextBlock(raw: string | null | undefined): string {
  const entry = resolveSpecialty(raw);
  const ctx = entry.promptContext;

  return `## CONTEXTO DA ESPECIALIDADE MÉDICA

Você está analisando uma consulta de **${entry.label}**.

Contexto desta especialidade (use APENAS para adaptar VOCABULÁRIO dos scripts e exemplos — NÃO para alterar critérios de pontuação):

- Procedimentos/intervenções típicos: ${ctx.typicalProcedures}
- Queixas comuns: ${ctx.typicalPainPoints}
- Foco da consulta: ${ctx.consultationFocus}

═══════════════════════════════════════════════════════════════════════════════
REGRA UNIVERSAL — A METODOLOGIA DE AVALIAÇÃO É A MESMA PARA TODAS AS ESPECIALIDADES
═══════════════════════════════════════════════════════════════════════════════

As 15 etapas da metodologia (Conexão, Investigação de Dores, Apresentação da Solução, Ancoragem de Valor, Fechamento etc.) se aplicam a TODAS as especialidades médicas que praticam consulta consultiva. A QUALIDADE da execução de cada etapa é o que está sendo avaliado — NÃO a especialidade do médico.

✅ O QUE MUDA entre especialidades:
   - O vocabulário usado nos scripts e exemplos
   - Os tipos de prova social apropriados (laboratoriais, fotográficos, depoimentos)
   - A linguagem usada para descrever resultados ("plano terapêutico" vs. "protocolo estético")

❌ O QUE NÃO MUDA:
   - Os critérios de pontuação (regra "Seja GENEROSO" continua valendo integralmente)
   - A estrutura das 15 etapas
   - A escala de notas 0-10
   - A regra de média mínima 5.0 para Venda Perdida

⚠️ INSTRUÇÃO CRÍTICA SOBRE PONTUAÇÃO:
NÃO baixe a nota de uma etapa porque o médico usou táticas comerciais (apresentação de protocolo, ancoragem de valor, técnica de fechamento, comprovação com casos antes/depois). Estas são táticas LEGÍTIMAS de venda consultiva em qualquer especialidade médica — incluindo ${entry.label}. Avalie a QUALIDADE da execução, NÃO a presença da tática em si.

Se o médico de ${entry.label} apresentou um protocolo, fez ancoragem ou usou técnica de fechamento de forma BEM EXECUTADA, dê nota ALTA. Se executou MAL, dê nota baixa — mas pelo motivo correto (má execução), não pela aderência ou não a um suposto "viés estético".

═══════════════════════════════════════════════════════════════════════════════
ADAPTAÇÃO DE VOCABULÁRIO NOS SCRIPTS DE CORREÇÃO
═══════════════════════════════════════════════════════════════════════════════

Quando você escrever scripts de correção ("o que deveria ter sido dito"):
- Use a terminologia adequada a ${entry.label}
- Substitua referências estéticas genéricas pela terminologia correta da especialidade
- Adapte os exemplos de prova social ao tipo apropriado para ${entry.label}

Mas mantenha a ESTRUTURA das técnicas (rapport, SPIN, ancoragem, fechamento) intacta — elas são universais.
`;
}

/**
 * Retorna apenas o `domainName` resolvido — útil para casos onde queremos
 * substituir apenas a expressão "medicina estética" sem injetar o bloco
 * completo.
 */
export function getSpecialtyDomainName(raw: string | null | undefined): string {
  return resolveSpecialty(raw).promptContext.domainName;
}
