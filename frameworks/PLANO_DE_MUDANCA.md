# Plano de Mudanças - Med Briefing 2.0

## Visão Geral

Este documento descreve o plano de implementação para três novas funcionalidades principais:

1. **Edição Manual de Campos** - Permitir correção de dados do Briefing e Consulta
2. **Aba Lateral de Cliente** - Gestão centralizada de dados do paciente
3. **Análise de Aderência ao Briefing** - Comparação entre planejado vs executado
4. **Estudo de Call** - Análise pedagógica de vendas realizadas ou perdidas

---

## FASE 1: Edição Manual de Campos

### Problema
A IA pode não entender corretamente nomes de protocolos, valores, ou outros dados específicos. O médico precisa poder corrigir esses campos manualmente.

### Solução

#### 1.1 Componentes a Criar

```
src/components/editable/
├── EditableField.tsx          # Campo editável inline
├── EditableSection.tsx        # Seção com múltiplos campos editáveis
├── EditableBriefing.tsx       # Wrapper para edição do Briefing SPIN
└── EditableAnalysis.tsx       # Wrapper para edição da Análise de Performance
```

#### 1.2 EditableField.tsx

**Funcionalidade:**
- Exibe valor atual com ícone de lápis ao lado
- Ao clicar, transforma em input/textarea editável
- Botões de confirmar (✓) e cancelar (✗)
- Salva alteração no banco de dados
- Mantém histórico de edições (opcional)

**Props:**
```typescript
interface EditableFieldProps {
  value: string
  fieldPath: string          // Ex: "resumoExecutivo.protocolo"
  fieldType: 'text' | 'textarea' | 'number' | 'currency'
  onSave: (newValue: string, fieldPath: string) => Promise<void>
  label?: string
  placeholder?: string
  maxLength?: number
  disabled?: boolean
}
```

**Visual:**
```
┌─────────────────────────────────────────┐
│ Protocolo: Harmonização Facial  [✏️]    │
│                                         │
│ (ao clicar no ✏️)                       │
│                                         │
│ Protocolo: [____________________] [✓][✗]│
└─────────────────────────────────────────┘
```

#### 1.3 Campos Editáveis no Briefing SPIN

| Seção | Campos |
|-------|--------|
| Cabeçalho | Nome do paciente, Idade |
| Resumo Executivo | Protocolo, Valor, Queixa principal |
| Perfil Comportamental | Tipo DISC (dropdown) |
| Cada Etapa | Script exato, Tom de voz, Objetivo |
| Medos | Descrição, Impacto |

#### 1.4 Campos Editáveis na Análise de Performance

| Seção | Campos |
|-------|--------|
| Cabeçalho | Nome do paciente, Outcome, Ticket value |
| Sumário Executivo | Diagnóstico principal, Protocolo |
| Cada Etapa | Score (0-10), O que foi dito, O que deveria ter sido dito |
| Observações Críticas | Texto livre |

#### 1.5 Serviço de Edição

```typescript
// src/lib/edit-service.ts

interface EditHistory {
  id: string
  analysisId: string
  fieldPath: string
  oldValue: string
  newValue: string
  editedAt: Date
  editedBy: string
}

// Funções
async function updateBriefingField(briefingId: string, fieldPath: string, newValue: any): Promise<void>
async function updateAnalysisField(analysisId: string, fieldPath: string, newValue: any): Promise<void>
async function getEditHistory(analysisId: string): Promise<EditHistory[]>
```

#### 1.6 Migração de Banco de Dados

```sql
-- Nova tabela para histórico de edições
CREATE TABLE edit_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_id UUID REFERENCES saved_analyses(id) ON DELETE CASCADE,
  analysis_type TEXT NOT NULL, -- 'briefing_spin' | 'performance_analysis'
  field_path TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT NOT NULL,
  edited_at TIMESTAMPTZ DEFAULT NOW(),
  edited_by UUID REFERENCES auth.users(id)
);

-- Índices
CREATE INDEX idx_edit_history_analysis ON edit_history(analysis_id);
CREATE INDEX idx_edit_history_date ON edit_history(edited_at DESC);
```

