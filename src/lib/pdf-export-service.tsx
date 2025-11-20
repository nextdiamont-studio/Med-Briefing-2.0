// Serviço de Exportação de PDFs - Versão Simplificada
// Converte dados para texto e gera PDF usando jsPDF

import { jsPDF } from 'jspdf';
import { BriefingSpin } from './types';
import { PerformanceLostSaleAnalysis } from '../components/performance-analysis/types';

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
  analysis.behavioralAnalysis.communicationRecommendations.keyPhrases.forEach((phrase, idx) => {
    lines.push(`  ${idx + 1}. ${phrase}`);
  });
  lines.push('');
  lines.push('Palavras-Chave:');
  analysis.behavioralAnalysis.communicationRecommendations.keyWords.forEach((word, idx) => {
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

  const lines = text.split('\n');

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
 * Verifica se o navegador suporta download de arquivos
 */
export function isBrowserSupportingDownload(): boolean {
  try {
    return typeof document !== 'undefined' && 'createElement' in document;
  } catch {
    return false;
  }
}
