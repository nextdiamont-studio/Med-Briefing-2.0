# Relatório de Aderência ao Mapeamento de Perfil - Planejamento

## Visão Geral

Este documento descreve o planejamento para implementar um fluxo que permite:

1. Após ter um **Mapeamento de Perfil** do paciente criado
2. Adicionar um **áudio gravado** (call de atendimento)
3. Analisar a **aderência** - o quanto das informações do Mapeamento de Perfil foram utilizadas na call
4. Gerar um **Relatório de Venda** (Perdida ou Realizada)
5. O relatório terá uma **tag** indicando que é originário do "Mapeamento de Perfil"

---

## Arquitetura Atual (Contexto)

### Serviços Existentes Relevantes

| Serviço | Descrição | Localização |
|---------|-----------|-------------|
| `patient-profile-mapping-service.ts` | Gera mapeamento de perfil do paciente | `/src/lib/` |
| `patient-profile-mapping-db-service.ts` | CRUD do mapeamento no banco | `/src/lib/` |
| `briefing-adherence-service.ts` | Analisa aderência Briefing SPIN vs Transcrição | `/src/lib/` |
| `performance-analysis-service.ts` | Análise de venda perdida/realizada | `/src/lib/` |
| `recordings-service.ts` | CRUD de gravações | `/src/lib/` |
| `saved-analyses-service.ts` | Salva análises no banco | `/src/lib/` |

### Tipos Existentes

- `PatientProfileMapping` - Estrutura do mapeamento de perfil (em `patient-profile-mapping-types.ts`)
- `BriefingAdherenceAnalysis` - Resultado da análise de aderência (em `briefing-adherence-types.ts`)
- `PerformanceLostSaleAnalysis` - Resultado da análise de performance (em `types.ts`)

### Diferença do Fluxo Atual vs Novo

| Aspecto | Fluxo Atual (briefing-adherence) | Novo Fluxo (profile-adherence) |
|---------|----------------------------------|--------------------------------|
| Base de comparação | `BriefingSpin` | `PatientProfileMapping` |
| Entrada | Briefing pré-consulta | Mapeamento de perfil |
| Saída | Apenas aderência | Aderência + Relatório de Venda |
| Tag | Sem tag | Tag "Mapeamento de Perfil" |

---

## Diagrama do Fluxo

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    FLUXO: ADERÊNCIA AO MAPEAMENTO DE PERFIL                 │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  1. ProfileMappingPage                                                      │
│     └── Usuário visualiza Mapeamento de Perfil existente                    │
│                                                                             │
│  2. Botão "Analisar Aderência"                                              │
│     └── Abre modal para selecionar gravação                                 │
│                                                                             │
│  3. AdherenceAudioSelectModal                                               │
│     └── Lista gravações disponíveis (transcritas)                           │
│     └── Usuário seleciona uma gravação                                      │
│                                                                             │
│  4. ProfileAdherenceService                                                 │
│     └── Compara PatientProfileMapping vs Transcrição                        │
│     └── Gera ProfileAdherenceAnalysis                                       │
│                                                                             │
│  5. ProfileAdherenceViewer                                                  │
│     └── Exibe resultado da análise de aderência                             │
│     └── Botão "Gerar Relatório de Venda"                                    │
│                                                                             │
│  6. SaleReportModal                                                         │
│     └── Usuário define: Venda Realizada ou Venda Perdida                    │
│     └── Valor do ticket (se realizada)                                      │
│                                                                             │
│  7. ProfileSaleReportService                                                │
│     └── Gera relatório de venda com dados de aderência                      │
│     └── Adiciona tag: { source_type: 'profile_mapping' }                    │
│                                                                             │
│  8. Salvamento                                                              │
│     └── saved_analyses table com campos source_type e source_mapping_id     │
│     └── Tag visível na lista de análises                                    │
│                                                                             │
│  9. SavedAnalysesPage                                                       │
│     └── Badge "Via Mapeamento de Perfil"                                    │
│     └── Filtro por origem                                                   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Implementação Detalhada

### ETAPA 1: Criar Tipos para Aderência de Perfil

**Arquivo:** `src/lib/profile-adherence-types.ts` (já existe, expandir)

