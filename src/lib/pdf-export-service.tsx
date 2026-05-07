// Serviço de Exportação de PDFs - Versão Simplificada
// Converte dados para texto e gera PDF usando jsPDF

import { jsPDF } from 'jspdf';
import { BriefingSpin } from './types';
import { PerformanceLostSaleAnalysis } from '../components/performance-analysis/types';
import type { PatientProfileMapping } from './patient-profile-mapping-types';
import { DISC_LABELS } from './patient-profile-mapping-types';
import type { SecretaryClosingReport } from './secretary-closing-types';
import type { SecretaryReport } from './secretary-report-types';
import type { ProtocolData } from './protocol-types';
import { NOTE_CATEGORY_LABELS } from './protocol-types';

/**
 * Gera nome de arquivo sanitizado e descritivo
 */
function sanitizeFilename(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remove acentos
    .replace(/[^a-zA-Z0-9\s-]/g, '') // Remove caracteres especiais
    .replace(/\s+/g, '_') // Substitui espaços por underscores
    .toLowerCase();
}

/**
 * Converte Briefing SPIN para texto formatado
 */
function briefingToText(briefing: BriefingSpin): string {
  const lines: string[] = [];

  // Cabeçalho
  lines.push('='.repeat(80));
  lines.push('BRIEFING PRE-CONSULTA SPIN');
  lines.push('='.repeat(80));
  lines.push('');

  // Informações do Paciente
  lines.push(`Paciente: ${briefing.pacienteNome}`);
  lines.push(`Perfil Comportamental: ${briefing.perfilComportamental}`);
  lines.push('');
  lines.push('-'.repeat(80));
  lines.push('');

  // Fases e Etapas
  briefing.fases.forEach((fase) => {
    lines.push('');
    lines.push(`FASE ${fase.numero}: ${fase.titulo.toUpperCase()}`);
    lines.push(`Duracao Total: ${fase.duracaoTotal}`);
    lines.push('='.repeat(80));
    lines.push('');

    fase.etapas.forEach((etapa) => {
      lines.push(`ETAPA ${etapa.numero}: ${etapa.titulo}`);
      lines.push('-'.repeat(80));
      lines.push(`Duracao: ${etapa.duracao}`);
      lines.push(`Tom de Voz: ${etapa.tomDeVoz}`);
      lines.push('');
      lines.push(`OBJETIVO:`);
      lines.push(etapa.objetivo);
      lines.push('');
      lines.push(`DICA IMPORTANTE:`);
      lines.push(etapa.dicaImportante);
      lines.push('');
      lines.push(`SCRIPT EXATO:`);
      lines.push(etapa.scriptExato);
      lines.push('');

      if (etapa.errosFatais && etapa.errosFatais.length > 0) {
        lines.push(`ERROS FATAIS:`);
        etapa.errosFatais.forEach((erro, idx) => {
          lines.push(`  ${idx + 1}. ${erro}`);
        });
        lines.push('');
      }

      if (etapa.checklistValidacao && etapa.checklistValidacao.length > 0) {
        lines.push(`CHECKLIST DE VALIDACAO:`);
        etapa.checklistValidacao.forEach((item, idx) => {
          lines.push(`  [ ] ${item}`);
        });
        lines.push('');
      }

      lines.push('');
    });
  });

  // Rodapé
  lines.push('');
  lines.push('='.repeat(80));
  lines.push(`Gerado em: ${new Date().toLocaleDateString('pt-BR')}`);
  lines.push('Gerado por: Med Briefing 2.0');
  lines.push('='.repeat(80));

  return lines.join('\n');
}

/**
 * Converte Análise de Performance para texto formatado
 */
function performanceToText(
  analysis: PerformanceLostSaleAnalysis,
  patientName: string,
  outcome: 'Venda Realizada' | 'Venda Perdida'
): string {
  const lines: string[] = [];

  // Cabeçalho
  lines.push('='.repeat(80));
  lines.push(`ANALISE DE PERFORMANCE - ${outcome.toUpperCase()}`);
  lines.push('='.repeat(80));
  lines.push('');
  lines.push(`Paciente: ${patientName}`);
  lines.push('');

  // Calcular score
  const totalScore = analysis.stages.reduce((sum, stage) => sum + stage.score, 0);
  const maxTotalScore = analysis.stages.length * 10;
  const averageScore = (totalScore / maxTotalScore) * 10;

  lines.push(`PONTUACAO GERAL: ${averageScore.toFixed(1)}/10`);
  lines.push('');
  lines.push('-'.repeat(80));
  lines.push('');

  // Resumo Executivo
  lines.push('RESUMO EXECUTIVO');
  lines.push('='.repeat(80));
  lines.push('');
  lines.push('FOCO IMEDIATO:');
  lines.push(analysis.executiveSummary.focusImediato);
  lines.push('');
  lines.push('FOCO PROXIMA CONSULTA:');
  lines.push(analysis.executiveSummary.focusProximaCall);
  lines.push('');
  lines.push('-'.repeat(80));
  lines.push('');

  // Análise Comportamental
  lines.push('ANALISE COMPORTAMENTAL');
  lines.push('='.repeat(80));
  lines.push('');
  lines.push(`Perfil Identificado: ${analysis.behavioralAnalysis.profileIdentified}`);
  lines.push('');
  lines.push('Descricao do Paciente:');
  lines.push(analysis.behavioralAnalysis.patientDescription);
  lines.push('');
  lines.push('Adaptacao do Profissional:');
  lines.push(analysis.behavioralAnalysis.professionalAdaptation);
  lines.push('');
  lines.push('Frases-Chave:');
  (analysis.behavioralAnalysis.communicationRecommendations?.keyPhrases ?? []).forEach((phrase, idx) => {
    lines.push(`  ${idx + 1}. ${phrase}`);
  });
  lines.push('');
  lines.push('Palavras-Chave:');
  (analysis.behavioralAnalysis.communicationRecommendations?.keyWords ?? []).forEach((word, idx) => {
    lines.push(`  ${idx + 1}. ${word}`);
  });
  lines.push('');
  lines.push('-'.repeat(80));
  lines.push('');

  // Observações Críticas
  lines.push('OBSERVACOES CRITICAS');
  lines.push('='.repeat(80));
  lines.push('');
  lines.push('Pontos Essenciais de Controle:');
  analysis.criticalObservations.essentialControlPoints.forEach((point, idx) => {
    lines.push(`  ${idx + 1}. ${point}`);
  });
  lines.push('');
  lines.push(`${outcome === 'Venda Perdida' ? 'Erros Fatais' : 'Pontos de Atencao'}:`);
  analysis.criticalObservations.fatalErrors.forEach((error, idx) => {
    lines.push(`  ${idx + 1}. ${error}`);
  });
  lines.push('');
  lines.push('-'.repeat(80));
  lines.push('');

  // Análise por Etapas
  lines.push('ANALISE DETALHADA POR ETAPAS');
  lines.push('='.repeat(80));
  lines.push('');

  analysis.stages.forEach((stage) => {
    lines.push(`ETAPA ${stage.stageNumber}: ${stage.stageName}`);
    lines.push('-'.repeat(80));
    lines.push(`Pontuacao: ${stage.score}/${stage.maxScore}`);
    lines.push('');

    if (stage.whatWentRight && stage.whatWentRight.length > 0) {
      lines.push('O que foi bem:');
      stage.whatWentRight.forEach((item, idx) => {
        lines.push(`  + ${item}`);
      });
      lines.push('');
    }

    if (stage.improvementOpportunities && stage.improvementOpportunities.length > 0) {
      lines.push('Oportunidades de Melhoria:');
      stage.improvementOpportunities.forEach((item, idx) => {
        lines.push(`  - ${item}`);
      });
      lines.push('');
    }

    if (stage.scriptCorrection) {
      lines.push(`${outcome === 'Venda Perdida' ? 'O que foi dito:' : 'O que foi dito BEM:'}`);
      lines.push(`"${stage.scriptCorrection.whatWasSaid}"`);
      lines.push('');
      lines.push(`${outcome === 'Venda Perdida' ? 'O que deveria ter sido dito:' : 'Como pode ser AINDA MELHOR:'}`);
      lines.push(`"${stage.scriptCorrection.whatShouldHaveBeenSaid}"`);
      lines.push('');
    }

    if (stage.crucialDifference) {
      lines.push('Diferenca Crucial:');
      lines.push(stage.crucialDifference);
      lines.push('');
    }

    lines.push('');
  });

  // Rodapé
  lines.push('='.repeat(80));
  lines.push(`Gerado em: ${new Date().toLocaleDateString('pt-BR')}`);
  lines.push('Gerado por: Med Briefing 2.0');
  lines.push('='.repeat(80));

  return lines.join('\n');
}