#### 1.7 Integração nos Viewers Existentes

**BriefingSpinViewer.tsx:**
- Adicionar prop `editable?: boolean`
- Quando `editable=true`, campos ficam editáveis
- Botão "Modo Edição" no header

**PerformanceLostSaleViewer.tsx:**
- Mesma abordagem
- Adicionar validação de scores (0-10)

---

## FASE 2: Aba Lateral de Cliente (Painel do Paciente)

### Conceito
Uma aba lateral (drawer) que centraliza todas as informações de um paciente específico, permitindo:
- Cadastrar dados do cliente
- Criar Briefing SPIN
- Ver gravações associadas
- Selecionar gravação para análise de aderência
- Estudar calls de venda

### 2.1 Componentes a Criar

```
src/components/patient-panel/
├── PatientPanel.tsx           # Drawer lateral principal
├── PatientHeader.tsx          # Cabeçalho com nome e foto
├── PatientDataForm.tsx        # Formulário de dados do cliente
├── PatientBriefingSection.tsx # Seção de briefings do paciente
├── PatientRecordingsSection.tsx # Seção de gravações
├── PatientAnalysisSection.tsx # Seção de análises
└── BriefingAdherenceSelector.tsx # Seletor de briefing+gravação para aderência
```

### 2.2 PatientPanel.tsx (Drawer Principal)

**Visual:**
```
┌──────────────────────────────────────────────────────────┐
│ [←] Maria Silva                              [⚙️] [✕]    │
├──────────────────────────────────────────────────────────┤
│                                                          │
│  📋 DADOS DO CLIENTE                         [Editar]    │
│  ┌────────────────────────────────────────────────────┐  │
│  │ Nome: Maria Silva                                  │  │
│  │ Idade: 45 anos                                     │  │
│  │ Telefone: (11) 99999-9999                          │  │
│  │ Queixa Principal: Flacidez facial                  │  │
│  │ Histórico: Botox há 2 anos                         │  │
│  └────────────────────────────────────────────────────┘  │
│                                                          │
│  📝 BRIEFING SPIN                                        │
│  ┌────────────────────────────────────────────────────┐  │
│  │ ✅ Briefing criado em 10/12/2024                   │  │
│  │    Protocolo: Harmonização Facial                  │  │
│  │    [Ver Briefing] [Editar] [Novo Briefing]         │  │
│  └────────────────────────────────────────────────────┘  │
│                                                          │
│  🎙️ GRAVAÇÕES                                            │
│  ┌────────────────────────────────────────────────────┐  │
│  │ 📼 Consulta 10/12/2024 - 45min  [▶️] [📊]          │  │
│  │ 📼 Retorno 15/12/2024 - 20min   [▶️] [📊]          │  │
│  │                                                    │  │
│  │ [+ Nova Gravação]                                  │  │
│  └────────────────────────────────────────────────────┘  │
│                                                          │
│  📊 ANÁLISE DE ADERÊNCIA                                 │
│  ┌────────────────────────────────────────────────────┐  │
│  │ Compare o Briefing com uma Consulta realizada:     │  │
│  │                                                    │  │
│  │ Briefing: [Briefing 10/12/2024        ▼]          │  │
│  │ Gravação: [Consulta 10/12/2024        ▼]          │  │
│  │                                                    │  │
│  │ [🔍 Analisar Aderência]                            │  │
│  └────────────────────────────────────────────────────┘  │
│                                                          │
│  📚 ESTUDAR CALL                                         │
│  ┌────────────────────────────────────────────────────┐  │
│  │ Selecione uma gravação para estudo pedagógico:     │  │
│  │                                                    │  │
│  │ [Consulta 10/12/2024 - Venda Perdida ▼]           │  │
│  │                                                    │  │
│  │ [📖 Estudar Esta Call]                             │  │
│  └────────────────────────────────────────────────────┘  │
│                                                          │
└──────────────────────────────────────────────────────────┘
```

