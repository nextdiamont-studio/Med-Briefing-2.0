// Componentes reutilizáveis para geração de PDFs
// Usando @react-pdf/renderer para criar documentos PDF profissionais

import React from 'react';
import { Text, View, StyleSheet } from '@react-pdf/renderer';

// ====================================================
// ESTILOS BASE
// ====================================================

export const styles = StyleSheet.create({
  // Layout
  page: {
    padding: 40,
    fontSize: 10,
    fontFamily: 'Helvetica',
    backgroundColor: '#ffffff',
  },

  // Cabeçalho
  header: {
    marginBottom: 20,
    paddingBottom: 10,
    borderBottom: 2,
    borderBottomColor: '#3B82F6',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 5,
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#6B7280',
  },

  // Rodapé
  footer: {
    position: 'absolute',
    bottom: 30,
    left: 40,
    right: 40,
    borderTop: 1,
    borderTopColor: '#E5E7EB',
    paddingTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 8,
    color: '#9CA3AF',
  },

  // Seções
  section: {
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 8,
    paddingBottom: 4,
    borderBottom: 1,
    borderBottomColor: '#E5E7EB',
  },

  // Cards
  card: {
    padding: 12,
    marginBottom: 10,
    backgroundColor: '#F9FAFB',
    borderRadius: 4,
    border: 1,
    borderColor: '#E5E7EB',
  },
  cardTitle: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#374151',
    marginBottom: 6,
  },
  cardText: {
    fontSize: 9,
    color: '#6B7280',
    lineHeight: 1.4,
  },

  // Scripts
  scriptBox: {
    padding: 10,
    marginVertical: 8,
    backgroundColor: '#EFF6FF',
    border: 1,
    borderColor: '#BFDBFE',
    borderRadius: 4,
  },
  scriptLabel: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#1E40AF',
    marginBottom: 4,
  },
  scriptText: {
    fontSize: 9,
    color: '#1E3A8A',
    lineHeight: 1.5,
  },

  // Listas
  listItem: {
    flexDirection: 'row',
    marginBottom: 4,
    paddingLeft: 10,
  },
  listBullet: {
    width: 15,
    fontSize: 9,
    color: '#6B7280',
  },
  listText: {
    flex: 1,
    fontSize: 9,
    color: '#374151',
    lineHeight: 1.4,
  },

  // Erros
  errorBox: {
    padding: 8,
    marginVertical: 6,
    backgroundColor: '#FEF2F2',
    border: 1,
    borderColor: '#FECACA',
    borderRadius: 4,
  },
  errorTitle: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#991B1B',
    marginBottom: 3,
  },
  errorText: {
    fontSize: 8,
    color: '#7F1D1D',
    lineHeight: 1.4,
  },

  // Scores
  scoreCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    marginBottom: 15,
    backgroundColor: '#F0F9FF',
    border: 2,
    borderColor: '#3B82F6',
    borderRadius: 6,
  },
  scoreLabel: {
    fontSize: 11,
    color: '#1E40AF',
    fontWeight: 'bold',
  },
  scoreValue: {
    fontSize: 20,
    color: '#1E40AF',
    fontWeight: 'bold',
  },

  // Fases (cores específicas)
  faseBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginBottom: 8,
  },
  faseBadgeText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#ffffff',
  },

  // Checklist
  checklistItem: {
    flexDirection: 'row',
    marginBottom: 3,
    paddingLeft: 5,
  },
  checklistBox: {
    width: 12,
    height: 12,
    marginRight: 6,
    marginTop: 1,
    border: 1,
    borderColor: '#9CA3AF',
    borderRadius: 2,
  },
  checklistText: {
    flex: 1,
    fontSize: 8,
    color: '#4B5563',
    lineHeight: 1.3,
  },

  // Etapas
  stepHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingBottom: 6,
    borderBottom: 1,
    borderBottomColor: '#D1D5DB',
  },
  stepTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#111827',
  },
  stepDuration: {
    fontSize: 9,
    color: '#6B7280',
    fontStyle: 'italic',
  },

  // Badges de perfil
  profileBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#DBEAFE',
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  profileBadgeText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#1E40AF',
  },

  // Texto genérico
  text: {
    fontSize: 9,
    color: '#374151',
    lineHeight: 1.4,
  },
  textBold: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  textSmall: {
    fontSize: 8,
    color: '#6B7280',
  },
});

// ====================================================
// COMPONENTES
// ====================================================

interface HeaderProps {
  title: string;
  subtitle?: string;
  date?: string;
}

export function Header({ title, subtitle, date }: HeaderProps) {
  const currentDate = date || new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <View style={styles.header}>
      <Text style={styles.headerTitle}>{title}</Text>
      {subtitle && <Text style={styles.headerSubtitle}>{subtitle}</Text>}
      <Text style={[styles.textSmall, { marginTop: 5 }]}>
        Gerado em {currentDate}
      </Text>
    </View>
  );
}

