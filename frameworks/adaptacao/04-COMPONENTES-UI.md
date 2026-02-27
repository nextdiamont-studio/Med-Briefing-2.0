# Componentes de Interface - Mapeamento de Perfil do Paciente

## 1. Estrutura de Componentes

```
src/components/patient-profile-mapping/
  |-- index.ts                          # Exports
  |-- PatientProfileUploadModal.tsx     # Modal de upload
  |-- PatientProfileViewer.tsx          # Visualizador principal
  |-- sections/
  |     |-- ExecutiveSummarySection.tsx # Resumo executivo
  |     |-- BehavioralProfileSection.tsx# Perfil DISC
  |     |-- SpinAnalysisSection.tsx     # Analise SPIN
  |     |-- StrategicQuestionsSection.tsx # Perguntas
  |     |-- RelatedCasesSection.tsx     # Casos de sucesso
  |     |-- FearsObjectionsSection.tsx  # Medos e objecoes
  |     |-- TreatmentOpportunitiesSection.tsx # Oportunidades
  |     |-- HistoryContextSection.tsx   # Historico
  |-- cards/
  |     |-- ProfileBadge.tsx            # Badge do perfil DISC
  |     |-- PainPointCard.tsx           # Card de problema
  |     |-- ObjectionCard.tsx           # Card de objecao
  |     |-- CaseCard.tsx                # Card de caso de sucesso
  |     |-- TreatmentCard.tsx           # Card de tratamento
```

---

## 2. PatientProfileUploadModal.tsx

### Props
```typescript
interface PatientProfileUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (mapping: PatientProfileMapping) => void;
  patientId?: string; // Se vinculando a paciente existente
  defaultPatientName?: string;
  defaultPatientAge?: number;
}
```

### Layout
```
+----------------------------------------------------------+
|  [X]           Novo Mapeamento de Perfil                  |
+----------------------------------------------------------+
|                                                          |
|  Nome do Paciente *                                      |
|  +----------------------------------------------------+  |
|  |                                                    |  |
|  +----------------------------------------------------+  |
|                                                          |
|  Idade *                                                 |
|  +----------------------------------------------------+  |
|  |                                                    |  |
|  +----------------------------------------------------+  |
|                                                          |
|  Arquivo do Paciente *                                   |
|  +----------------------------------------------------+  |
|  |  [icone]  Clique para selecionar ou arraste aqui   |  |
|  |           Formatos: PDF, TXT (max 10MB)            |  |
|  +----------------------------------------------------+  |
|  [arquivo.pdf - 2.3MB]                          [X]      |
|                                                          |
|  Contexto Adicional (opcional)                           |
|  +----------------------------------------------------+  |
|  |  Ex: Paciente veio por indicacao, tem evento       |  |
|  |  importante em 3 meses...                          |  |
|  +----------------------------------------------------+  |
|                                                          |
|                                                          |
|      [Cancelar]                    [Processar Arquivo]   |
+----------------------------------------------------------+
```

### Estados
```typescript
type ModalState =
  | 'idle'           // Aguardando input
  | 'uploading'      // Carregando arquivo
  | 'extracting'     // Extraindo texto
  | 'processing'     // Processando com IA
  | 'saving'         // Salvando no banco
  | 'success'        // Sucesso
  | 'error';         // Erro
```

---

## 3. PatientProfileViewer.tsx

### Props
```typescript
interface PatientProfileViewerProps {
  mapping: PatientProfileMapping;
  onEdit?: () => void;
  onDelete?: () => void;
  onExportPDF?: () => void;
  onGenerateBriefing?: () => void;
  onLinkPatient?: (patientId: string) => void;
}
```

### Layout
```
+----------------------------------------------------------+
|  [<- Voltar]     Perfil: Maria Silva, 42 anos    [menu]  |
+----------------------------------------------------------+
|                                                          |
|  +----------------------------------------------------+  |
|  |  RESUMO EXECUTIVO                                  |  |
|  |  ------------------------------------------------  |  |
|  |  [visaoGeral em destaque]                          |  |
|  |                                                    |  |
|  |  Pontos de Atencao     |    Oportunidades          |  |
|  |  - ponto 1             |    - oportunidade 1       |  |
|  |  - ponto 2             |    - oportunidade 2       |  |
|  |  - ponto 3             |    - oportunidade 3       |  |
|  |                                                    |  |
|  |  Estrategia: [estrategiaRecomendada]               |  |
|  |                                                    |  |
|  |  Risco: [badge]   Ticket: [badge]   Score: [%]     |  |
|  +----------------------------------------------------+  |
|                                                          |
|  [Perfil DISC] [SPIN] [Perguntas] [Casos] [Objecoes]     |
|  +----------------------------------------------------+  |
|  |                                                    |  |
|  |  (Conteudo da aba selecionada)                     |  |
|  |                                                    |  |
|  +----------------------------------------------------+  |
|                                                          |
|  +----------------------------------------------------+  |
|  |  Palavras-Gatilho:                                 |  |
|  |  [tag1] [tag2] [tag3] [tag4] [tag5]                |  |
|  +----------------------------------------------------+  |
|                                                          |
|  +----------------------------------------------------+  |
|  |  Erros Fatais a Evitar:                            |  |
|  |  - erro 1                                          |  |
|  |  - erro 2                                          |  |
|  +----------------------------------------------------+  |
|                                                          |
|  [Exportar PDF]  [Gerar Briefing SPIN]  [Editar]        |
+----------------------------------------------------------+
```