```typescript
// Tipos para Análise de Aderência ao Mapeamento de Perfil

export interface ProfileAdherenceAnalysis {
  // Scores gerais (0-100%)
  overallAdherenceScore: number;
  discProfileAdherence: number;       // Aderência à comunicação DISC
  spinUsageScore: number;             // Uso dos pontos SPIN
  strategicQuestionsScore: number;    // Uso das perguntas estratégicas
  fearsObjectionsScore: number;       // Abordagem de medos/objeções

  // Resumo executivo
  executiveSummary: ProfileAdherenceSummary;

  // Análise detalhada por seção do perfil
  sectionAnalysis: ProfileSectionAdherence[];

  // Uso de informações específicas
  informationUsage: ProfileInformationUsage;

  // Recomendações
  recommendations: ProfileAdherenceRecommendations;

  // Metadados
  metadata: ProfileAdherenceMetadata;
}

export interface ProfileAdherenceSummary {
  totalItemsFromProfile: number;
  totalItemsUsed: number;
  totalItemsMissed: number;
  adherenceLevel: 'excellent' | 'good' | 'moderate' | 'needs_improvement' | 'poor';
  discProfileUsed: string;             // Perfil DISC identificado na call
  discProfileExpected: string;         // Perfil DISC do mapeamento
  communicationMatch: boolean;         // Se comunicação foi adaptada ao perfil
  keyAchievements: string[];
  criticalMisses: string[];
  overallAssessment: string;
}

export interface ProfileSectionAdherence {
  sectionName: string;
  sectionTitle: string;
  adherenceScore: number;
  itemsAnalyzed: ProfileItemAnalysis[];
  sectionAssessment: string;
}

export interface ProfileItemAnalysis {
  item: string;
  category: string;
  wasUsed: boolean;
  usageQuality: 'excellent' | 'good' | 'partial' | 'poor' | 'not_used';
  evidence?: string;
  notes?: string;
}

export interface ProfileInformationUsage {
  // DISC
  discAdaptations: {
    expected: string[];
    applied: string[];
    missed: string[];
  };

  // SPIN
  spinPoints: {
    situation: { items: string[]; used: string[]; missed: string[] };
    problem: { items: string[]; used: string[]; missed: string[] };
    implication: { items: string[]; used: string[]; missed: string[] };
    needPayoff: { items: string[]; used: string[]; missed: string[] };
  };

  // Perguntas Estratégicas
  strategicQuestions: {
    planned: string[];
    asked: string[];
    missed: string[];
  };

  // Medos e Objeções
  fearsObjections: {
    predicted: string[];
    addressed: string[];
    missed: string[];
    handlingQuality: Record<string, 'excellent' | 'good' | 'partial' | 'poor'>;
  };

  // Casos Relacionados
  relatedCases: {
    available: string[];
    mentioned: string[];
  };

  // Oportunidades de Tratamento
  treatmentOpportunities: {
    identified: string[];
    presented: string[];
    missed: string[];
  };
}

export interface ProfileAdherenceRecommendations {
  forNextCall: string[];
  discCommunicationTips: string[];
  spinImprovements: string[];
  objectionHandlingTips: string[];
  strengths: string[];
}

export interface ProfileAdherenceMetadata {
  patientName: string;
  patientAge?: number;
  discProfile: string;
  profileMappingId: string;
  profileMappingDate: string;
  recordingId: string;
  recordingName: string;
  recordingDate?: string;
  analysisDate: string;
}

// Request para análise
export interface AnalyzeProfileAdherenceRequest {
  profileMapping: PatientProfileMapping;
  transcription: string;
  patientName: string;
  profileMappingId: string;
  recordingId: string;
  recordingName: string;
}
```

---

### ETAPA 2: Criar Serviço de Aderência de Perfil

**Arquivo:** `src/lib/profile-adherence-service.ts`

**Funções principais:**

