// ============================================================================
// Testes unitários — adaptadores e helpers de gestao-service
// ============================================================================
// Foco: garantir que os adapters NUNCA propagam objetos brutos pro React
// (causa do bug "Objects are not valid as a React child") e que mapeiam
// corretamente as estruturas JSONB reais do banco para o formato dos viewers.
// ============================================================================

import { describe, it, expect } from 'vitest'
import {
  pick, asArray, toStringSafe, asArrayOfStrings, humanize, prettifyDiscLabel,
  adaptDISC, adaptSPIN, adaptPerformance, adaptProtocol, adaptSecretary,
} from '../gestao-service'

// ----------------------------------------------------------------------------
// HELPERS
// ----------------------------------------------------------------------------
describe('pick', () => {
  it('retorna o primeiro valor encontrado nas chaves', () => {
    expect(pick({ a: 1, b: 2 }, 'b', 'a')).toBe(2)
  })
  it('pula valores null/undefined', () => {
    expect(pick({ a: null, b: undefined, c: 'x' }, 'a', 'b', 'c')).toBe('x')
  })
  it('retorna undefined quando nada bate', () => {
    expect(pick({ a: 1 }, 'z')).toBeUndefined()
  })
  it('retorna undefined em objeto null/undefined', () => {
    expect(pick(null, 'a')).toBeUndefined()
    expect(pick(undefined, 'a')).toBeUndefined()
  })
})

describe('asArray', () => {
  it('retorna array como está', () => {
    expect(asArray([1, 2])).toEqual([1, 2])
  })
  it('envolve valor único em array', () => {
    expect(asArray('x')).toEqual(['x'])
  })
  it('null/undefined → []', () => {
    expect(asArray(null)).toEqual([])
    expect(asArray(undefined)).toEqual([])
  })
})