/**
 * Converte Mapeamento de Perfil do Paciente para texto formatado completo
 */
function profileMappingToText(
  data: PatientProfileMapping,
  patientName: string,
  patientAge: number,
  confidenceScore: number
): string {
  const lines: string[] = [];
  const discLabel = DISC_LABELS[data.perfilComportamental.perfilIdentificado];

  // ===== CABEÇALHO =====
  lines.push('='.repeat(80));
  lines.push('MAPEAMENTO DE PERFIL DO PACIENTE');
  lines.push('='.repeat(80));
  lines.push('');
  lines.push(`Paciente: ${patientName}`);
  lines.push(`Idade: ${patientAge} anos`);
  lines.push(`Perfil DISC: ${discLabel.letter} - ${discLabel.name}`);
  if (data.perfilComportamental.perfilSecundario) {
    const secLabel = DISC_LABELS[data.perfilComportamental.perfilSecundario];
    lines.push(`Perfil Secundario: ${secLabel.letter} - ${secLabel.name}`);
  }
  lines.push(`Confianca da Analise: ${Math.round(confidenceScore)}%`);
  lines.push(`Data da Analise: ${data.dataAnalise || new Date().toLocaleDateString('pt-BR')}`);
  lines.push('');

  // ===== 1. RESUMO EXECUTIVO =====
  lines.push('='.repeat(80));
  lines.push('1. RESUMO EXECUTIVO');
  lines.push('='.repeat(80));
  lines.push('');

  const resumo = data.resumoExecutivo;
  if (resumo) {
    lines.push('VISAO GERAL:');
    lines.push(resumo.visaoGeral);
    lines.push('');

    if (resumo.pontosAtencao?.length > 0) {
      lines.push('PONTOS DE ATENCAO:');
      resumo.pontosAtencao.forEach((p, i) => lines.push(`  ${i + 1}. ${p}`));
      lines.push('');
    }

    if (resumo.oportunidades?.length > 0) {
      lines.push('OPORTUNIDADES:');
      resumo.oportunidades.forEach((o, i) => lines.push(`  ${i + 1}. ${o}`));
      lines.push('');
    }

    lines.push('ESTRATEGIA RECOMENDADA:');
    lines.push(resumo.estrategiaRecomendada);
    lines.push('');

    if (resumo.riscoPerca) {
      lines.push(`RISCO DE PERDA: ${resumo.riscoPerca.nivel.toUpperCase()}`);
      if (resumo.riscoPerca.fatoresPrincipais?.length > 0) {
        resumo.riscoPerca.fatoresPrincipais.forEach((f, i) => lines.push(`  - ${f}`));
      }
      lines.push('');
    }

    if (resumo.potencialTicket) {
      lines.push(`POTENCIAL DE TICKET: ${resumo.potencialTicket.nivel.toUpperCase()}${resumo.potencialTicket.estimativa ? ` - ${resumo.potencialTicket.estimativa}` : ''}`);
      if (resumo.potencialTicket.fatores?.length > 0) {
        resumo.potencialTicket.fatores.forEach((f) => lines.push(`  - ${f}`));
      }
      lines.push('');
    }

    if (resumo.palavrasGatilho?.length > 0) {
      lines.push('PALAVRAS-GATILHO:');
      lines.push(`  ${resumo.palavrasGatilho.join(', ')}`);
      lines.push('');
    }

    if (resumo.objetivosConsulta?.length > 0) {
      lines.push('OBJETIVOS DA CONSULTA:');
      resumo.objetivosConsulta.forEach((o, i) => lines.push(`  ${i + 1}. ${o}`));
      lines.push('');
    }

    if (resumo.errosFatais?.length > 0) {
      lines.push('ERROS FATAIS A EVITAR:');
      resumo.errosFatais.forEach((e, i) => lines.push(`  ${i + 1}. ${e.replace(/^❌\s*/, '')}`));
      lines.push('');
    }
  }

  // ===== 2. PERFIL COMPORTAMENTAL DISC =====
  lines.push('='.repeat(80));
  lines.push('2. PERFIL COMPORTAMENTAL DISC');
  lines.push('='.repeat(80));
  lines.push('');

  const perfil = data.perfilComportamental;
  lines.push(`Perfil Principal: ${discLabel.letter} - ${discLabel.name} (${discLabel.description})`);
  if (perfil.perfilSecundario) {
    const secLabel = DISC_LABELS[perfil.perfilSecundario];
    lines.push(`Perfil Secundario: ${secLabel.letter} - ${secLabel.name}`);
  }
  lines.push('');

  lines.push('SCORES POR DIMENSAO:');
  lines.push(`  D - Dominancia:    ${perfil.scores.dominancia}%`);
  lines.push(`  I - Influencia:    ${perfil.scores.influencia}%`);
  lines.push(`  S - Estabilidade:  ${perfil.scores.estabilidade}%`);
  lines.push(`  C - Conformidade:  ${perfil.scores.conformidade}%`);
  lines.push('');

  lines.push('DESCRICAO DO PERFIL:');
  lines.push(perfil.descricao);
  lines.push('');

  lines.push('COMO SE COMUNICAR:');
  lines.push(perfil.comoSeComunicar);
  lines.push('');

  if (perfil.caracteristicasObservadas?.length > 0) {
    lines.push('CARACTERISTICAS OBSERVADAS:');
    perfil.caracteristicasObservadas.forEach((c, i) => lines.push(`  ${i + 1}. ${c}`));
    lines.push('');
  }

  if (perfil.evidenciasTexto?.length > 0) {
    lines.push('EVIDENCIAS DO TEXTO:');
    perfil.evidenciasTexto.forEach((e, i) => lines.push(`  ${i + 1}. "${e}"`));
    lines.push('');
  }

  // ===== 3. ANALISE SPIN =====
  lines.push('='.repeat(80));
  lines.push('3. ANALISE SPIN DO PACIENTE');
  lines.push('='.repeat(80));
  lines.push('');

  const spin = data.spinDoPaciente;
  if (spin) {
    // Situação
    lines.push('--- SITUACAO ---');
    lines.push(spin.situacao.descricao);
    if (spin.situacao.profissao) lines.push(`  Profissao: ${spin.situacao.profissao}`);
    if (spin.situacao.estiloVida) lines.push(`  Estilo de Vida: ${spin.situacao.estiloVida}`);
    if (spin.situacao.contextoSocial) lines.push(`  Contexto Social: ${spin.situacao.contextoSocial}`);
    if (spin.situacao.rotina) lines.push(`  Rotina: ${spin.situacao.rotina}`);
    if (spin.situacao.fatoresAmbientais) lines.push(`  Fatores Ambientais: ${spin.situacao.fatoresAmbientais}`);
    lines.push('');

    // Problemas
    lines.push('--- PROBLEMAS APRESENTADOS ---');
    if (spin.problemasApresentados?.length > 0) {
      spin.problemasApresentados.forEach((p, i) => {
        lines.push(`  ${i + 1}. ${p.problema} [Severidade: ${p.severidade.toUpperCase()}]`);
        if (p.duracao) lines.push(`     Duracao: ${p.duracao}`);
        lines.push(`     Area Afetada: ${p.areaAfetada}`);
        lines.push(`     Impacto na Vida: ${p.impactoNaVida}`);
        lines.push('');
      });
    }

    // Implicações
    lines.push('--- IMPLICACOES EMOCIONAIS ---');
    if (spin.implicacoesEmocionais?.length > 0) {
      spin.implicacoesEmocionais.forEach((imp, i) => {
        lines.push(`  ${i + 1}. ${imp.implicacao} [Intensidade: ${imp.intensidade.toUpperCase()}]`);
        if (imp.evidencia) lines.push(`     Evidencia: "${imp.evidencia}"`);
      });
      lines.push('');
    }

    // Necessidade
    lines.push('--- NECESSIDADE DE SOLUCAO ---');
    lines.push(`  Descricao: ${spin.necessidadeDeSolucao.descricao}`);
    lines.push(`  Resultado Desejado: ${spin.necessidadeDeSolucao.resultadoDesejado}`);
    if (spin.necessidadeDeSolucao.prazoEsperado) {
      lines.push(`  Prazo Esperado: ${spin.necessidadeDeSolucao.prazoEsperado}`);
    }
    lines.push(`  Motivacao Principal: ${spin.necessidadeDeSolucao.motivacaoPrincipal}`);
    lines.push('');
  }

  // ===== 4. PERGUNTAS ESTRATÉGICAS =====
  lines.push('='.repeat(80));
  lines.push('4. PERGUNTAS ESTRATEGICAS');
  lines.push('='.repeat(80));
  lines.push('');

  if (Array.isArray(data.perguntasEstrategicas) && data.perguntasEstrategicas.length > 0) {
    data.perguntasEstrategicas.forEach((p, i) => {
      lines.push(`  ${i + 1}. [${p.tipoSPIN.toUpperCase()}] "${p.pergunta}"`);
      lines.push(`     Objetivo: ${p.objetivo}`);
      lines.push(`     Momento: ${p.momento}`);
      lines.push('');
    });
  } else {
    lines.push('  Nenhuma pergunta estrategica gerada.');
    lines.push('');
  }

  // ===== 5. MEDOS E OBJEÇÕES =====
  lines.push('='.repeat(80));
  lines.push('5. MEDOS E OBJECOES');
  lines.push('='.repeat(80));
  lines.push('');

  const medos = data.medosEObjecoes;
  if (medos) {
    // Medos
    lines.push('--- MEDOS IDENTIFICADOS ---');
    if (medos.medosIdentificados?.length > 0) {
      medos.medosIdentificados.forEach((m, i) => {
        lines.push(`  ${i + 1}. ${m.medo}`);
        lines.push(`     Baseado em: ${m.baseadoEm}`);
        lines.push(`     Como Tratar: ${m.comoTratar}`);
        lines.push('');
      });
    } else {
      lines.push('  Nenhum medo identificado.');
      lines.push('');
    }

    // Objeções
    lines.push('--- OBJECOES PROVAVEIS ---');
    if (medos.objecoesProvaveis?.length > 0) {
      const tipoLabels: Record<string, string> = {
        preco: 'Preco', tempo: 'Tempo', medo: 'Medo',
        confianca: 'Confianca', prioridade: 'Prioridade', outro: 'Outro',
      };
      medos.objecoesProvaveis.forEach((o, i) => {
        lines.push(`  ${i + 1}. "${o.objecao}" [Tipo: ${tipoLabels[o.tipo] || o.tipo}] [Prob: ${o.probabilidade.toUpperCase()}]`);
        lines.push(`     Resposta Sugerida: ${o.respostaSugerida}`);
        if (o.prevencao) lines.push(`     Prevencao: ${o.prevencao}`);
        lines.push('');
      });
    } else {
      lines.push('  Nenhuma objecao identificada.');
      lines.push('');
    }
  }

  // ===== 6. CASOS RELACIONADOS =====
  lines.push('='.repeat(80));
  lines.push('6. CASOS RELACIONADOS');
  lines.push('='.repeat(80));
  lines.push('');

  if (Array.isArray(data.casosRelacionados) && data.casosRelacionados.length > 0) {
    data.casosRelacionados.forEach((caso, i) => {
      lines.push(`  CASO ${i + 1}: ${caso.titulo}`);
      lines.push(`  Situacao Inicial: ${caso.situacaoInicial}`);
      lines.push(`  Protocolo Realizado: ${caso.protocoloRealizado}`);
      lines.push(`  Resultado Alcancado: ${caso.resultadoAlcancado}`);
      lines.push(`  Por que Relevante: ${caso.porqueRelevante}`);
      if (caso.investimento) lines.push(`  Investimento: ${caso.investimento}`);
      lines.push('');
    });
  } else {
    lines.push('  Nenhum caso relacionado disponivel.');
    lines.push('');
  }

  // ===== 7. OPORTUNIDADES DE TRATAMENTO =====
  lines.push('='.repeat(80));
  lines.push('7. OPORTUNIDADES DE TRATAMENTO');
  lines.push('='.repeat(80));
  lines.push('');

  if (Array.isArray(data.oportunidadesTratamento) && data.oportunidadesTratamento.length > 0) {
    const prioridadeLabels: Record<string, string> = {
      principal: 'PRINCIPAL', complementar: 'COMPLEMENTAR', futuro: 'FUTURO',
    };
    data.oportunidadesTratamento.forEach((op, i) => {
      lines.push(`  ${i + 1}. ${op.protocolo} [${prioridadeLabels[op.prioridade] || op.prioridade}]`);
      lines.push(`     Motivacao: ${op.motivacao}`);
      if (op.valorEstimado) lines.push(`     Valor Estimado: ${op.valorEstimado}`);
      if (op.problemasRelacionados?.length > 0) {
        lines.push(`     Problemas Relacionados: ${op.problemasRelacionados.join(', ')}`);
      }
      lines.push(`     Momento de Abordagem: ${op.momentoAbordagem}`);
      lines.push('');
    });
  } else {
    lines.push('  Nenhuma oportunidade de tratamento identificada.');
    lines.push('');
  }

  // ===== 8. HISTÓRICO E CONTEXTO =====
  lines.push('='.repeat(80));
  lines.push('8. HISTORICO E CONTEXTO');
  lines.push('='.repeat(80));
  lines.push('');

  const hist = data.historicoContexto;
  if (hist) {
    // Informações Pessoais
    lines.push('--- INFORMACOES PESSOAIS ---');
    const info = hist.informacoesPessoais;
    if (info) {
      if (info.profissao) lines.push(`  Profissao: ${info.profissao}`);
      if (info.estadoCivil) lines.push(`  Estado Civil: ${info.estadoCivil}`);
      if (info.filhos) lines.push(`  Filhos: ${info.filhos}`);
      if (info.estiloVida) lines.push(`  Estilo de Vida: ${info.estiloVida}`);
      if (info.hobbies) lines.push(`  Hobbies: ${info.hobbies}`);
    }
    lines.push('');

    // Histórico de Saúde
    lines.push('--- HISTORICO DE SAUDE ---');
    const saude = hist.historicoSaude;
    if (saude) {
      if (saude.procedimentosAnteriores?.length > 0) {
        lines.push('  Procedimentos Anteriores:');
        saude.procedimentosAnteriores.forEach((p, i) => {
          let line = `    ${i + 1}. ${p.procedimento}`;
          if (p.quando) line += ` (${p.quando})`;
          if (p.resultado) line += ` - Resultado: ${p.resultado}`;
          lines.push(line);
          if (p.observacoes) lines.push(`       Obs: ${p.observacoes}`);
        });
      }
      if (saude.contraindicacoes?.length > 0) {
        lines.push(`  Contraindicacoes: ${saude.contraindicacoes.join(', ')}`);
      }
      if (saude.alergias?.length) {
        lines.push(`  Alergias: ${saude.alergias.join(', ')}`);
      }
      if (saude.medicamentosUso?.length) {
        lines.push(`  Medicamentos em Uso: ${saude.medicamentosUso.join(', ')}`);
      }
    }
    lines.push('');

    // Experiências Anteriores
    lines.push('--- EXPERIENCIAS ANTERIORES ---');
    const exp = hist.experienciasAnteriores;
    if (exp) {
      if (exp.tentativasResolucao?.length > 0) {
        lines.push('  Tentativas de Resolucao:');
        exp.tentativasResolucao.forEach((t, i) => lines.push(`    ${i + 1}. ${t}`));
      }
      if (exp.locaisVisitados?.length) {
        lines.push(`  Locais Visitados: ${exp.locaisVisitados.join(', ')}`);
      }
      if (exp.frustracoes?.length) {
        lines.push('  Frustracoes:');
        exp.frustracoes.forEach((f, i) => lines.push(`    ${i + 1}. ${f}`));
      }
    }
    lines.push('');

    // Influenciadores
    lines.push('--- INFLUENCIADORES ---');
    const inf = hist.influenciadores;
    if (inf) {
      if (inf.quemInfluencia?.length > 0) {
        lines.push(`  Quem Influencia: ${inf.quemInfluencia.join(', ')}`);
      }
      lines.push(`  Contexto Social: ${inf.contextoSocial}`);
    }
    lines.push('');
  }

  // ===== RODAPÉ =====
  lines.push('');
  lines.push('='.repeat(80));
  lines.push(`Gerado em: ${new Date().toLocaleDateString('pt-BR')} as ${new Date().toLocaleTimeString('pt-BR')}`);
  lines.push('Gerado por: Med Briefing 2.0 - Mapeamento de Perfil');
  lines.push('='.repeat(80));

  return lines.join('\n');
}