```typescript
import { GoogleGenerativeAI } from '@google/generative-ai';
import type { PatientProfileMapping } from './patient-profile-mapping-types';
import type { ProfileAdherenceAnalysis, AnalyzeProfileAdherenceRequest } from './profile-adherence-types';

const genAI = new GoogleGenerativeAI(import.meta.env.VITE_GEMINI_API_KEY);

/**
 * Analisa a aderência entre um Mapeamento de Perfil e a transcrição de uma call
 */
export async function analyzeProfileAdherence(
  request: AnalyzeProfileAdherenceRequest
): Promise<ProfileAdherenceAnalysis> {
  const { profileMapping, transcription, patientName, profileMappingId, recordingId, recordingName } = request;

  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });
  const prompt = buildProfileAdherencePrompt(profileMapping, transcription, patientName);

  const result = await model.generateContent(prompt);
  const responseText = result.response.text();

  const analysis = parseProfileAdherenceResponse(responseText);

  // Adicionar metadados
  analysis.metadata = {
    patientName,
    patientAge: profileMapping.patientAge,
    discProfile: profileMapping.perfilComportamental?.perfilPrimario || 'Não identificado',
    profileMappingId,
    recordingId,
    recordingName,
    analysisDate: new Date().toISOString(),
  };

  return analysis;
}

function buildProfileAdherencePrompt(
  profile: PatientProfileMapping,
  transcription: string,
  patientName: string
): string {
  // Prompt detalhado para comparar cada seção do mapeamento vs transcrição
  // Deve analisar:
  // - Uso do perfil DISC na comunicação
  // - Uso das perguntas estratégicas
  // - Abordagem de medos e objeções previstas
  // - Menção de casos relacionados
  // - Apresentação de oportunidades de tratamento
  // - Uso de pontos SPIN
}

function parseProfileAdherenceResponse(responseText: string): ProfileAdherenceAnalysis {
  // Similar ao briefing-adherence-service.ts
}
```

**Lógica do Prompt:**
1. Receber `PatientProfileMapping` completo com todas as seções
2. Receber transcrição da call
3. Para cada seção do mapeamento, verificar o que foi usado
4. Calcular scores por seção e geral
5. Identificar conquistas e falhas críticas
6. Gerar recomendações específicas

---

### ETAPA 3: Criar Modal de Seleção de Áudio

**Arquivo:** `src/components/patient-profile-mapping/AdherenceAudioSelectModal.tsx`

**Props:**
```typescript
interface AdherenceAudioSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  patientMapping: PatientProfileMappingRow;
  onAnalysisComplete: (adherenceAnalysis: ProfileAdherenceAnalysis, recording: Recording) => void;
}
```

**Funcionalidades:**
- Listar gravações do usuário com transcrição (`transcription_text` não nulo)
- Buscar por nome
- Mostrar: nome, data, duração
- Preview da transcrição (primeiras linhas)
- Loading durante análise
- Tratamento de erros

**Layout:**
```
┌────────────────────────────────────────────────────┐
│ Selecionar Áudio para Análise de Aderência        │
├────────────────────────────────────────────────────┤
│ Paciente: João Silva | Perfil: Dominante          │
├────────────────────────────────────────────────────┤
│ 🔍 [Buscar gravação...]                           │
├────────────────────────────────────────────────────┤
│ ┌──────────────────────────────────────────────┐  │
│ │ 📝 Consulta João - 14/12/2024                │  │
│ │ ⏱️ 32:15 | Transcrita ✓                      │  │
│ │ "Olá João, tudo bem? Como você está..."      │  │
│ │                          [Selecionar]        │  │
│ └──────────────────────────────────────────────┘  │
│ ┌──────────────────────────────────────────────┐  │
│ │ 📝 Retorno João - 10/12/2024                 │  │
│ │ ⏱️ 18:42 | Transcrita ✓                      │  │
│ │ "Bom dia, João..."                           │  │
│ │                          [Selecionar]        │  │
│ └──────────────────────────────────────────────┘  │
├────────────────────────────────────────────────────┤
│                                      [Cancelar]   │
└────────────────────────────────────────────────────┘
```

---

### ETAPA 4: Criar Visualizador de Aderência de Perfil

**Arquivo:** `src/components/patient-profile-mapping/ProfileAdherenceViewer.tsx`

**Props:**
```typescript
interface ProfileAdherenceViewerProps {
  adherenceAnalysis: ProfileAdherenceAnalysis;
  patientMapping: PatientProfileMappingRow;
  recording: Recording;
  onGenerateSaleReport: () => void;
  onBack: () => void;
}
```

**Seções do Visualizador:**

1. **Header**
   - Score geral (gauge/círculo)
   - Badge de nível (Excelente/Bom/etc)
   - Info do paciente e gravação

2. **Cards de Métricas**
   - Aderência DISC: X%
   - Uso SPIN: X%
   - Perguntas Estratégicas: X/Y
   - Objeções Tratadas: X/Y

