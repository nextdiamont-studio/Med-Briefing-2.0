// Template PDF para Briefing SPIN (Pré-Consulta)
// Gera documento PDF profissional com todas as fases e etapas

import React from 'react';
import { Document, Page, Text, View } from '@react-pdf/renderer';
import { BriefingSpin } from '../../lib/types';
import {
  styles,
  Header,
  Footer,
  Section,
  ScriptBox,
  ErrorsList,
  Checklist,
  StepHeader,
  ProfileBadge,
  FaseBadge,
} from './PDFComponents';

interface BriefingSpinPDFProps {
  briefing: BriefingSpin;
}

export function BriefingSpinPDF({ briefing }: BriefingSpinPDFProps) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Cabeçalho */}
        <Header
          title="Briefing Pré-Consulta SPIN"
          subtitle={`Paciente: ${briefing.pacienteNome}`}
        />

        {/* Informações do Paciente */}
        <Section title="Informações do Paciente">
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Nome do Paciente</Text>
            <Text style={styles.cardText}>{briefing.pacienteNome}</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Perfil Comportamental</Text>
            <ProfileBadge profile={briefing.perfilComportamental} />
            <Text style={[styles.cardText, { marginTop: 6 }]}>
              {getProfileDescription(briefing.perfilComportamental)}
            </Text>
          </View>
        </Section>

        {/* Rodapé */}
        <Footer />
      </Page>

      {/* Páginas das Fases */}
      {briefing.fases.map((fase, faseIndex) => (
        <Page key={faseIndex} size="A4" style={styles.page}>
          {/* Badge da Fase */}
          <FaseBadge numero={fase.numero} titulo={fase.titulo} />

          <View style={{ marginBottom: 10 }}>
            <Text style={[styles.textBold, { fontSize: 11 }]}>
              Duração Total: {fase.duracaoTotal}
            </Text>
          </View>

          {/* Etapas da Fase */}
          {fase.etapas.map((etapa, etapaIndex) => (
            <View key={etapaIndex} style={{ marginBottom: 20 }} break={etapaIndex > 0}>
              {/* Cabeçalho da Etapa */}
              <StepHeader
                number={etapa.numero}
                title={etapa.titulo}
                duration={etapa.duracao}
              />

              {/* Tom de Voz */}
              <View style={{ marginBottom: 6 }}>
                <Text style={styles.textBold}>Tom de Voz:</Text>
                <Text style={styles.text}>{etapa.tomDeVoz}</Text>
              </View>

              {/* Objetivo */}
              <View style={{ marginBottom: 6 }}>
                <Text style={styles.textBold}>Objetivo:</Text>
                <Text style={styles.text}>{etapa.objetivo}</Text>
              </View>

              {/* Dica Importante */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>💡 Dica Importante</Text>
                <Text style={styles.cardText}>{etapa.dicaImportante}</Text>
              </View>

              {/* Script Exato */}
              <ScriptBox label="📝 Script Palavra-por-Palavra" text={etapa.scriptExato} />

              {/* Erros Fatais */}
              {etapa.errosFatais && etapa.errosFatais.length > 0 && (
                <ErrorsList errors={etapa.errosFatais} />
              )}

              {/* Checklist de Validação */}
              {etapa.checklistValidacao && etapa.checklistValidacao.length > 0 && (
                <View style={{ marginTop: 8 }}>
                  <Text style={[styles.textBold, { marginBottom: 4 }]}>
                    ✅ Checklist de Validação:
                  </Text>
                  <Checklist items={etapa.checklistValidacao} />
                </View>
              )}
            </View>
          ))}

          {/* Rodapé */}
          <Footer />
        </Page>
      ))}

      {/* Página Final: Resumo */}
      <Page size="A4" style={styles.page}>
        <Header title="Resumo e Recomendações Finais" />

        <Section title="Sobre o Perfil Comportamental">
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {briefing.perfilComportamental}
            </Text>
            <Text style={styles.cardText}>
              {getDetailedProfileInfo(briefing.perfilComportamental)}
            </Text>
          </View>
        </Section>

        <Section title="Pontos-Chave para o Sucesso">
          <View style={styles.card}>
            <Text style={styles.cardText}>
              ✓ Personalize cada interação usando o nome do paciente frequentemente{'\n'}
              ✓ Adapte o tom de voz ao perfil comportamental identificado{'\n'}
              ✓ Siga os scripts como um guia, mas mantenha naturalidade{'\n'}
              ✓ Anote palavras exatas do paciente sobre dores e desejos{'\n'}
              ✓ Use pausas estratégicas e silêncio para reflexão{'\n'}
              ✓ Valide cada etapa com o checklist antes de prosseguir{'\n'}
              ✓ Evite os erros fatais listados em cada etapa
            </Text>
          </View>
        </Section>

        <Section title="Estrutura da Consulta">
          <View style={styles.card}>
            <Text style={styles.cardText}>
              📍 FASE 1 - Conexão Inicial (0-10 min): Rapport e acolhimento{'\n'}
              📍 FASE 2 - Mapeamento Emocional (12-30 min): Dores e desejos{'\n'}
              📍 FASE 3 - Direcionamento Educativo (30-50 min): Protocolo e autoridade{'\n'}
              📍 FASE 4 - Negociação e Fechamento (50-75 min): Valor e decisão
            </Text>
          </View>
        </Section>

        <Footer />
      </Page>
    </Document>
  );
}

// ====================================================
// FUNÇÕES AUXILIARES
// ====================================================

function getProfileDescription(profile: string): string {
  const descriptions = {
    'Dominante': 'Focado em resultados, quer solução rápida, direto ao ponto. Use linguagem objetiva e mostre eficiência.',
    'Influente': 'Emocional, quer se sentir especial, gosta de atenção. Use linguagem calorosa e crie conexão pessoal.',
    'Estável': 'Busca segurança, quer garantias, precisa de tempo. Use linguagem tranquila e demonstre confiabilidade.',
    'Analítico': 'Detalhista, quer dados e fatos, precisa de lógica. Use linguagem técnica e apresente evidências.',
  };
  return descriptions[profile as keyof typeof descriptions] || 'Perfil não identificado.';
}

function getDetailedProfileInfo(profile: string): string {
  const info = {
    'Dominante': 'Pacientes Dominantes valorizam eficiência e resultados. Vão direto ao ponto, não gostam de "enrolação". Use linguagem direta, mostre competência técnica, apresente cronograma claro. Evite: excesso de detalhes emocionais, demora na apresentação de soluções, indecisão.',
    'Influente': 'Pacientes Influentes buscam conexão emocional e reconhecimento. Querem se sentir únicos e especiais. Use histórias inspiradoras, mostre entusiasmo, celebre a decisão deles. Evite: frieza, formalidade excessiva, foco apenas em dados técnicos.',
    'Estável': 'Pacientes Estáveis precisam de segurança e tempo para decidir. Valorizam relacionamentos de longo prazo e garantias. Use tom calmo, demonstre paciência, ofereça suporte contínuo. Evite: pressão por decisão rápida, mudanças bruscas, incertezas.',
    'Analítico': 'Pacientes Analíticos querem informações detalhadas e lógica. Pesquisam bastante antes de decidir. Use dados, estudos, explicações técnicas detalhadas. Evite: exageros emocionais, falta de embasamento, respostas vagas.',
  };
  return info[profile as keyof typeof info] || 'Informação não disponível.';
}
