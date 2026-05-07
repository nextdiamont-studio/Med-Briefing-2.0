// Template PDF para Análise de Performance
// Gera documento PDF profissional com análise completa de consulta

import React from 'react';
import { Document, Page, Text, View } from '@react-pdf/renderer';
import { PerformanceLostSaleAnalysis } from '../performance-analysis/types';
import {
  styles,
  Header,
  Footer,
  Section,
  ScoreCard,
  ScriptBox,
  ErrorsList,
  List,
  StepHeader,
  ProfileBadge,
} from './PDFComponents';

interface PerformanceAnalysisPDFProps {
  analysis: PerformanceLostSaleAnalysis;
  patientName: string;
  outcome: 'Venda Realizada' | 'Venda Perdida';
}

export function PerformanceAnalysisPDF({
  analysis,
  patientName,
  outcome,
}: PerformanceAnalysisPDFProps) {
  // Calcular score total
  const totalScore = analysis.stages.reduce((sum, stage) => sum + stage.score, 0);
  const maxTotalScore = analysis.stages.length * 10;
  const averageScore = (totalScore / maxTotalScore) * 10;

  return (
    <Document>
      {/* PÁGINA 1: Resumo Executivo */}
      <Page size="A4" style={styles.page}>
        <Header
          title={`Análise de Performance - ${outcome}`}
          subtitle={`Paciente: ${patientName}`}
        />

        {/* Score Total */}
        <ScoreCard
          label="Pontuação Geral"
          score={averageScore}
          maxScore={10}
        />

        <View style={[styles.card, { marginBottom: 15 }]}>
          <Text style={styles.cardTitle}>Resultado da Consulta</Text>
          <View
            style={{
              paddingVertical: 6,
              paddingHorizontal: 10,
              backgroundColor: outcome === 'Venda Realizada' ? '#DCFCE7' : '#FEE2E2',
              borderRadius: 4,
              alignSelf: 'flex-start',
            }}
          >
            <Text
              style={{
                fontSize: 11,
                fontWeight: 'bold',
                color: outcome === 'Venda Realizada' ? '#166534' : '#991B1B',
              }}
            >
              {outcome === 'Venda Realizada' ? '✓' : '✗'} {outcome}
            </Text>
          </View>
        </View>

        {/* Resumo Executivo */}
        <Section title={outcome === 'Venda Realizada' ? 'Estratégia de Otimização' : 'Resumo Executivo'}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{outcome === 'Venda Realizada' ? '🌟 Pontos Fortes' : '📌 Foco Imediato'}</Text>
            <Text style={styles.cardText}>
              {analysis.executiveSummary.focusImediato}
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>{outcome === 'Venda Realizada' ? '📈 Oportunidades de Crescimento' : '🎯 Foco para Próxima Consulta'}</Text>
            <Text style={styles.cardText}>
              {analysis.executiveSummary.focusProximaCall}
            </Text>
          </View>
        </Section>

        <Footer />
      </Page>

      {/* PÁGINA 2: Análise Comportamental */}
      <Page size="A4" style={styles.page}>
        <Header title="Análise Comportamental" />

        <Section title="Perfil do Paciente">
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Perfil Identificado</Text>
            <ProfileBadge profile={analysis.behavioralAnalysis.profileIdentified} />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Descrição do Paciente</Text>
            <Text style={styles.cardText}>
              {analysis.behavioralAnalysis.patientDescription}
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Adaptação do Profissional</Text>
            <Text style={styles.cardText}>
              {analysis.behavioralAnalysis.professionalAdaptation}
            </Text>
          </View>
        </Section>

        <Section title="Recomendações de Comunicação">
          <View style={styles.card}>
            <Text style={styles.cardTitle}>🗣️ Frases-Chave</Text>
            <List
              items={analysis.behavioralAnalysis.communicationRecommendations?.keyPhrases ?? []}
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>🔑 Palavras-Chave</Text>
            <List
              items={analysis.behavioralAnalysis.communicationRecommendations?.keyWords ?? []}
            />
          </View>
        </Section>

        <Footer />
      </Page>

      {/* PÁGINA 3: Observações Críticas */}
      <Page size="A4" style={styles.page}>
        <Header title="Observações Críticas" />

        <Section title="Pontos Essenciais de Controle">
          <List items={analysis.criticalObservations.essentialControlPoints} />
        </Section>

        <Section title={outcome === 'Venda Perdida' ? 'Erros Fatais' : 'Pontos de Atenção'}>
          <ErrorsList
            errors={analysis.criticalObservations.fatalErrors}
            title={outcome === 'Venda Perdida' ? 'Erros Fatais' : 'Pontos de Atenção'}
          />
        </Section>

        <Footer />
      </Page>

      {/* PÁGINAS 4+: Análise Detalhada por Etapas */}
      {analysis.stages.map((stage, index) => (
        <Page key={index} size="A4" style={styles.page}>
          {/* Cabeçalho da Etapa */}
          <StepHeader number={stage.stageNumber} title={stage.stageName} />

          {/* Score da Etapa */}
          <ScoreCard
            label={`Pontuação da Etapa ${stage.stageNumber}`}
            score={stage.score}
            maxScore={stage.maxScore}
          />

          {/* O que foi bem */}
          {stage.whatWentRight && stage.whatWentRight.length > 0 && (
            <Section title="✅ O que foi bem">
              <List items={stage.whatWentRight} />
            </Section>
          )}

          {/* Oportunidades de Melhoria */}
          {stage.improvementOpportunities && stage.improvementOpportunities.length > 0 && (
            <Section title="🔄 Oportunidades de Melhoria">
              <List items={stage.improvementOpportunities} />
            </Section>
          )}

          {/* Correção de Script */}
          {stage.scriptCorrection && (
            <Section title={outcome === 'Venda Realizada' && stage.score >= 7 ? '📝 Script de Otimização' : '📝 Script de Correção'}>
              <ScriptBox
                label={outcome === 'Venda Realizada' && stage.score >= 7 ? '✓ O que foi bem' : '❌ O que foi dito'}
                text={stage.scriptCorrection.whatWasSaid}
              />
              <ScriptBox
                label={outcome === 'Venda Realizada' && stage.score >= 7 ? '🔄 Como pode ser ainda melhor' : '✅ O que deveria ter sido dito'}
                text={stage.scriptCorrection.whatShouldHaveBeenSaid}
              />
            </Section>
          )}

          {/* Diferença Crucial */}
          {stage.crucialDifference && (
            <View style={[styles.card, { backgroundColor: '#FEF3C7', borderColor: '#FCD34D' }]}>
              <Text style={[styles.cardTitle, { color: '#92400E' }]}>
                💡 Diferença Crucial
              </Text>
              <Text style={[styles.cardText, { color: '#78350F' }]}>
                {stage.crucialDifference}
              </Text>
            </View>
          )}

          <Footer />
        </Page>
      ))}

      {/* PÁGINA FINAL: Conclusões e Próximos Passos */}
      <Page size="A4" style={styles.page}>
        <Header title="Conclusões e Próximos Passos" />

        <Section title="Estatísticas da Análise">
          <View style={styles.card}>
            <Text style={styles.cardText}>
              📊 Total de Etapas Analisadas: {analysis.stages.length}{'\n'}
              🎯 Pontuação Média: {averageScore.toFixed(1)}/10{'\n'}
              {outcome === 'Venda Perdida'
                ? `⚠️ Erros Fatais Identificados: ${analysis.criticalObservations.fatalErrors.length}`
                : `✓ Pontos de Atenção: ${analysis.criticalObservations.fatalErrors.length}`
              }{'\n'}
              📋 Pontos de Controle: {analysis.criticalObservations.essentialControlPoints.length}
            </Text>
          </View>
        </Section>

        {outcome === 'Venda Perdida' ? (
          <>
            <Section title="Plano de Ação">
              <View style={styles.card}>
                <Text style={styles.cardTitle}>🎯 Prioridades Imediatas</Text>
                <Text style={styles.cardText}>
                  1. Revisar os erros fatais identificados{'\n'}
                  2. Praticar os scripts de correção das 3 etapas com menor pontuação{'\n'}
                  3. Focar na adaptação ao perfil comportamental{'\n'}
                  4. Implementar as frases-chave recomendadas{'\n'}
                  5. Aplicar os pontos de controle essenciais
                </Text>
              </View>
            </Section>

            <Section title="Preparação para Próxima Consulta">
              <View style={styles.card}>
                <Text style={styles.cardText}>
                  ✓ Revisar este documento 1 dia antes{'\n'}
                  ✓ Praticar scripts das etapas críticas{'\n'}
                  ✓ Preparar perguntas baseadas no perfil do paciente{'\n'}
                  ✓ Ter checklist dos pontos de controle à mão{'\n'}
                  ✓ Mentalizar adaptação ao perfil comportamental
                </Text>
              </View>
            </Section>
          </>
        ) : (
          <>
            <Section title="Padrões de Sucesso Identificados">
              <View style={styles.card}>
                <Text style={styles.cardTitle}>🌟 Pontos Fortes a Manter</Text>
                <Text style={styles.cardText}>
                  1. Replicar as estratégias das etapas com melhor pontuação{'\n'}
                  2. Manter a adaptação ao perfil comportamental{'\n'}
                  3. Continuar usando as frases-chave que funcionaram{'\n'}
                  4. Preservar a abordagem que levou ao fechamento
                </Text>
              </View>
            </Section>

            <Section title="Oportunidades de Otimização">
              <View style={styles.card}>
                <Text style={styles.cardTitle}>📈 Como Elevar Ainda Mais</Text>
                <Text style={styles.cardText}>
                  ✓ Implementar as otimizações sugeridas nos scripts{'\n'}
                  ✓ Refinar as etapas com pontuação abaixo de 8{'\n'}
                  ✓ Explorar as oportunidades de melhoria identificadas{'\n'}
                  ✓ Adicionar validação pós-venda mais robusta
                </Text>
              </View>
            </Section>
          </>
        )}

        <View style={{ marginTop: 20, padding: 15, backgroundColor: '#EFF6FF', borderRadius: 4 }}>
          <Text style={[styles.textBold, { fontSize: 11, color: '#1E40AF', marginBottom: 6 }]}>
            💼 Nota Final
          </Text>
          <Text style={[styles.text, { color: '#1E3A8A' }]}>
            Esta análise foi gerada para auxiliar no desenvolvimento profissional contínuo.
            Use-a como guia para reflexão e prática. O aperfeiçoamento é um processo gradual
            que requer dedicação e aplicação consistente das técnicas apresentadas.
          </Text>
        </View>

        <Footer />
      </Page>
    </Document>
  );
}