### 2.3 Estrutura de Dados do Paciente

```typescript
// src/lib/patient-types.ts

interface Patient {
  id: string
  userId: string
  name: string
  age?: number
  phone?: string
  email?: string
  mainComplaint?: string
  medicalHistory?: string
  notes?: string
  createdAt: Date
  updatedAt: Date
}

interface PatientBriefing {
  id: string
  patientId: string
  briefingData: BriefingSpin
  createdAt: Date
  updatedAt: Date
}

interface PatientRecording {
  id: string
  patientId: string
  recordingUrl: string
  transcriptionUrl?: string
  transcription?: string
  duration: number
  outcome?: 'Venda Realizada' | 'Venda Perdida' | 'Pendente'
  createdAt: Date
}
```

### 2.4 Migração de Banco de Dados

```sql
-- Tabela de pacientes
CREATE TABLE patients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  age INTEGER,
  phone TEXT,
  email TEXT,
  main_complaint TEXT,
  medical_history TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Índices
CREATE INDEX idx_patients_user ON patients(user_id);
CREATE INDEX idx_patients_name ON patients(name);

-- Atualizar tabela de gravações para referenciar paciente
ALTER TABLE recordings ADD COLUMN patient_id UUID REFERENCES patients(id);

-- Atualizar tabela de saved_analyses para referenciar paciente
ALTER TABLE saved_analyses ADD COLUMN patient_id UUID REFERENCES patients(id);

-- RLS
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own patients" ON patients
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own patients" ON patients
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own patients" ON patients
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own patients" ON patients
  FOR DELETE USING (auth.uid() = user_id);
```

### 2.5 Serviço de Pacientes

```typescript
// src/lib/patient-service.ts

// CRUD de pacientes
async function createPatient(data: Omit<Patient, 'id' | 'createdAt' | 'updatedAt'>): Promise<Patient>
async function getPatients(userId: string): Promise<Patient[]>
async function getPatient(patientId: string): Promise<Patient>
async function updatePatient(patientId: string, data: Partial<Patient>): Promise<Patient>
async function deletePatient(patientId: string): Promise<void>

// Relacionamentos
async function getPatientBriefings(patientId: string): Promise<SavedAnalysis[]>
async function getPatientRecordings(patientId: string): Promise<Recording[]>
async function getPatientAnalyses(patientId: string): Promise<SavedAnalysis[]>
```

### 2.6 Hook do Painel

```typescript
// src/hooks/usePatientPanel.ts

interface UsePatientPanelReturn {
  isOpen: boolean
  selectedPatient: Patient | null
  openPanel: (patientId: string) => void
  closePanel: () => void
  refreshPatient: () => Promise<void>
}

function usePatientPanel(): UsePatientPanelReturn
```

### 2.7 Integração na Sidebar

Adicionar botão "Pacientes" na sidebar que abre lista de pacientes.
Ao clicar em um paciente, abre o PatientPanel.

---

## FASE 3: Análise de Aderência ao Briefing

### Conceito
Comparar o Briefing SPIN (planejamento) com a transcrição da consulta real para medir quanto do planejado foi realmente executado.

### 3.1 Componentes a Criar

```
src/components/briefing-adherence/
├── BriefingAdherenceViewer.tsx    # Visualização completa
├── AdherenceScoreCard.tsx         # Card com % de aderência
├── AdherenceComparison.tsx        # Comparação lado a lado
├── AdherenceSuggestions.tsx       # O que faltou cobrir
└── AdherenceDetailByStage.tsx     # Detalhes por etapa
```

### 3.2 Estrutura de Dados