3. **Resumo Executivo**
   - Conquistas principais (lista verde)
   - Falhas críticas (lista vermelha)
   - Avaliação geral (texto)

4. **Análise por Seção** (Accordion/Tabs)
   - Perfil Comportamental DISC
   - Análise SPIN
   - Perguntas Estratégicas
   - Medos e Objeções
   - Casos Relacionados
   - Oportunidades de Tratamento

5. **Recomendações**
   - Para próxima call
   - Foco de treinamento
   - Pontos fortes a manter

6. **Ações**
   - [Gerar Relatório de Venda] - CTA principal
   - [Exportar PDF]
   - [Voltar ao Mapeamento]

---

### ETAPA 5: Criar Modal de Geração de Relatório de Venda

**Arquivo:** `src/components/patient-profile-mapping/SaleReportModal.tsx`

**Props:**
```typescript
interface SaleReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  adherenceAnalysis: ProfileAdherenceAnalysis;
  patientMapping: PatientProfileMappingRow;
  transcription: string;
  recording: Recording;
  onReportGenerated: (report: SavedAnalysis) => void;
}
```

**Fluxo:**
1. Perguntar resultado: "Venda Realizada" ou "Venda Perdida"
2. Se Realizada: input do valor do ticket
3. Gerar análise de performance
4. Combinar com dados de aderência
5. Salvar com tag de origem

---

### ETAPA 6: Atualizar Banco de Dados

**Arquivo:** `supabase/migrations/20251215000000_add_profile_adherence.sql`

```sql
-- Adicionar campos para origem na tabela saved_analyses
ALTER TABLE saved_analyses
ADD COLUMN IF NOT EXISTS source_type TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS source_mapping_id UUID DEFAULT NULL;

-- Comentários
COMMENT ON COLUMN saved_analyses.source_type IS 'Origem da análise: recording, profile_mapping';
COMMENT ON COLUMN saved_analyses.source_mapping_id IS 'ID do mapeamento de perfil de origem';

-- Índice para busca por origem
CREATE INDEX IF NOT EXISTS idx_saved_analyses_source
ON saved_analyses(source_type, source_mapping_id);

-- Tabela para salvar análises de aderência ao perfil
CREATE TABLE IF NOT EXISTS profile_adherence_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mapping_id UUID NOT NULL REFERENCES patient_profile_mappings(id) ON DELETE CASCADE,
  recording_id UUID NOT NULL REFERENCES recordings(id) ON DELETE CASCADE,
  patient_name TEXT NOT NULL,
  adherence_score INTEGER NOT NULL,
  adherence_level TEXT NOT NULL,
  analysis_data JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS para profile_adherence_analyses
ALTER TABLE profile_adherence_analyses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own profile adherence analyses"
ON profile_adherence_analyses FOR ALL
USING (auth.uid() = user_id);
```

---

### ETAPA 7: Atualizar SavedAnalysesService

**Arquivo:** `src/lib/saved-analyses-service.ts`

**Alterações:**

```typescript
// Adicionar tipos
export interface SavedAnalysis {
  // ... campos existentes ...
  source_type?: 'recording' | 'profile_mapping' | null;
  source_mapping_id?: string | null;
}

// Atualizar função saveAnalysis
export interface SaveAnalysisParams {
  // ... params existentes ...
  sourceType?: 'recording' | 'profile_mapping';
  sourceMappingId?: string;
}

export async function saveAnalysis(params: SaveAnalysisParams) {
  const { sourceType, sourceMappingId, ...rest } = params;

  const insertData = {
    ...rest,
    source_type: sourceType || null,
    source_mapping_id: sourceMappingId || null,
  };

  // ... resto da implementação
}
```

---

### ETAPA 8: Atualizar ProfileMappingPage

**Arquivo:** `src/pages/ProfileMappingPage.tsx`

**Novos estados:**
```typescript
// Estados para fluxo de aderência
const [showAdherenceModal, setShowAdherenceModal] = useState(false);
const [adherenceAnalysis, setAdherenceAnalysis] = useState<ProfileAdherenceAnalysis | null>(null);
const [selectedRecordingForAdherence, setSelectedRecordingForAdherence] = useState<Recording | null>(null);
const [showAdherenceViewer, setShowAdherenceViewer] = useState(false);
const [showSaleReportModal, setShowSaleReportModal] = useState(false);
```