interface FooterProps {
  pageNumber?: number;
  totalPages?: number;
}

export function Footer({ pageNumber, totalPages }: FooterProps) {
  return (
    <View style={styles.footer} fixed>
      <Text>Gerado por Med Briefing 2.0</Text>
      {pageNumber && totalPages && (
        <Text>Página {pageNumber} de {totalPages}</Text>
      )}
    </View>
  );
}

interface SectionProps {
  title: string;
  children: React.ReactElement | React.ReactElement[];
}

export function Section({ title, children }: SectionProps) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

interface ScoreCardProps {
  label: string;
  score: number;
  maxScore?: number;
  color?: string;
}

export function ScoreCard({ label, score, maxScore = 10, color }: ScoreCardProps) {
  const percentage = (score / maxScore) * 100;
  let bgColor = '#F0F9FF';
  let borderColor = '#3B82F6';
  let textColor = '#1E40AF';

  if (percentage >= 80) {
    bgColor = '#F0FDF4';
    borderColor = '#10B981';
    textColor = '#065F46';
  } else if (percentage >= 60) {
    bgColor = '#FFFBEB';
    borderColor = '#F59E0B';
    textColor = '#92400E';
  } else if (percentage < 60) {
    bgColor = '#FEF2F2';
    borderColor = '#EF4444';
    textColor = '#991B1B';
  }

  return (
    <View style={[styles.scoreCard, { backgroundColor: bgColor, borderColor }]}>
      <Text style={[styles.scoreLabel, { color: textColor }]}>{label}</Text>
      <Text style={[styles.scoreValue, { color: textColor }]}>
        {score.toFixed(1)}/{maxScore}
      </Text>
    </View>
  );
}

interface ScriptBoxProps {
  label?: string;
  text: string;
}

export function ScriptBox({ label, text }: ScriptBoxProps) {
  return (
    <View style={styles.scriptBox}>
      {label && <Text style={styles.scriptLabel}>{label}</Text>}
      <Text style={styles.scriptText}>{text}</Text>
    </View>
  );
}

interface ListProps {
  items: string[];
  type?: 'bullet' | 'numbered';
}

export function List({ items, type = 'bullet' }: ListProps) {
  return (
    <View>
      {items.map((item, index) => (
        <View key={index} style={styles.listItem}>
          <Text style={styles.listBullet}>
            {type === 'bullet' ? '•' : `${index + 1}.`}
          </Text>
          <Text style={styles.listText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

interface ErrorsListProps {
  errors: string[];
  title?: string;
}

export function ErrorsList({ errors, title = 'Erros Fatais' }: ErrorsListProps) {
  if (errors.length === 0) return null;

  return (
    <View style={styles.errorBox}>
      <Text style={styles.errorTitle}>⚠️ {title}</Text>
      {errors.map((error, index) => (
        <Text key={index} style={styles.errorText}>
          • {error}
        </Text>
      ))}
    </View>
  );
}

interface ChecklistProps {
  items: string[];
}

export function Checklist({ items }: ChecklistProps) {
  return (
    <View style={{ marginTop: 6 }}>
      {items.map((item, index) => (
        <View key={index} style={styles.checklistItem}>
          <View style={styles.checklistBox} />
          <Text style={styles.checklistText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

interface StepHeaderProps {
  number: number;
  title: string;
  duration?: string;
}

export function StepHeader({ number, title, duration }: StepHeaderProps) {
  return (
    <View style={styles.stepHeader}>
      <Text style={styles.stepTitle}>
        Etapa {number}: {title}
      </Text>
      {duration && <Text style={styles.stepDuration}>{duration}</Text>}
    </View>
  );
}

interface ProfileBadgeProps {
  profile: string;
}

export function ProfileBadge({ profile }: ProfileBadgeProps) {
  return (
    <View style={styles.profileBadge}>
      <Text style={styles.profileBadgeText}>{profile}</Text>
    </View>
  );
}

interface FaseBadgeProps {
  numero: number;
  titulo: string;
}

export function FaseBadge({ numero, titulo }: FaseBadgeProps) {
  const colors = {
    1: '#3B82F6', // Azul
    2: '#A855F7', // Roxo
    3: '#10B981', // Verde
    4: '#F97316', // Laranja
  };

  const bgColor = colors[numero as keyof typeof colors] || colors[1];

  return (
    <View style={[styles.faseBadge, { backgroundColor: bgColor }]}>
      <Text style={styles.faseBadgeText}>
        FASE {numero}: {titulo}
      </Text>
    </View>
  );
}