```typescript
// src/lib/briefing-adherence-types.ts

interface BriefingAdherenceAnalysis {
  // Scores gerais
  overallAdherenceScore: number        // 0-100%
  informationUsageScore: number        // % de info do briefing usada
  scriptAdherenceScore: number         // % de scripts seguidos

  // Resumo executivo
  executiveSummary: {
    totalItemsPlanned: number
    totalItemsExecuted: number
    totalItemsMissed: number
    keyAchievements: string[]          // O que foi bem executado
    criticalMisses: string[]           // O que faltou crítico
    overallAssessment: string          // Avaliação geral
  }

  // Análise por fase do briefing
  phaseAnalysis: BriefingPhaseAdherence[]

  // Informações específicas
  informationUsage: {
    usedFromBriefing: InformationItem[]    // Info do briefing que foi usada
    missedFromBriefing: InformationItem[]  // Info do briefing que não foi usada
    addedDuringConsultation: string[]      // Info nova que surgiu na consulta
  }

  // Recomendações
  recommendations: {
    forNextConsultation: string[]      // O que fazer na próxima
    trainingFocus: string[]            // Pontos para treinar
    processImprovements: string[]      // Melhorias no processo
  }
}

interface BriefingPhaseAdherence {
  phaseNumber: number
  phaseName: string
  adherenceScore: number               // 0-100%

  plannedActions: string[]             // O que estava planejado
  executedActions: string[]            // O que foi executado
  missedActions: string[]              // O que faltou

  scriptComparison: {
    plannedScript: string
    actualScript: string               // Extraído da transcrição
    similarity: number                 // 0-100%
    feedback: string
  }
}

interface InformationItem {
  category: string                     // Ex: "Dor do paciente", "Objeção", "Protocolo"
  content: string
  wasUsed: boolean
  context?: string                     // Onde/como foi usado na consulta
}
```

### 3.3 Serviço de Análise de Aderência

```typescript
// src/lib/briefing-adherence-service.ts

async function analyzeBriefingAdherence(
  briefing: BriefingSpin,
  transcription: string,
  patientName: string
): Promise<BriefingAdherenceAnalysis>
```

**Prompt para Gemini API:**

```
Você é um especialista em análise de vendas consultivas médicas.

Sua tarefa é comparar um BRIEFING DE PLANEJAMENTO com a TRANSCRIÇÃO REAL de uma consulta
para medir a ADERÊNCIA - ou seja, quanto do que foi planejado foi realmente executado.

## BRIEFING PLANEJADO:
${JSON.stringify(briefing)}

## TRANSCRIÇÃO DA CONSULTA REAL:
${transcription}

## INSTRUÇÕES:

1. ANÁLISE DE INFORMAÇÕES:
   - Identifique CADA informação específica do briefing (dores, objeções, protocolo, valores)
   - Verifique se essa informação foi USADA na consulta real
   - Classifique como: USADO, NÃO USADO, ou PARCIALMENTE USADO

2. ANÁLISE DE SCRIPTS:
   - Compare os scripts planejados com o que foi realmente dito
   - Calcule similaridade (não precisa ser literal, mas o SENTIDO)
   - Identifique adaptações inteligentes vs omissões problemáticas

3. ANÁLISE POR FASE:
   - Para cada fase do briefing, avalie a execução
   - Dê score de 0-100% de aderência
   - Liste o que foi feito vs o que faltou

4. SCORE GERAL:
   - Calcule % geral de aderência
   - Considere: informações usadas, scripts seguidos, fases completadas

5. RECOMENDAÇÕES:
   - O que priorizar na próxima consulta
   - Pontos específicos para treinar
   - Melhorias no processo de planejamento

## REGRAS:
- Seja ESPECÍFICO - cite trechos reais da transcrição
- Não seja genérico - use dados concretos
- Considere que adaptações inteligentes são POSITIVAS
- Omissões de informações críticas são NEGATIVAS
- O médico pode ter adicionado informações novas - isso é neutro/positivo

Retorne APENAS JSON válido no formato especificado.
```

### 3.4 Visual do Viewer