describe('toStringSafe', () => {
  it('passa string adiante', () => {
    expect(toStringSafe('oi')).toBe('oi')
  })
  it('converte number/boolean', () => {
    expect(toStringSafe(42)).toBe('42')
    expect(toStringSafe(true)).toBe('true')
  })
  it('null/undefined → string vazia', () => {
    expect(toStringSafe(null)).toBe('')
    expect(toStringSafe(undefined)).toBe('')
  })
  it('array → join com separador', () => {
    expect(toStringSafe(['a', 'b', 'c'])).toBe('a · b · c')
  })
  it('objeto com .text/.texto → string', () => {
    expect(toStringSafe({ text: 'olá' })).toBe('olá')
    expect(toStringSafe({ texto: 'oi' })).toBe('oi')
    expect(toStringSafe({ descricao: 'd' })).toBe('d')
    expect(toStringSafe({ summary: 's' })).toBe('s')
  })
  it('objeto sem chave conhecida → join dos values', () => {
    expect(toStringSafe({ a: 'x', b: 'y' })).toBe('x · y')
  })
  it('NUNCA retorna objeto bruto (regressão do bug React)', () => {
    const v = toStringSafe({ influente: 'a', motivacao: 'b', errosObjecoes: ['c'] })
    expect(typeof v).toBe('string')
    expect(v).not.toMatch(/\[object/)
  })
})

describe('asArrayOfStrings', () => {
  it('null/undefined → []', () => {
    expect(asArrayOfStrings(null)).toEqual([])
    expect(asArrayOfStrings(undefined)).toEqual([])
  })
  it('array de strings é preservado', () => {
    expect(asArrayOfStrings(['a', 'b'])).toEqual(['a', 'b'])
  })
  it('array de objetos é stringificado', () => {
    expect(asArrayOfStrings([{ text: 'x' }, { text: 'y' }])).toEqual(['x', 'y'])
  })
  it('objeto vira array de "Chave: valor"', () => {
    const out = asArrayOfStrings({ tipoA: 'a', tipoB: 'b' })
    expect(out).toContain('Tipo A: a')
    expect(out).toContain('Tipo B: b')
  })
  it('string → array com 1 item', () => {
    expect(asArrayOfStrings('x')).toEqual(['x'])
  })
})

describe('humanize', () => {
  it('camelCase → palavras', () => {
    expect(humanize('errosObjecoes')).toBe('Erros Objecoes')
    expect(humanize('palavrasGatilho')).toBe('Palavras Gatilho')
  })
  it('snake_case → palavras', () => {
    expect(humanize('perfil_comportamental')).toBe('Perfil comportamental')
  })
})

describe('prettifyDiscLabel', () => {
  it('normaliza INFLUENTE → Influente', () => {
    expect(prettifyDiscLabel('INFLUENTE')).toBe('Influente')
  })
  it('normaliza ESTAVEL (sem acento) → Estável', () => {
    expect(prettifyDiscLabel('ESTAVEL')).toBe('Estável')
  })
  it('normaliza ANALITICO → Analítico', () => {
    expect(prettifyDiscLabel('ANALITICO')).toBe('Analítico')
    expect(prettifyDiscLabel('CONFORME')).toBe('Analítico') // sinônimo
  })
  it('mantém Title Case quando não bate enum', () => {
    expect(prettifyDiscLabel('relacional')).toBe('Relacional')
  })
  it('null/undefined → null', () => {
    expect(prettifyDiscLabel(null)).toBeNull()
    expect(prettifyDiscLabel(undefined)).toBeNull()
  })
})

// ----------------------------------------------------------------------------
// adaptDISC — usa estrutura REAL do banco (mapping_data)
// ----------------------------------------------------------------------------
describe('adaptDISC', () => {
  const realMappingDataMariana = {
    perfilComportamental: {
      scores: { dominancia: 15, influencia: 50, conformidade: 10, estabilidade: 25 },
      descricao: 'Mariana demonstra um perfil predominantemente Influente.',
      comoSeComunicar: 'Use linguagem otimista.',
      perfilSecundario: 'ESTAVEL',
      perfilIdentificado: 'INFLUENTE',
      caracteristicasObservadas: ['Comunicativa', 'Otimista'],
    },
    resumoExecutivo: {
      visaoGeral: 'Mariana busca rejuvenescimento.',
      pontosAtencao: ['Preocupação com custo'],
      palavrasGatilho: ['Confiança', 'Naturalidade'],
      errosFatais: ['❌ Não ouvir', '❌ Excesso técnico'],
    },
    medosEObjecoes: {
      objecoesProvaveis: [
        { tipo: 'preco', objecao: 'Valor alto', respostaSugerida: 'Parcele', prevencao: 'Mostre benefícios' },
      ],
      medosIdentificados: [
        { medo: 'Resultados artificiais', baseadoEm: 'Receio de perder naturalidade' },
      ],
    },
    perguntasEstrategicas: [
      { pergunta: 'Como se sente?', momento: 'Início', objetivo: 'Rapport', tipoSPIN: 'situacao' },
    ],
    oportunidadesTratamento: [
      {
        protocolo: 'Rejuvenescimento Global',
        valorEstimado: 'R$ 20.000',
        motivacao: 'Recuperar autoconfiança',
        prioridade: 'principal',
        problemasRelacionados: ['Flacidez'],
      },
    ],
  }

  const row = {
    disc_profile: 'INFLUENTE',
    disc_profile_secondary: 'ESTAVEL',
    confidence_score: 87,
    mapping_data: realMappingDataMariana,
  }

  it('extrai perfil dominante normalizado', () => {
    const r = adaptDISC(row)
    expect(r.perfilDominante).toBe('Influente')
    expect(r.perfilSecundario).toBe('Estável')
  })

  it('mapeia dimensões DISC a partir de scores PT', () => {
    const r = adaptDISC(row)
    expect(r.dimensions).toEqual({ D: 15, I: 50, S: 25, C: 10 })
  })

  it('usa visaoGeral como resumo', () => {
    const r = adaptDISC(row)
    expect(r.resumo).toContain('rejuvenescimento')
  })

  it('estiloComunicacao usa comoSeComunicar', () => {
    const r = adaptDISC(row)
    expect(r.estiloComunicacao).toContain('otimista')
  })

  it('forças vêm de caracteristicasObservadas', () => {
    const r = adaptDISC(row)
    expect(r.forcas).toContain('Comunicativa')
  })

  it('desafios mesclam pontosAtencao + medos identificados', () => {
    const r = adaptDISC(row)
    expect(r.desafios.length).toBeGreaterThanOrEqual(2)
    expect(r.desafios.join(' ')).toContain('custo')
    expect(r.desafios.join(' ')).toContain('Resultados artificiais')
  })

  it('motivadores vêm de palavrasGatilho', () => {
    const r = adaptDISC(row)
    expect(r.motivadores).toEqual(expect.arrayContaining(['Confiança', 'Naturalidade']))
  })

  it('alertas vêm de errosFatais', () => {
    const r = adaptDISC(row)
    expect(r.alertas).toContain('❌ Não ouvir')
  })

  it('objeções têm titulo + descricao como STRING', () => {
    const r = adaptDISC(row)
    expect(r.objecoes[0].titulo).toBe('Valor alto')
    expect(typeof r.objecoes[0].descricao).toBe('string')
    expect(r.objecoes[0].descricao).toContain('Parcele')
  })

  it('estratégias incluem perguntas + oportunidades de tratamento', () => {
    const r = adaptDISC(row)
    expect(r.estrategiasVenda.length).toBeGreaterThanOrEqual(2)
    const titulos = r.estrategiasVenda.map(e => e.titulo).join(' ')
    expect(titulos).toContain('Como se sente?')
    expect(titulos).toContain('Rejuvenescimento')
  })

  it('lida com row vazia sem crash', () => {
    const r = adaptDISC({ disc_profile: null, mapping_data: null })
    expect(r.perfilDominante).toBe('Não identificado')
    expect(r.dimensions).toEqual({ D: 0, I: 0, S: 0, C: 0 })
    expect(r.forcas).toEqual([])
    expect(r.estrategiasVenda).toEqual([])
  })
})

// ----------------------------------------------------------------------------
// adaptSPIN — usa estrutura REAL com resumoExecutivo aninhado
// ----------------------------------------------------------------------------
describe('adaptSPIN', () => {
  const realSPINPedro = {
    pacienteNome: 'Pedro',
    perfilComportamental: 'Analítico',
    resumoExecutivo: {
      resumoExecutivo: 'Pedro sente-se cronicamente incomodado.',
      linhaExpressao: 'Dor crônica na coluna, esteatose hepática.',
      buscarDesejos: 'Alívio definitivo da dor, saúde metabólica.',
      motivacao: 'Histórico familiar de diabetes.',
      palavrasGatilho: ['solução definitiva', 'integral'],
      errosObjecoes: ['❌ Não apresentar dados', '❌ Minimizar frustração'],
    },
    medos: {
      medosIdentificados: [
        'Não encontrar solução',
        'Investir sem resultado',
        'Efeitos colaterais',
      ],
      perfilIdentificado: 'ANALÍTICO / DOMINANTE',
      estrategiaAbordagem: 'Estruturada e baseada em fatos.',
    },
    fases: [
      {
        titulo: 'CONEXÃO INICIAL',
        numero: 1,
        duracaoTotal: '0-10 minutos',
        etapas: [
          {
            titulo: 'BOAS-VINDAS',
            objetivo: 'Criar confiança',
            tomDeVoz: 'Acolhedor',
            scriptExato: 'Bom dia, Pedro!',
            dicaImportante: 'Direcione para o propósito',
            errosFatais: ['❌ Ser informal'],
          },
        ],
      },
    ],
  }

  it('extrai resumo do objeto-com-mesmo-nome aninhado', () => {
    const r = adaptSPIN(realSPINPedro)
    expect(r.resumoExecutivo).toContain('cronicamente incomodado')
    expect(typeof r.resumoExecutivo).toBe('string')
  })

  it('dor principal vem de linhaExpressao', () => {
    const r = adaptSPIN(realSPINPedro)
    expect(r.dorPrincipal).toContain('Dor crônica')
  })

  it('desejo/sonho vem de buscarDesejos', () => {
    const r = adaptSPIN(realSPINPedro)
    expect(r.desejoSonho).toContain('Alívio')
  })

  it('medos é array LIMPO de strings (sem misturar perfilIdentificado/estrategia)', () => {
    const r = adaptSPIN(realSPINPedro)
    expect(r.medos.length).toBe(3)
    expect(r.medos[0].medo).toBe('Não encontrar solução')
    expect(r.medos.find(m => m.medo.includes('ANALÍTICO'))).toBeUndefined()
    expect(r.medos.find(m => m.medo.includes('estratégia'))).toBeUndefined()
  })

  it('cada medo tem "intensidade" string (default "média")', () => {
    const r = adaptSPIN(realSPINPedro)
    r.medos.forEach(m => {
      expect(typeof m.intensidade).toBe('string')
      expect(m.intensidade).toBeTruthy()
    })
  })

  it('perfilComportamental é string', () => {
    const r = adaptSPIN(realSPINPedro)
    expect(typeof r.perfilComportamental).toBe('string')
    expect(r.perfilComportamental).toBe('Analítico')
  })

  it('fases mapeadas com falas (scriptExato) e recomendação (tom+dica)', () => {
    const r = adaptSPIN(realSPINPedro)
    expect(r.fases.length).toBe(1)
    expect(r.fases[0].nome).toBe('CONEXÃO INICIAL')
    expect(r.fases[0].falas[0].texto).toBe('Bom dia, Pedro!')
    expect(r.fases[0].falas[0].quem).toBe('médico')
    expect(r.fases[0].recomendacao).toContain('Acolhedor')
    expect(r.fases[0].insights.length).toBeGreaterThan(0)
  })

  it('robusto: payload null/undefined', () => {
    const r = adaptSPIN(null, 'Anônimo')
    expect(r.dorPrincipal).toBe('—')
    expect(r.desejoSonho).toBe('—')
    expect(r.medos).toEqual([])
    expect(r.fases).toEqual([])
    expect(r.resumoExecutivo).toContain('Anônimo')
  })

  it('resumoExecutivo sem objeto aninhado também funciona (string direta)', () => {
    const r = adaptSPIN({ resumoExecutivo: 'Texto direto' })
    expect(r.resumoExecutivo).toBe('Texto direto')
  })

  it('TODOS os campos string nunca são objetos (regressão React)', () => {
    const r = adaptSPIN(realSPINPedro)
    expect(typeof r.resumoExecutivo).toBe('string')
    expect(typeof r.dorPrincipal).toBe('string')
    expect(typeof r.desejoSonho).toBe('string')
    expect(typeof r.perfilComportamental).toBe('string')
    expect(typeof r.estagioAtual).toBe('string')
    expect(typeof r.urgencia).toBe('string')
    r.medos.forEach(m => {
      expect(typeof m.medo).toBe('string')
      expect(typeof m.intensidade).toBe('string')
    })
    r.fases.forEach(f => {
      expect(typeof f.nome).toBe('string')
      expect(typeof f.recomendacao).toBe('string')
      f.insights.forEach(i => expect(typeof i).toBe('string'))
      f.falas.forEach(fa => {
        expect(typeof fa.texto).toBe('string')
        expect(typeof fa.quem).toBe('string')
      })
    })
  })
})

// ----------------------------------------------------------------------------
// adaptProtocol — estrutura real do saved_analyses tipo protocolo
// ----------------------------------------------------------------------------
describe('adaptProtocol', () => {
  const realProtocol = {
    protocoloRecomendado: 'Skinbooster Facial',
    produtosRecomendados: ['Ácido hialurônico', 'Anestésico tópico'],
    orientacoesProcedimento: 'Filtro solar diário\nHidratação intensiva',
    condicoesEspeciais: 'Sem exercício 48h • Sem sauna 14 dias',
    procedimentosPlanejados: ['Sessão 1', 'Sessão 2'],
    proximoRetorno: '30',
    observacoesClinicas: 'Boa resposta esperada',
    anotacoes: 'Cliente pontual',
    resumoParaSecretaria: 'Agendar 1ª sessão',
    dataConsulta: '2026-05-17',
    valorTotal: 'R$ 4.500',
    status: 'finalizado',
  }

  it('procedimento usa protocoloRecomendado', () => {
    const r = adaptProtocol(realProtocol)
    expect(r.procedimento).toBe('Skinbooster Facial')
  })

  it('normaliza status "finalizado" → "concluído"', () => {
    const r = adaptProtocol(realProtocol)
    expect(r.status).toBe('concluído')
  })

  it('medicações vêm de produtosRecomendados (array de strings)', () => {
    const r = adaptProtocol(realProtocol)
    expect(r.medicacoes.length).toBe(2)
    expect(r.medicacoes[0].nome).toBe('Ácido hialurônico')
    expect(r.medicacoes[0].posologia).toBe('—')
  })

  it('cuidados quebra orientacoesProcedimento por \\n + adiciona procedimentos planejados', () => {
    const r = adaptProtocol(realProtocol)
    expect(r.cuidados.length).toBeGreaterThanOrEqual(2)
    expect(r.cuidados).toContain('Filtro solar diário')
    expect(r.cuidados).toContain('Hidratação intensiva')
    expect(r.cuidados.some(c => c.includes('Sessão 1'))).toBe(true)
  })

  it('restrições quebra condicoesEspeciais por bullets', () => {
    const r = adaptProtocol(realProtocol)
    expect(r.restricoes.length).toBeGreaterThanOrEqual(2)
    expect(r.restricoes).toContain('Sem exercício 48h')
  })

  it('proximoRetorno em dias é convertido para data futura', () => {
    const r = adaptProtocol(realProtocol)
    expect(r.retornos.length).toBeGreaterThanOrEqual(1)
    expect(r.retornos[0].objetivo).toContain('30 dias')
    // O `quando` deve ser uma data ISO válida
    expect(r.retornos[0].quando).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('observacoesMedico junta clínicas + anotações + resumo', () => {
    const r = adaptProtocol(realProtocol)
    expect(r.observacoesMedico).toContain('Boa resposta')
    expect(r.observacoesMedico).toContain('Cliente pontual')
    expect(r.observacoesMedico).toContain('Agendar')
  })

  it('duracaoEstimada cai no valorTotal se não houver duração', () => {
    const r = adaptProtocol(realProtocol)
    expect(r.duracaoEstimada).toContain('R$ 4.500')
  })

  it('payload null/undefined não crasha', () => {
    const r = adaptProtocol(null, 'João')
    expect(r.procedimento).toContain('João')
    expect(r.medicacoes).toEqual([])
    expect(r.cuidados).toEqual([])
    expect(r.restricoes).toEqual([])
  })
})

// ----------------------------------------------------------------------------
// adaptSecretary
// ----------------------------------------------------------------------------
describe('adaptSecretary', () => {
  it('aceita estrutura nativa secretary_report', () => {
    const r = adaptSecretary({
      queixaPrincipal: 'Acne',
      desejoSonho: 'Pele limpa',
      objecoes: ['Preço', 'Tempo'],
      perfilFinanceiro: 'Liberal',
      estrategiaFechamento: 'Mostrar antes/depois',
    })
    expect(r.motivoConsulta).toBe('Acne')
    expect(r.expectativas).toEqual(['Pele limpa'])
    expect(r.objecoesPrevistas).toEqual(['Preço', 'Tempo'])
    expect(r.perfilFinanceiro).toBe('Liberal')
    expect(r.observacoes).toContain('antes/depois')
  })

  it('campos faltando → defaults seguros', () => {
    const r = adaptSecretary({})
    expect(r.origemContato).toBe('—')
    expect(r.motivoConsulta).toBe('—')
    expect(r.expectativas).toEqual([])
    expect(r.perfilFinanceiro).toBe('Moderado')
  })
})

// ----------------------------------------------------------------------------
// adaptPerformance
// ----------------------------------------------------------------------------
describe('adaptPerformance', () => {
  it('extrai dominioPerda com campos string', () => {
    const r = adaptPerformance({
      dominoDaPerda: {
        momento: 'Apresentação do preço',
        causa: 'Não criou urgência',
        impacto: 'Cliente foi pesquisar',
      },
    })
    expect(r.dominioPerda).not.toBeNull()
    expect(r.dominioPerda!.momento).toBe('Apresentação do preço')
    expect(typeof r.dominioPerda!.causa).toBe('string')
  })

  it('fases aceitam alias "stages"', () => {
    const r = adaptPerformance({
      stages: [
        { stage: 'Abertura', score: 8, strengths: ['Bom rapport'] },
      ],
    })
    expect(r.fases.length).toBe(1)
    expect(r.fases[0].nome).toBe('Abertura')
    expect(r.fases[0].pontosBons).toEqual(['Bom rapport'])
  })

  it('override de outcome/score/disc da coluna', () => {
    const r = adaptPerformance({}, 'Maria', {
      resultado: 'Venda Realizada',
      scoreMedio: 9.1,
      perfilDISC: 'Dominante',
    })
    expect(r.resultado).toBe('Venda Realizada')
    expect(r.scoreMedio).toBe(9.1)
    expect(r.perfilDISC).toBe('Dominante')
  })

  it('scriptCorrection mapeia objetos', () => {
    const r = adaptPerformance({
      scriptCorrection: [{ trecho: 'A', sugestao: 'B' }],
    })
    expect(r.scriptCorrection[0].trecho).toBe('A')
    expect(r.scriptCorrection[0].sugestao).toBe('B')
  })
})