---

## 4. Secoes Internas

### 4.1 ExecutiveSummarySection.tsx
```
+----------------------------------------------------------+
|  RESUMO EXECUTIVO                                  [copy]|
+----------------------------------------------------------+
|                                                          |
|  "Maria e uma paciente de 42 anos com perfil Influente,  |
|   busca rejuvenescimento facial para evento de casamento |
|   da filha em 4 meses. Alto potencial de conversao."     |
|                                                          |
|  +------------------------+  +------------------------+  |
|  |  PONTOS DE ATENCAO     |  |  OPORTUNIDADES         |  |
|  |  - Medo de dor         |  |  - Protocolo completo  |  |
|  |  - Orcamento limitado  |  |  - Indicacoes          |  |
|  |  - Experiencia ruim    |  |  - Manutencao          |  |
|  +------------------------+  +------------------------+  |
|                                                          |
|  Estrategia Recomendada:                                 |
|  "Focar em conexao emocional e resultado para o evento"  |
|                                                          |
|  +----------+  +----------+  +----------+                |
|  | RISCO    |  | TICKET   |  | CONFIANCA|                |
|  | [medio]  |  | [alto]   |  | [85%]    |                |
|  +----------+  +----------+  +----------+                |
+----------------------------------------------------------+
```

### 4.2 BehavioralProfileSection.tsx
```
+----------------------------------------------------------+
|  PERFIL COMPORTAMENTAL DISC                               |
+----------------------------------------------------------+
|                                                          |
|  +------------------+                                    |
|  |  [I] INFLUENTE   |  Perfil Secundario: ESTAVEL        |
|  +------------------+                                    |
|                                                          |
|  Scores:                                                 |
|  D [====              ] 20%                              |
|  I [================  ] 45%                              |
|  S [============      ] 25%                              |
|  C [====              ] 10%                              |
|                                                          |
|  Descricao:                                              |
|  "Maria demonstrou caracteristicas marcantes do perfil   |
|   Influente durante a analise. Ela utiliza linguagem     |
|   emocional, menciona frequentemente eventos sociais..." |
|                                                          |
|  Como se Comunicar:                                      |
|  "Para se comunicar efetivamente com Maria, priorize     |
|   conexao emocional e reconhecimento. Use frases como    |
|   'Imagina so como voce vai se sentir'..."               |
|                                                          |
|  Caracteristicas Observadas:                             |
|  [emotiva] [sociavel] [busca aprovacao] [otimista]       |
|                                                          |
|  Evidencias do Texto:                                    |
|  - "Quero me sentir incrivel no casamento da minha filha"|
|  - "Minhas amigas vao ficar impressionadas"              |
+----------------------------------------------------------+
```

### 4.3 SpinAnalysisSection.tsx
```
+----------------------------------------------------------+
|  ANALISE SPIN DO PACIENTE                                 |
+----------------------------------------------------------+
|  [Situacao] [Problemas] [Implicacoes] [Necessidades]     |
+----------------------------------------------------------+
|                                                          |
|  (ABA SITUACAO)                                          |
|  Maria e empresaria, 42 anos, casada, 2 filhos.          |
|  Estilo de vida agitado, muita exposicao solar devido    |
|  a viagens frequentes a trabalho. Nao tem rotina de      |
|  skincare definida...                                    |
|                                                          |
|  +-------------+  +---------------+                       |
|  | Profissao   |  | Estilo Vida   |                       |
|  | Empresaria  |  | Agitado       |                       |
|  +-------------+  +---------------+                       |
|                                                          |
|  (ABA PROBLEMAS)                                         |
|  +----------------------------------------------------+  |
|  | Problema: Rugas periorbitais profundas             |  |
|  | Severidade: [ALTA]  Duracao: 3 anos                |  |
|  | Area: Regiao dos olhos                             |  |
|  | Impacto: "Me sinto mais velha do que sou"          |  |
|  +----------------------------------------------------+  |
|  | Problema: Flacidez facial                          |  |
|  | Severidade: [MEDIA]                                |  |
|  | ...                                                |  |
|  +----------------------------------------------------+  |
+----------------------------------------------------------+
```