**Novo botão no header:**
```tsx
{savedMapping && (
  <Button
    onClick={() => setShowAdherenceModal(true)}
    variant="outline"
    className="flex items-center gap-2"
  >
    <TrendingUp className="w-4 h-4" />
    Analisar Aderência
  </Button>
)}
```

**Handlers:**
```typescript
const handleAdherenceComplete = (analysis: ProfileAdherenceAnalysis, recording: Recording) => {
  setAdherenceAnalysis(analysis);
  setSelectedRecordingForAdherence(recording);
  setShowAdherenceModal(false);
  setShowAdherenceViewer(true);
};

const handleGenerateSaleReport = () => {
  setShowSaleReportModal(true);
};

const handleSaleReportGenerated = (report: SavedAnalysis) => {
  setShowSaleReportModal(false);
  setShowAdherenceViewer(false);
  // Navegar para análises ou mostrar toast de sucesso
};
```

---

### ETAPA 9: Atualizar SavedAnalysesPage

**Arquivo:** Componente de listagem de análises

**Badge de origem:**
```tsx
{analysis.source_type === 'profile_mapping' && (
  <Badge variant="secondary" className="bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400">
    <UserSearch className="w-3 h-3 mr-1" />
    Via Mapeamento de Perfil
  </Badge>
)}
```

**Filtro por origem:**
```tsx
<Select value={originFilter} onValueChange={setOriginFilter}>
  <SelectItem value="all">Todas as origens</SelectItem>
  <SelectItem value="recording">Gravação direta</SelectItem>
  <SelectItem value="profile_mapping">Mapeamento de Perfil</SelectItem>
</Select>
```

---

## Estrutura de Arquivos Final

```
src/
├── components/
│   └── patient-profile-mapping/
│       ├── AdherenceAudioSelectModal.tsx    # NOVO
│       ├── ProfileAdherenceViewer.tsx       # NOVO
│       └── SaleReportModal.tsx              # NOVO
├── lib/
│   ├── profile-adherence-types.ts           # EXPANDIR
│   ├── profile-adherence-service.ts         # NOVO
│   └── saved-analyses-service.ts            # MODIFICAR
└── pages/
    ├── ProfileMappingPage.tsx               # MODIFICAR
    └── AnalysesPage.tsx (ou similar)        # MODIFICAR

supabase/
└── migrations/
    └── 20251215000000_add_profile_adherence.sql  # NOVO
```

---

## Ordem de Execução

| # | Tarefa | Dependências | Complexidade |
|---|--------|--------------|--------------|
| 1 | Criar/expandir tipos (`profile-adherence-types.ts`) | - | Baixa |
| 2 | Criar migration do banco de dados | - | Baixa |
| 3 | Atualizar `saved-analyses-service.ts` | #1 | Baixa |
| 4 | Criar serviço de aderência (`profile-adherence-service.ts`) | #1 | Alta |
| 5 | Criar modal de seleção de áudio | #4 | Média |
| 6 | Criar visualizador de aderência | #4 | Alta |
| 7 | Criar modal de relatório de venda | #3, #6 | Média |
| 8 | Integrar em `ProfileMappingPage.tsx` | #5, #6, #7 | Média |
| 9 | Atualizar listagem de análises com tags | #3 | Baixa |
| 10 | Testes e ajustes finais | #8, #9 | Média |

---

## Considerações Técnicas

### Reutilização de Código

- Adaptar `OutcomeModal` existente para `SaleReportModal`
- Reutilizar `performance-analysis-service` como base para relatório de venda
- Usar componentes de loading/progress existentes
- Usar helpers de `briefing-adherence-service` como referência

### Performance

- Análise de aderência: 1 chamada Gemini (~5-10s)
- Relatório de venda: 1 chamada Gemini (~5-10s)
- Total estimado: ~10-20s para fluxo completo
- Considerar loading states progressivos

### UX

- Loading states em cada etapa com mensagens claras
- Permitir cancelar análise em andamento
- Toast de sucesso/erro
- Navegação clara entre etapas

### Tratamento de Erros

- Perfil sem dados suficientes para comparação
- Gravação sem transcrição
- Falha na API Gemini (retry + fallback)
- Timeout de processamento

---

## Próximos Passos

Após aprovação deste planejamento, iniciar implementação pela **ETAPA 1** (tipos) e seguir ordem sequencial definida.