```
┌─────────────────────────────────────────────────────────────┐
│ 📊 ANÁLISE DE ADERÊNCIA AO BRIEFING                         │
│ Paciente: Maria Silva | Data: 10/12/2024                    │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │           SCORE DE ADERÊNCIA GERAL                  │   │
│  │                                                     │   │
│  │                    ████████░░                       │   │
│  │                      78%                            │   │
│  │                                                     │   │
│  │  Informações: 85%  │  Scripts: 72%  │  Fases: 80%  │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  📋 RESUMO EXECUTIVO                                        │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ • 17 de 20 informações do briefing foram utilizadas │   │
│  │ • 4 de 5 fases foram executadas conforme planejado  │   │
│  │ • Fase 3 (Apresentação de Valor) teve menor aderência│  │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ✅ O QUE FOI BEM EXECUTADO                                 │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ • Rapport inicial seguiu script com personalização  │   │
│  │ • Dores identificadas no briefing foram exploradas  │   │
│  │ • Objeção de preço foi antecipada corretamente      │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ⚠️ O QUE FALTOU COBRIR                                     │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ • Não mencionou o medo de "ficar artificial"        │   │
│  │ • Comparação com concorrentes não foi feita         │   │
│  │ • Urgência de fechamento não foi criada             │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  📊 ADERÊNCIA POR FASE                                      │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ Fase 1 - Rapport          ████████████░░  92%       │   │
│  │ Fase 2 - Investigação     █████████░░░░░  70%       │   │
│  │ Fase 3 - Apresentação     ██████░░░░░░░░  55%       │   │
│  │ Fase 4 - Objeções         █████████████░  95%       │   │
│  │ Fase 5 - Fechamento       ████████░░░░░░  65%       │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  💡 RECOMENDAÇÕES                                           │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ Para próxima consulta:                              │   │
│  │ • Incluir menção ao medo de resultado artificial    │   │
│  │ • Trabalhar mais a urgência no fechamento           │   │
│  │                                                     │   │
│  │ Pontos para treinar:                                │   │
│  │ • Técnica de apresentação de valor                  │   │
│  │ • Criação de urgência sem pressão                   │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  [📥 Exportar PDF] [💾 Salvar] [🔄 Reanalisar]              │
└─────────────────────────────────────────────────────────────┘
```

---

## FASE 4: Estudo de Call (Análise Pedagógica)

### Conceito
Permitir que o médico "estude" uma call de venda (realizada ou perdida) de forma pedagógica, entendendo momento a momento o que aconteceu e o que poderia ser diferente.

### 4.1 Componentes a Criar

```
src/components/call-study/
├── CallStudyViewer.tsx           # Visualização principal
├── CallTimeline.tsx              # Timeline da call
├── CallMomentCard.tsx            # Card de cada momento
├── CallTranscriptPlayer.tsx      # Player sincronizado com transcrição
├── CallLearningPoints.tsx        # Pontos de aprendizado
└── CallSimulator.tsx             # Simulador de resposta alternativa
```

### 4.2 Estrutura de Dados

```typescript
// src/lib/call-study-types.ts

interface CallStudy {
  // Metadados
  id: string
  patientName: string
  outcome: 'Venda Realizada' | 'Venda Perdida'
  duration: number
  studiedAt: Date

  // Visão geral
  overview: {
    mainTheme: string                  // Tema central da consulta
    emotionalJourney: string           // Jornada emocional do paciente
    turningPoints: string[]            // Momentos decisivos
    finalOutcome: string               // Como terminou
  }

  // Timeline detalhada
  timeline: CallMoment[]

  // Análise de padrões
  patterns: {
    whatWorked: PatternAnalysis[]      // Padrões que funcionaram
    whatDidntWork: PatternAnalysis[]   // Padrões que não funcionaram
    missedOpportunities: string[]      // Oportunidades perdidas
  }

  // Pontos de aprendizado
  learningPoints: LearningPoint[]

  // Exercícios práticos
  exercises: CallExercise[]
}

interface CallMoment {
  timestamp: string                    // "00:05:30"
  phase: string                        // "Investigação"
  type: 'positive' | 'negative' | 'neutral' | 'critical'

  // O que aconteceu
  whatHappened: {
    doctorSaid: string                 // Fala do médico
    patientResponse: string            // Resposta do paciente
    emotionalState: string             // Estado emocional do paciente
  }

  // Análise
  analysis: {
    whyItMatters: string               // Por que esse momento importa
    impact: string                     // Impacto no resultado
    technique: string                  // Técnica usada (ou que deveria ser usada)
  }

  // Alternativa
  alternative?: {
    whatCouldBeSaid: string            // O que poderia ser dito diferente
    expectedResponse: string           // Resposta esperada
    whyBetter: string                  // Por que seria melhor
  }
}

interface LearningPoint {
  title: string
  category: 'Rapport' | 'Investigação' | 'Apresentação' | 'Objeções' | 'Fechamento'
  description: string
  exampleFromCall: string              // Exemplo tirado dessa call
  bestPractice: string                 // A melhor prática
  practiceExercise: string             // Exercício para praticar
}

interface CallExercise {
  title: string
  scenario: string                     // Cenário do exercício
  yourTask: string                     // O que o médico deve fazer
  sampleAnswer: string                 // Resposta modelo
  tips: string[]                       // Dicas
}
```