### 4.4 StrategicQuestionsSection.tsx
```
+----------------------------------------------------------+
|  PERGUNTAS ESTRATEGICAS PARA CONSULTA                     |
+----------------------------------------------------------+
|                                                          |
|  +----------------------------------------------------+  |
|  | 1. [SITUACAO]                                      |  |
|  | "Maria, voce mencionou que sua rotina e muito      |  |
|  |  agitada. Me conta mais sobre como isso afeta      |  |
|  |  seus cuidados com a pele?"                        |  |
|  |                                                    |  |
|  | Objetivo: Entender melhor a rotina e limitacoes    |  |
|  | Momento: Inicio da consulta                        |  |
|  +----------------------------------------------------+  |
|                                                          |
|  +----------------------------------------------------+  |
|  | 2. [IMPLICACAO]                                    |  |
|  | "Se voce continuar sem tratar essas rugas, como    |  |
|  |  voce imagina que vai se sentir no casamento?"     |  |
|  |                                                    |  |
|  | Objetivo: Criar urgencia e consciencia             |  |
|  | Momento: Apos mapear dores                         |  |
|  +----------------------------------------------------+  |
|                                                          |
|  [Copiar Todas as Perguntas]                             |
+----------------------------------------------------------+
```

### 4.5 FearsObjectionsSection.tsx
```
+----------------------------------------------------------+
|  MEDOS E OBJECOES PREVISTAS                               |
+----------------------------------------------------------+
|  [Medos Identificados] [Objecoes Provaveis]              |
+----------------------------------------------------------+
|                                                          |
|  (ABA MEDOS)                                             |
|  +----------------------------------------------------+  |
|  | MEDO: Resultado artificial                         |  |
|  | Baseado em: "Nao quero ficar com cara de plastico" |  |
|  | Como Tratar:                                       |  |
|  | "Mostre fotos de resultados naturais. Use a frase: |  |
|  |  'Nosso objetivo e realcar SUA beleza, nao criar   |  |
|  |  uma nova pessoa'"                                 |  |
|  +----------------------------------------------------+  |
|                                                          |
|  (ABA OBJECOES)                                          |
|  +----------------------------------------------------+  |
|  | OBJECAO: "Esta muito caro"        [ALTA PROB.]     |  |
|  | Tipo: Preco                                        |  |
|  |                                                    |  |
|  | Resposta Sugerida:                                 |  |
|  | "Maria, entendo sua preocupacao. Vamos fazer uma   |  |
|  |  conta: se voce fosse comprar todos os cremes      |  |
|  |  e tratamentos caseiros nos proximos 2 anos..."    |  |
|  |                                                    |  |
|  | Prevencao:                                         |  |
|  | "Ancorar valor ANTES de apresentar preco"          |  |
|  +----------------------------------------------------+  |
+----------------------------------------------------------+
```

### 4.6 TreatmentOpportunitiesSection.tsx
```
+----------------------------------------------------------+
|  OPORTUNIDADES DE TRATAMENTO                              |
+----------------------------------------------------------+
|                                                          |
|  +----------------------------------------------------+  |
|  | [PRINCIPAL]                                        |  |
|  | PROTOCOLO: Rejuvenescimento Facial Completo        |  |
|  |                                                    |  |
|  | Motivacao:                                         |  |
|  | Paciente busca resultado global para evento        |  |
|  | importante. Perfil emocional responde bem a        |  |
|  | transformacoes visiveis.                           |  |
|  |                                                    |  |
|  | Problemas que Resolve:                             |  |
|  | [rugas] [flacidez] [manchas]                       |  |
|  |                                                    |  |
|  | Valor Estimado: R$ 8.000 - R$ 12.000               |  |
|  | Momento: Apresentar apos ancoragem de valor        |  |
|  +----------------------------------------------------+  |
|                                                          |
|  +----------------------------------------------------+  |
|  | [COMPLEMENTAR]                                     |  |
|  | PROTOCOLO: Skincare Domiciliar Personalizado       |  |
|  | ...                                                |  |
|  +----------------------------------------------------+  |
+----------------------------------------------------------+
```

---

## 5. Componentes Reutilizaveis

### 5.1 ProfileBadge
```typescript
// Cores por perfil
const profileColors = {
  DOMINANTE: 'red',
  INFLUENTE: 'yellow',
  ESTAVEL: 'green',
  ANALITICO: 'blue',
};

// Badge visual
<ProfileBadge
  profile="INFLUENTE"
  size="lg"
  showIcon={true}
/>
```

### 5.2 RiskBadge
```typescript
// Cores por nivel de risco
const riskColors = {
  alto: 'red',
  medio: 'yellow',
  baixo: 'green',
};

<RiskBadge level="medio" label="Risco de Perda" />
```

### 5.3 ScoreBar
```typescript
// Barra de progresso horizontal
<ScoreBar
  label="Dominancia"
  value={20}
  max={100}
  color="red"
/>
```

---

## 6. Integracao com Componentes Existentes

| Componente Existente | Reutilizacao |
|---------------------|--------------|
| `ProfileBadge.tsx` | Adaptar para novo contexto |
| `Section.tsx` | Reutilizar para secoes |
| `EditableField.tsx` | Para edicao de campos |
| `EditableSection.tsx` | Para secoes editaveis |

---

*Documento de Planejamento - Med Briefing*
*Versao: 1.0 - Dezembro 2025*