/**
 * Sanitiza texto para compatibilidade com jsPDF (fonte Helvetica/WinAnsiEncoding)
 * A fonte Helvetica só suporta caracteres no range U+0020-007E e U+00A0-00FF.
 * Qualquer caractere fora desses ranges causa espaçamento irregular no PDF.
 */
function sanitizeTextForPDF(text: string): string {
  return text
    // Normaliza para forma composta (NFC) - garante que ã seja um único codepoint
    .normalize('NFC')
    // Smart quotes → aspas normais
    .replace(/[\u2018\u2019\u201A]/g, "'")
    .replace(/[\u201C\u201D\u201E]/g, '"')
    // Travessões → hífen
    .replace(/[\u2013\u2014\u2015]/g, '-')
    // Reticências Unicode → três pontos
    .replace(/\u2026/g, '...')
    // Bullet points Unicode → hífen
    .replace(/[\u2022\u2023\u25E6\u2043\u2219]/g, '-')
    // Espaços especiais → espaço normal
    .replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
    // Remove TUDO que está fora do WinAnsiEncoding (mantém só ASCII + Latin-1 + newline)
    .replace(/[^\x0A\x20-\x7E\xA0-\xFF]/g, '');
}

/**
 * Adiciona texto ao PDF com quebra de linha automática
 */