### 4.3 Serviço de Estudo de Call

```typescript
// src/lib/call-study-service.ts

async function generateCallStudy(
  transcription: string,
  outcome: 'Venda Realizada' | 'Venda Perdida',
  patientName: string,
  briefing?: BriefingSpin              // Opcional - se tiver o briefing
): Promise<CallStudy>
```

### 4.4 Visual do Viewer

```
┌─────────────────────────────────────────────────────────────┐
│ 📚 ESTUDO DE CALL - Maria Silva                             │
│ Venda Perdida | 45 minutos | 10/12/2024                     │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  🎯 VISÃO GERAL                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ Tema Central: Paciente interessada em harmonização  │   │
│  │ mas com forte objeção de preço e medo de resultado  │   │
│  │ artificial.                                         │   │
│  │                                                     │   │
│  │ Jornada Emocional: Começou empolgada → ficou       │   │
│  │ desconfiada na apresentação de valor → fechou com  │   │
│  │ "vou pensar" após não ter urgência criada.         │   │
│  │                                                     │   │
│  │ Momentos Decisivos:                                 │   │
│  │ • 12:30 - Objeção de preço não foi bem tratada     │   │
│  │ • 25:00 - Medo de resultado artificial ignorado    │   │
│  │ • 38:00 - Não houve tentativa de fechamento        │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  📍 TIMELINE DA CONSULTA                                    │
│  ┌─────────────────────────────────────────────────────┐   │
│  │                                                     │   │
│  │  ●────●────●────●────●────●────●────●────●         │   │
│  │  0    5   10   15   20   25   30   35   40         │   │
│  │  ↑         ↑              ↑         ↑              │   │
│  │  ✓         ⚠️              ❌         ❌              │   │
│  │                                                     │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ⏱️ MOMENTO SELECIONADO: 12:30                              │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ 🏷️ Fase: Apresentação de Valor                      │   │
│  │ 🚨 Tipo: CRÍTICO                                    │   │
│  │                                                     │   │
│  │ 👨‍⚕️ Médico disse:                                    │   │
│  │ "O procedimento completo fica em R$ 15.000..."      │   │
│  │                                                     │   │
│  │ 👩 Paciente respondeu:                               │   │
│  │ "Nossa, é bem mais caro do que eu imaginava..."     │   │
│  │ (Estado: Desconfiada/Recuando)                      │   │
│  │                                                     │   │
│  │ 📊 Análise:                                         │   │
│  │ O valor foi apresentado de forma direta sem antes  │   │
│  │ construir percepção de valor suficiente. A paciente│   │
│  │ não tinha entendido o ROI emocional do tratamento. │   │
│  │                                                     │   │
│  │ 💡 O que poderia ser dito:                          │   │
│  │ "Antes de falar de investimento, deixa eu te       │   │
│  │ mostrar o que está incluso e por que esse          │   │
│  │ tratamento vai resolver exatamente o que você me   │   │
│  │ contou sobre [dor específica]..."                  │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  🎓 PONTOS DE APRENDIZADO                                   │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ 1. Construir Valor Antes do Preço                   │   │
│  │    Sempre ancore o valor percebido antes de        │   │
│  │    mencionar números. Use a fórmula: Problema →    │   │
│  │    Solução → Transformação → Investimento          │   │
│  │                                                     │   │
│  │ 2. Tratar Medo de Resultado Artificial              │   │
│  │    Quando identificar esse medo, mostre antes/     │   │
│  │    depois de casos similares e enfatize o          │   │
│  │    conceito de "realçar a beleza natural"          │   │
│  │                                                     │   │
│  │ 3. Criar Urgência Sem Pressão                       │   │
│  │    Use gatilhos como agenda limitada ou condição   │   │
│  │    especial com prazo para incentivar decisão      │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  🏋️ EXERCÍCIO PRÁTICO                                       │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ Cenário: A paciente acabou de perguntar "quanto    │   │
│  │ custa?" logo após você explicar o procedimento.    │   │
│  │                                                     │   │
│  │ Sua tarefa: Construa valor antes de revelar o      │   │
│  │ preço usando as dores que ela mencionou.           │   │
│  │                                                     │   │
│  │ [Ver Resposta Modelo]                               │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  [📥 Exportar PDF] [💾 Salvar] [🔊 Ouvir Momento]           │
└─────────────────────────────────────────────────────────────┘
```