function addTextToPDF(doc: jsPDF, text: string, fontSize: number = 10) {
  doc.setFontSize(fontSize);

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const maxWidth = pageWidth - (margin * 2);
  const lineHeight = fontSize * 0.5;

  let yPosition = margin;

  // Sanitiza o texto inteiro antes de processar
  const sanitizedText = sanitizeTextForPDF(text);
  const lines = sanitizedText.split('\n');

  lines.forEach((line) => {
    // Quebra de linha automática
    const splitLines = doc.splitTextToSize(line || ' ', maxWidth);

    splitLines.forEach((splitLine: string) => {
      // Nova página se necessário
      if (yPosition + lineHeight > pageHeight - margin) {
        doc.addPage();
        yPosition = margin;
      }

      doc.text(splitLine, margin, yPosition);
      yPosition += lineHeight;
    });
  });
}

/**
 * Exporta Briefing SPIN para PDF
 */
export async function exportBriefingSpinToPDF(
  briefing: BriefingSpin
): Promise<void> {
  console.log('[PDF Export] Iniciando exportação de Briefing SPIN...');

  try {
    // Converter para texto
    const textContent = briefingToText(briefing);
    console.log('[PDF Export] Texto gerado:', textContent.length, 'caracteres');

    // Criar PDF
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    // Adicionar texto ao PDF
    addTextToPDF(doc, textContent, 9);

    // Gerar nome do arquivo
    const patientNameSanitized = sanitizeFilename(briefing.pacienteNome);
    const date = new Date().toISOString().split('T')[0];
    const filename = `briefing_spin_${patientNameSanitized}_${date}.pdf`;

    // Fazer download
    doc.save(filename);

    console.log('[PDF Export] ✅ Download iniciado com sucesso:', filename);
  } catch (error) {
    console.error('[PDF Export] ❌ Erro ao exportar Briefing SPIN:', error);
    throw new Error('Falha ao gerar PDF do Briefing SPIN');
  }
}

/**
 * Exporta Análise de Performance para PDF
 */
export async function exportPerformanceAnalysisToPDF(
  analysis: PerformanceLostSaleAnalysis,
  patientName: string,
  outcome: 'Venda Realizada' | 'Venda Perdida'
): Promise<void> {
  console.log('[PDF Export] Iniciando exportação de Análise de Performance...');

  try {
    // Converter para texto
    const textContent = performanceToText(analysis, patientName, outcome);
    console.log('[PDF Export] Texto gerado:', textContent.length, 'caracteres');

    // Criar PDF
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    // Adicionar texto ao PDF
    addTextToPDF(doc, textContent, 9);

    // Gerar nome do arquivo
    const patientNameSanitized = sanitizeFilename(patientName);
    const outcomeSlug = outcome === 'Venda Realizada' ? 'venda_realizada' : 'venda_perdida';
    const date = new Date().toISOString().split('T')[0];
    const filename = `analise_performance_${outcomeSlug}_${patientNameSanitized}_${date}.pdf`;

    // Fazer download
    doc.save(filename);

    console.log('[PDF Export] ✅ Download iniciado com sucesso:', filename);
  } catch (error) {
    console.error('[PDF Export] ❌ Erro ao exportar Análise de Performance:', error);
    throw new Error('Falha ao gerar PDF da Análise de Performance');
  }
}

/**
 * Exporta Mapeamento de Perfil completo para PDF
 */
export async function exportProfileMappingToPDF(
  data: PatientProfileMapping,
  patientName: string,
  patientAge: number,
  confidenceScore: number
): Promise<void> {
  console.log('[PDF Export] Iniciando exportacao de Mapeamento de Perfil...');

  try {
    const textContent = profileMappingToText(data, patientName, patientAge, confidenceScore);
    console.log('[PDF Export] Texto gerado:', textContent.length, 'caracteres');

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    addTextToPDF(doc, textContent, 9);

    const patientNameSanitized = sanitizeFilename(patientName);
    const date = new Date().toISOString().split('T')[0];
    const filename = `mapeamento_perfil_${patientNameSanitized}_${date}.pdf`;

    doc.save(filename);

    console.log('[PDF Export] Download iniciado com sucesso:', filename);
  } catch (error) {
    console.error('[PDF Export] Erro ao exportar Mapeamento de Perfil:', error);
    throw new Error('Falha ao gerar PDF do Mapeamento de Perfil');
  }
}

/**
 * Converte Fechamento de Secretaria (Etapas 11-15) para texto formatado
 */