---

## FASE 5: Integração e Fluxo Completo

### 5.1 Novo Menu da Sidebar

```
┌─────────────────────────┐
│ 🏠 Dashboard            │
│ 📝 Briefings            │
│ 🎙️ Gravações            │
│ 👥 Pacientes      [NEW] │ ← Abre lista de pacientes
│ 📊 Análises             │
│ 📚 Estudo de Calls [NEW]│ ← Lista de calls estudadas
│ 📋 Scripts              │
│ ⚙️ Configurações        │
└─────────────────────────┘
```

### 5.2 Fluxo de Uso Típico

```
1. Médico cadastra novo paciente (👥 Pacientes → + Novo)
   ↓
2. Cria Briefing SPIN para o paciente (no painel lateral)
   ↓
3. Realiza consulta e grava (🎙️ Gravações)
   ↓
4. Sistema transcreve automaticamente
   ↓
5. No painel do paciente, seleciona:
   - Briefing criado
   - Gravação da consulta
   ↓
6. Clica em "Analisar Aderência"
   ↓
7. Vê relatório de % de uso das informações
   ↓
8. Pode também "Estudar a Call" para aprendizado
   ↓
9. Dashboard atualiza com novas métricas
```

### 5.3 Novas Páginas

| Rota | Componente | Descrição |
|------|------------|-----------|
| `/pacientes` | `PatientsPage.tsx` | Lista de pacientes |
| `/pacientes/:id` | Abre `PatientPanel` | Painel lateral do paciente |
| `/aderencia/:id` | `BriefingAdherencePage.tsx` | Análise de aderência |
| `/estudo-call/:id` | `CallStudyPage.tsx` | Estudo de call |

---

## FASE 6: Cronograma de Implementação

### Sprint 1: Edição Manual (Fundação)
- [ ] Criar `EditableField.tsx`
- [ ] Criar `EditableSection.tsx`
- [ ] Integrar em `BriefingSpinViewer.tsx`
- [ ] Integrar em `PerformanceLostSaleViewer.tsx`
- [ ] Criar migração de `edit_history`
- [ ] Criar `edit-service.ts`
- [ ] Testes manuais

### Sprint 2: Painel de Pacientes
- [ ] Criar migração de `patients`
- [ ] Criar `patient-service.ts`
- [ ] Criar `PatientPanel.tsx` e subcomponentes
- [ ] Criar `PatientsPage.tsx`
- [ ] Integrar na Sidebar
- [ ] Vincular gravações e análises a pacientes
- [ ] Testes manuais