function secretaryClosingToText(report: SecretaryClosingReport): string {
  const lines: string[] = [];

  lines.push('='.repeat(80));
  lines.push('FECHAMENTO SECRETARIA - ETAPAS 11-15');
  lines.push('='.repeat(80));
  lines.push('');

  lines.push(`Paciente: ${report.pacienteNome}`);
  lines.push(`Protocolo: ${report.protocolo}`);
  lines.push(`Data da Consulta: ${report.dataConsulta}`);
  lines.push('');

  // Resumo Executivo
  lines.push('-'.repeat(80));
  lines.push('RESUMO EXECUTIVO');
  lines.push('-'.repeat(80));
  lines.push(`Perfil do Paciente: ${report.resumoExecutivo.perfilPaciente}`);
  lines.push(`Principal Dor: ${report.resumoExecutivo.principalDor}`);
  lines.push(`Principal Desejo: ${report.resumoExecutivo.principalDesejo}`);
  lines.push(`Nivel de Urgencia: ${report.resumoExecutivo.nivelUrgencia}`);
  lines.push(`Probabilidade de Fechamento: ${report.resumoExecutivo.probabilidadeFechamento}`);
  lines.push('');

  // Etapa 11
  lines.push('='.repeat(80));
  lines.push('ETAPA 11: CASOS E RESULTADOS');
  lines.push('='.repeat(80));
  lines.push('');
  lines.push('Casos Relevantes para Mostrar:');
  report.etapa11_casosResultados.casosRelevantes.forEach((caso, i) => {
    lines.push(`  ${i + 1}. ${caso}`);
  });
  lines.push('');
  lines.push('Historias Emocionais:');
  report.etapa11_casosResultados.historiasEmocionais.forEach((historia, i) => {
    lines.push(`  ${i + 1}. "${historia}"`);
  });
  lines.push('');
  lines.push('Conexao com a Paciente:');
  lines.push(`  ${report.etapa11_casosResultados.conexaoComPaciente}`);
  lines.push('');

  // Etapa 12
  lines.push('='.repeat(80));
  lines.push('ETAPA 12: ANCORAGEM DE VALOR');
  lines.push('='.repeat(80));
  lines.push('');
  lines.push('Valor Percebido:');
  lines.push(`  ${report.etapa12_ancoragemValor.valorPercebido}`);
  lines.push('');
  lines.push('Argumentos de ROI Emocional:');
  report.etapa12_ancoragemValor.argumentosROI.forEach((arg, i) => {
    lines.push(`  ${i + 1}. ${arg}`);
  });
  lines.push('');
  lines.push('Quebra de Objecoes:');
  report.etapa12_ancoragemValor.quebraObjecoes.forEach((item, i) => {
    lines.push(`  ${i + 1}. Objecao: ${item.objecao}`);
    lines.push(`     Argumento: ${item.argumento}`);
  });
  lines.push('');
  lines.push('"Barato que Sai Caro":');
  lines.push(`  "${report.etapa12_ancoragemValor.baratoSaiCaro}"`);
  lines.push('');

  // Etapa 13
  lines.push('='.repeat(80));
  lines.push('ETAPA 13: CONDICAO ESPECIAL');
  lines.push('='.repeat(80));
  lines.push('');
  lines.push(`Valor Cheio: ${report.etapa13_condicaoEspecial.valorCheio}`);
  lines.push(`Valor com Desconto: ${report.etapa13_condicaoEspecial.valorComDesconto}`);
  lines.push(`Abatimento Consulta: ${report.etapa13_condicaoEspecial.abatimentoConsulta}`);
  lines.push(`VALOR FINAL: ${report.etapa13_condicaoEspecial.valorFinal}`);
  lines.push('');
  lines.push('Urgencia para Fechar HOJE:');
  lines.push(`  ${report.etapa13_condicaoEspecial.urgencia}`);
  lines.push('');
  lines.push('Condicoes Especiais:');
  report.etapa13_condicaoEspecial.condicoes.forEach((cond, i) => {
    lines.push(`  ${i + 1}. ${cond}`);
  });
  lines.push('');

  // Etapa 14
  lines.push('='.repeat(80));
  lines.push('ETAPA 14: PERGUNTA DE FECHAMENTO');
  lines.push('='.repeat(80));
  lines.push('');
  lines.push('Pergunta Principal:');
  lines.push(`  "${report.etapa14_perguntaFechamento.perguntaPrincipal}"`);
  lines.push('');
  lines.push('O que Observar (Linguagem Corporal):');
  report.etapa14_perguntaFechamento.observacoesLinguagemCorporal.forEach((obs, i) => {
    lines.push(`  ${i + 1}. ${obs}`);
  });
  lines.push('');
  lines.push('Dicas de Silencio:');
  report.etapa14_perguntaFechamento.dicasSilencio.forEach((dica, i) => {
    lines.push(`  ${i + 1}. ${dica}`);
  });
  lines.push('');

  // Etapa 15
  lines.push('='.repeat(80));
  lines.push('ETAPA 15: FECHAMENTO ASSUMPTIVO');
  lines.push('='.repeat(80));
  lines.push('');
  lines.push('Proximos Passos:');
  report.etapa15_fechamentoAssumptivo.proximosPassos.forEach((passo, i) => {
    lines.push(`  ${i + 1}. ${passo}`);
  });
  lines.push('');
  lines.push('Agendamento Proxima Etapa:');
  lines.push(`  ${report.etapa15_fechamentoAssumptivo.agendamentoProximaEtapa}`);
  lines.push('');
  lines.push('Frases de Reforco:');
  report.etapa15_fechamentoAssumptivo.frasesReforco.forEach((frase, i) => {
    lines.push(`  ${i + 1}. "${frase}"`);
  });
  lines.push('');
  lines.push('Expectativa Positiva:');
  lines.push(`  ${report.etapa15_fechamentoAssumptivo.expectativaPositiva}`);
  lines.push('');

  // Script de Fechamento
  lines.push('='.repeat(80));
  lines.push('SCRIPT DE FECHAMENTO COMPLETO');
  lines.push('='.repeat(80));
  lines.push('');
  lines.push('1. ABERTURA:');
  lines.push(`  ${report.scriptFechamento.abertura}`);
  lines.push('');
  lines.push('2. TRANSICAO PARA PRECO:');
  lines.push(`  ${report.scriptFechamento.transicaoParaPreco}`);
  lines.push('');
  lines.push('3. APRESENTACAO DE VALORES:');
  lines.push(`  ${report.scriptFechamento.apresentacaoValores}`);
  lines.push('');
  lines.push('4. RESPOSTAS PARA OBJECOES:');
  report.scriptFechamento.respostaObjecoes.forEach((item, i) => {
    lines.push(`  Se disser: "${item.objecao}"`);
    lines.push(`  Responda: ${item.resposta}`);
    lines.push('');
  });
  lines.push('5. FECHAMENTO FINAL:');
  lines.push(`  ${report.scriptFechamento.fechamento}`);
  lines.push('');

  // Alertas e Dicas
  lines.push('-'.repeat(80));
  lines.push('ALERTAS:');
  report.alertas.forEach((alerta, i) => {
    lines.push(`  ! ${alerta}`);
  });
  lines.push('');
  lines.push('DICAS FINAIS:');
  report.dicasFinais.forEach((dica, i) => {
    lines.push(`  ${i + 1}. ${dica}`);
  });
  lines.push('');

  // Rodape
  lines.push('='.repeat(80));
  lines.push(`Gerado em: ${new Date().toLocaleDateString('pt-BR')}`);
  lines.push('Gerado por: Med Briefing 2.0');
  lines.push('='.repeat(80));

  return lines.join('\n');
}

/**
 * Converte Relatorio Rapido de Secretaria para texto formatado
 */
function secretaryReportToText(report: SecretaryReport): string {
  const lines: string[] = [];

  lines.push('='.repeat(80));
  lines.push('RELATORIO PARA SECRETARIA - FECHAMENTO RAPIDO');
  lines.push('='.repeat(80));
  lines.push('');

  lines.push(`Paciente: ${report.pacienteNome}`);
  lines.push(`Protocolo: ${report.protocolo}`);
  lines.push(`Valor: ${report.valor}`);
  lines.push('');

  // Dor Principal
  lines.push('-'.repeat(80));
  lines.push('DOR PRINCIPAL');
  lines.push('-'.repeat(80));
  lines.push(`O que mais incomoda: ${report.dorPrincipal.oQueMaisIncomoda}`);
  lines.push(`Impacto emocional: ${report.dorPrincipal.impactoEmocional}`);
  lines.push('');

  // Desejo/Sonho
  lines.push('-'.repeat(80));
  lines.push('DESEJO / SONHO');
  lines.push('-'.repeat(80));
  lines.push(`O que ela quer: ${report.desejoSonho.oQueElaQuer}`);
  lines.push(`Motivacao: ${report.desejoSonho.motivacao}`);
  lines.push('');

  // Objecoes
  lines.push('-'.repeat(80));
  lines.push('OBJECOES IDENTIFICADAS');
  lines.push('-'.repeat(80));
  lines.push('Principal Preocupacao:');
  lines.push(`  Tipo: ${report.objecoes.principalPreocupacao.tipo}`);
  lines.push(`  Descricao: ${report.objecoes.principalPreocupacao.descricao}`);
  lines.push(`  Como contornar: ${report.objecoes.principalPreocupacao.comoContornar}`);
  lines.push('');
  if (report.objecoes.objecoesSecundarias.length > 0) {
    lines.push('Objecoes Secundarias:');
    report.objecoes.objecoesSecundarias.forEach((obj, i) => {
      lines.push(`  ${i + 1}. ${obj.objecao}: ${obj.argumento}`);
    });
    lines.push('');
  }

  // Perfil do Paciente
  lines.push('-'.repeat(80));
  lines.push('PERFIL DO PACIENTE');
  lines.push('-'.repeat(80));
  lines.push(`Tipo: ${report.perfilPaciente.tipo}`);
  lines.push(`Tomador de Decisao: ${report.perfilPaciente.tomadorDecisao}`);
  lines.push(`Urgencia: ${report.perfilPaciente.urgencia}`);
  if (report.perfilPaciente.motivoUrgencia) {
    lines.push(`Motivo da Urgencia: ${report.perfilPaciente.motivoUrgencia}`);
  }
  lines.push('');

  // Estrategia de Fechamento
  lines.push('-'.repeat(80));
  lines.push('ESTRATEGIA DE FECHAMENTO');
  lines.push('-'.repeat(80));
  lines.push('O que foi aceito na consulta:');
  report.estrategiaFechamento.oQueFoiAceito.forEach((item, i) => {
    lines.push(`  ${i + 1}. ${item}`);
  });
  lines.push('');
  lines.push('Condicao Especial:');
  lines.push(`  De ${report.estrategiaFechamento.condicaoEspecial.valorCheio}`);
  lines.push(`  Por ${report.estrategiaFechamento.condicaoEspecial.valorDesconto}`);
  lines.push(`  ${report.estrategiaFechamento.condicaoEspecial.detalhes}`);
  lines.push('');
  lines.push('Urgencia para Fechamento:');
  lines.push(`  ${report.estrategiaFechamento.urgenciaFechamento}`);
  lines.push('');

  // Rodape
  lines.push('='.repeat(80));
  lines.push(`Gerado em: ${new Date().toLocaleDateString('pt-BR')}`);
  lines.push('Gerado por: Med Briefing 2.0');
  lines.push('='.repeat(80));

  return lines.join('\n');
}

/**
 * Exporta Fechamento de Secretaria (Etapas 11-15) para PDF
 */
export async function exportSecretaryClosingToPDF(
  report: SecretaryClosingReport
): Promise<void> {
  console.log('[PDF Export] Iniciando exportacao de Fechamento Secretaria...');

  try {
    const textContent = secretaryClosingToText(report);
    console.log('[PDF Export] Texto gerado:', textContent.length, 'caracteres');

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    addTextToPDF(doc, textContent, 9);

    const patientNameSanitized = sanitizeFilename(report.pacienteNome);
    const date = new Date().toISOString().split('T')[0];
    const filename = `fechamento_secretaria_${patientNameSanitized}_${date}.pdf`;

    doc.save(filename);

    console.log('[PDF Export] Download iniciado com sucesso:', filename);
  } catch (error) {
    console.error('[PDF Export] Erro ao exportar Fechamento Secretaria:', error);
    throw new Error('Falha ao gerar PDF do Fechamento Secretaria');
  }
}

/**
 * Exporta Relatorio Rapido de Secretaria para PDF
 */
export async function exportSecretaryReportToPDF(
  report: SecretaryReport
): Promise<void> {
  console.log('[PDF Export] Iniciando exportacao de Relatorio Secretaria...');

  try {
    const textContent = secretaryReportToText(report);
    console.log('[PDF Export] Texto gerado:', textContent.length, 'caracteres');

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    addTextToPDF(doc, textContent, 9);

    const patientNameSanitized = sanitizeFilename(report.pacienteNome);
    const date = new Date().toISOString().split('T')[0];
    const filename = `relatorio_secretaria_${patientNameSanitized}_${date}.pdf`;

    doc.save(filename);

    console.log('[PDF Export] Download iniciado com sucesso:', filename);
  } catch (error) {
    console.error('[PDF Export] Erro ao exportar Relatorio Secretaria:', error);
    throw new Error('Falha ao gerar PDF do Relatorio Secretaria');
  }
}