### Sprint 3: Análise de Aderência
- [ ] Criar tipos em `briefing-adherence-types.ts`
- [ ] Criar `briefing-adherence-service.ts` com prompt
- [ ] Criar `BriefingAdherenceViewer.tsx` e subcomponentes
- [ ] Integrar no `PatientPanel.tsx`
- [ ] Criar página `/aderencia/:id`
- [ ] Exportação PDF
- [ ] Testes manuais

### Sprint 4: Estudo de Call
- [ ] Criar tipos em `call-study-types.ts`
- [ ] Criar `call-study-service.ts` com prompt
- [ ] Criar `CallStudyViewer.tsx` e subcomponentes
- [ ] Criar `CallTimeline.tsx` interativo
- [ ] Integrar no `PatientPanel.tsx`
- [ ] Criar página `/estudo-call/:id`
- [ ] Exportação PDF
- [ ] Testes manuais

### Sprint 5: Polish e Integração
- [ ] Atualizar Dashboard com novas métricas
- [ ] Adicionar filtros por paciente
- [ ] Melhorar UX de navegação
- [ ] Testes de integração
- [ ] Documentação
- [ ] Deploy

---

## Arquivos a Criar (Resumo)

### Componentes
```
src/components/
├── editable/
│   ├── EditableField.tsx
│   ├── EditableSection.tsx
│   ├── EditableBriefing.tsx
│   └── EditableAnalysis.tsx
├── patient-panel/
│   ├── PatientPanel.tsx
│   ├── PatientHeader.tsx
│   ├── PatientDataForm.tsx
│   ├── PatientBriefingSection.tsx
│   ├── PatientRecordingsSection.tsx
│   ├── PatientAnalysisSection.tsx
│   └── BriefingAdherenceSelector.tsx
├── briefing-adherence/
│   ├── BriefingAdherenceViewer.tsx
│   ├── AdherenceScoreCard.tsx
│   ├── AdherenceComparison.tsx
│   ├── AdherenceSuggestions.tsx
│   └── AdherenceDetailByStage.tsx
└── call-study/
    ├── CallStudyViewer.tsx
    ├── CallTimeline.tsx
    ├── CallMomentCard.tsx
    ├── CallTranscriptPlayer.tsx
    ├── CallLearningPoints.tsx
    └── CallSimulator.tsx
```

### Serviços
```
src/lib/
├── edit-service.ts
├── patient-service.ts
├── patient-types.ts
├── briefing-adherence-service.ts
├── briefing-adherence-types.ts
├── call-study-service.ts
└── call-study-types.ts
```

### Páginas
```
src/pages/
├── PatientsPage.tsx
├── BriefingAdherencePage.tsx
└── CallStudyPage.tsx
```

### Hooks
```
src/hooks/
└── usePatientPanel.ts
```

### Migrações
```
supabase/migrations/
├── XXXXXX_add_edit_history.sql
├── XXXXXX_add_patients_table.sql
└── XXXXXX_link_recordings_to_patients.sql
```

---

## Considerações Técnicas

### Performance
- Lazy loading para componentes pesados
- Virtualização para listas longas de pacientes
- Cache de análises já geradas
- Debounce em campos editáveis

### Segurança
- RLS em todas as novas tabelas
- Validação de inputs no frontend e backend
- Sanitização de dados antes de salvar

### UX
- Feedback visual em todas as ações
- Loading states claros
- Tratamento de erros amigável
- Modo offline para visualização (cache)

### Escalabilidade
- Paginação em listas
- Índices adequados no banco
- Compressão de dados JSON grandes

---

## Próximos Passos

1. **Revisar este plano** com o stakeholder
2. **Priorizar** as funcionalidades (MVP vs Nice-to-have)
3. **Iniciar Sprint 1** com a edição manual de campos
4. **Validar UX** com usuário real após cada sprint

---

*Documento criado em: 11/12/2024*
*Versão: 1.0*