/**
 * Converte Protocolo de Consulta para texto formatado
 */
function protocolToText(protocol: ProtocolData): string {
  const lines: string[] = [];
  const isControl = protocol.mode === 'control';

  const formatDate = (dateString: string) => {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(dateString));
  };

  lines.push('='.repeat(80));
  lines.push('PROTOCOLO DE CONSULTA');
  lines.push(`Modo: ${isControl ? 'Control (Documento Completo)' : 'Flash (Estruturado)'}`);
  lines.push('='.repeat(80));
  lines.push('');

  // Dados do Paciente
  lines.push('-'.repeat(80));
  lines.push('DADOS DO PACIENTE');
  lines.push('-'.repeat(80));
  lines.push(`Nome: ${protocol.pacienteNome}`);
  if (protocol.pacienteIdade) {
    lines.push(`Idade: ${protocol.pacienteIdade} anos`);
  }
  lines.push(`Data da Consulta: ${formatDate(protocol.dataConsulta)}`);
  lines.push(`Status: ${protocol.status === 'finalizado' ? 'Finalizado' : 'Rascunho'}`);
  lines.push('');

  if (isControl) {
    // Modo Control - Documento completo
    lines.push('-'.repeat(80));
    lines.push('PROTOCOLO COMPLETO');
    lines.push('-'.repeat(80));
    lines.push(protocol.documentoCompleto || '(Documento vazio)');
    lines.push('');
  } else {
    // Modo Flash - Campos estruturados
    if (protocol.queixaPrincipal) {
      lines.push(`Queixa Principal: ${protocol.queixaPrincipal}`);
      lines.push('');
    }

    // Protocolo Recomendado e Valor
    if (protocol.protocoloRecomendado || protocol.valorTotal) {
      lines.push('-'.repeat(80));
      lines.push('PROTOCOLO RECOMENDADO');
      lines.push('-'.repeat(80));
      if (protocol.protocoloRecomendado) {
        lines.push(`Protocolo: ${protocol.protocoloRecomendado}`);
      }
      if (protocol.valorTotal) {
        lines.push(`Valor Total: ${protocol.valorTotal}`);
      }
      if (protocol.condicoesEspeciais) {
        lines.push(`Condicoes Especiais: ${protocol.condicoesEspeciais}`);
      }
      if (protocol.proximoRetorno) {
        lines.push(`Proximo Retorno: ${protocol.proximoRetorno}`);
      }
      lines.push('');
    }

    // Procedimentos
    if (protocol.procedimentosPlanejados.length > 0) {
      lines.push('-'.repeat(80));
      lines.push('PROCEDIMENTOS PLANEJADOS');
      lines.push('-'.repeat(80));
      protocol.procedimentosPlanejados.forEach((proc, i) => {
        lines.push(`  ${i + 1}. ${proc}`);
      });
      lines.push('');
    }

    // Produtos
    if (protocol.produtosRecomendados.length > 0) {
      lines.push('-'.repeat(80));
      lines.push('PRODUTOS RECOMENDADOS');
      lines.push('-'.repeat(80));
      protocol.produtosRecomendados.forEach((prod, i) => {
        lines.push(`  ${i + 1}. ${prod}`);
      });
      lines.push('');
    }

    // Anotacoes
    if (protocol.anotacoes.length > 0) {
      lines.push('-'.repeat(80));
      lines.push('ANOTACOES DA SESSAO');
      lines.push('-'.repeat(80));
      protocol.anotacoes.forEach((note) => {
        const time = new Date(note.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        lines.push(`  [${time}] [${NOTE_CATEGORY_LABELS[note.category]}] ${note.content}`);
      });
      lines.push('');
    }

    // Observacoes Clinicas
    if (protocol.observacoesClinicas) {
      lines.push('-'.repeat(80));
      lines.push('OBSERVACOES CLINICAS');
      lines.push('-'.repeat(80));
      lines.push(protocol.observacoesClinicas);
      lines.push('');
    }

    // Orientacoes
    if (protocol.orientacoesProcedimento) {
      lines.push('-'.repeat(80));
      lines.push('ORIENTACOES PRE/POS-PROCEDIMENTO');
      lines.push('-'.repeat(80));
      lines.push(protocol.orientacoesProcedimento);
      lines.push('');
    }

    // Resumo para Secretaria
    if (protocol.resumoParaSecretaria) {
      lines.push('-'.repeat(80));
      lines.push('RESUMO PARA SECRETARIA');
      lines.push('-'.repeat(80));
      lines.push(protocol.resumoParaSecretaria);
      lines.push('');
    }
  }

  // Rodape
  lines.push('='.repeat(80));
  lines.push(`Gerado em: ${new Date().toLocaleDateString('pt-BR')}`);
  lines.push('Gerado por: Med Briefing 2.0');
  lines.push('='.repeat(80));

  return lines.join('\n');
}

/**
 * Exporta Protocolo de Consulta para PDF
 */
export async function exportProtocolToPDF(
  protocol: ProtocolData
): Promise<void> {
  console.log('[PDF Export] Iniciando exportacao de Protocolo...');

  try {
    const textContent = protocolToText(protocol);
    console.log('[PDF Export] Texto gerado:', textContent.length, 'caracteres');

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    addTextToPDF(doc, textContent, 9);

    const patientNameSanitized = sanitizeFilename(protocol.pacienteNome);
    const date = new Date().toISOString().split('T')[0];
    const filename = `protocolo_${patientNameSanitized}_${date}.pdf`;

    doc.save(filename);

    console.log('[PDF Export] Download iniciado com sucesso:', filename);
  } catch (error) {
    console.error('[PDF Export] Erro ao exportar Protocolo:', error);
    throw new Error('Falha ao gerar PDF do Protocolo');
  }
}

/**
 * Verifica se o navegador suporta download de arquivos
 */
export function isBrowserSupportingDownload(): boolean {
  try {
    return typeof document !== 'undefined' && 'createElement' in document;
  } catch {
    return false;
  }
}
