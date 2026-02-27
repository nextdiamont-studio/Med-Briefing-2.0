# Playbook IA Med Briefing

## Sistema Inteligente de Preparacao e Analise de Consultas Medicas

---

## Sumario

1. [Visao Geral](#1-visao-geral)
2. [Arquitetura Tecnica](#2-arquitetura-tecnica)
3. [Stack Tecnologico](#3-stack-tecnologico)
4. [Funcionalidades Principais](#4-funcionalidades-principais)
5. [Fluxos de Usuario](#5-fluxos-de-usuario)
6. [Sistema de IA - Gemini](#6-sistema-de-ia---gemini)
7. [Estrutura de Banco de Dados](#7-estrutura-de-banco-de-dados)
8. [Componentes e Servicos](#8-componentes-e-servicos)
9. [Guia de Uso](#9-guia-de-uso)
10. [Protocolos Anti-Alucinacao](#10-protocolos-anti-alucinacao)
11. [Seguranca e Performance](#11-seguranca-e-performance)
12. [Troubleshooting](#12-troubleshooting)
13. [Glossario](#13-glossario)

---

## 1. Visao Geral

### O que e o Med Briefing?

O **Med Briefing** e uma plataforma de inteligencia artificial projetada para **medicos e profissionais de saude** que desejam otimizar suas consultas atraves de:

- **Preparacao inteligente** de consultas com perfis comportamentais
- **Gravacao e analise** de atendimentos em tempo real
- **Mapeamento de perfil** de pacientes a partir de dados clinicos
- **Dashboard analitico** com KPIs de performance
- **Coaching automatizado** com scripts e correcoes personalizadas

### Publico-Alvo

| Perfil | Uso Principal |
|--------|--------------|
| Medicos Esteticos | Consultas de venda consultiva |
| Clinicas de Saude | Padronizacao de atendimento |
| Gestores de Clinicas | Analise de performance da equipe |
| Secretarias | Relatorios de fechamento |

### Proposta de Valor

```
+------------------+     +------------------+     +------------------+
|   PRE-CONSULTA   | --> |    CONSULTA      | --> |  POS-CONSULTA    |
|                  |     |                  |     |                  |
| - Briefing SPIN  |     | - Gravacao       |     | - Analise        |
| - Perfil DISC    |     | - Transcricao    |     | - Dashboard      |
| - Scripts        |     | - Acompanhamento |     | - Coaching       |
+------------------+     +------------------+     +------------------+
```

---

## 2. Arquitetura Tecnica

### Diagrama de Arquitetura

```
+------------------------------------------------------------------+
|                         FRONTEND (React + Vite)                   |
|  +------------+  +------------+  +------------+  +------------+   |
|  | Dashboard  |  | Briefings  |  | Gravacoes  |  | Mapeamento |   |
|  +------------+  +------------+  +------------+  +------------+   |
+------------------------------------------------------------------+
                              |
                              v
+------------------------------------------------------------------+
|                      CAMADA DE SERVICOS                           |
|  +------------------+  +------------------+  +------------------+  |
|  | AI Service      |  | Storage Service  |  | Dashboard Service|  |
|  | (Orchestrator)  |  | (Supabase)       |  | (Analytics)      |  |
|  +------------------+  +------------------+  +------------------+  |
|  +------------------+  +------------------+  +------------------+  |
|  | Briefing Service|  | Transcription    |  | Performance      |  |
|  | (SPIN Generator)|  | Service          |  | Analysis Service |  |
|  +------------------+  +------------------+  +------------------+  |
+------------------------------------------------------------------+
                              |
              +---------------+---------------+
              |                               |
              v                               v
+---------------------------+    +---------------------------+
|      GOOGLE GEMINI AI     |    |        SUPABASE           |
|  +---------------------+  |    |  +---------------------+  |
|  | gemini-2.5-flash    |  |    |  | PostgreSQL DB       |  |
|  | gemini-2.5-pro      |  |    |  | Storage (100GB)     |  |
|  | gemini-2.0-flash    |  |    |  | Auth                |  |
|  +---------------------+  |    |  | Real-time           |  |
+---------------------------+    +---------------------------+
```

### Padrao de Comunicacao

1. **Frontend** envia requisicao para **Servico**
2. **Servico** processa e chama **Gemini AI** ou **Supabase**
3. **Resposta** passa por validacao e sanitizacao
4. **Dados** sao persistidos e retornados ao usuario

---

## 3. Stack Tecnologico

### Frontend

| Tecnologia | Versao | Proposito |
|------------|--------|-----------|
| React | 18.3.1 | Framework UI |
| TypeScript | 5.6.2 | Tipagem estatica |
| Vite | 6.0.1 | Build tool (porta 5740) |
| Tailwind CSS | 3.4.16 | Estilizacao |
| Radix UI | Latest | Componentes acessiveis |
| Zustand | 5.0.8 | Estado global (auth) |
| React Query | 5.90.7 | Estado do servidor |
| React Router | 6.x | Roteamento |

### Backend e Integracao

| Tecnologia | Proposito |
|------------|-----------|
| Supabase | Database PostgreSQL + Auth + Storage |
| Google Gemini | IA para analise e geracao de texto |
| pdfjs-dist | Extracao de texto de PDFs |
| WaveSurfer.js | Visualizacao de audio |
| Papa Parse | Parsing de CSV |

### Modelos de IA Utilizados

```typescript
// Hierarquia de Modelos (gemini-config.ts)
const MODELS = {
  primary: 'gemini-2.5-flash',    // 65K tokens - Principal
  fallback1: 'gemini-2.5-pro',    // Alta precisao
  fallback2: 'gemini-2.0-flash'   // Velocidade
};
```

---

## 4. Funcionalidades Principais

### 4.1 Briefing SPIN (Pre-Consulta)

O **Briefing SPIN** e a ferramenta de preparacao inteligente que gera:

#### Estrutura do Briefing

```
BRIEFING SPIN
|
+-- Resumo Executivo
|   +-- Perfil comportamental (DISC)
|   +-- Principais gatilhos
|   +-- Tom de voz recomendado
|
+-- Analise SPIN
|   +-- Situacao atual do paciente
|   +-- Problemas identificados
|   +-- Implicacoes dos problemas
|   +-- Necessidades de solucao
|
+-- 8 Fases da Consulta
|   +-- Fase 1: Recepcao
|   +-- Fase 2: Quebra de Gelo
|   +-- Fase 3: Investigacao SPIN
|   +-- Fase 4: Apresentacao
|   +-- Fase 5: Prova Social
|   +-- Fase 6: Proposta
|   +-- Fase 7: Objecoes
|   +-- Fase 8: Fechamento
|
+-- Scripts Recomendados
|   +-- Frases de abertura
|   +-- Perguntas estrategicas
|   +-- Rebatidas de objecoes
|
+-- Erros Fatais
    +-- O que NAO fazer
    +-- Alertas comportamentais
```

#### Metodologia DISC

| Perfil | Caracteristicas | Abordagem |
|--------|----------------|-----------|
| **D**ominante | Direto, resultados | Seja objetivo, mostre resultados |
| **I**nfluente | Sociavel, entusiasta | Crie conexao, conte historias |
| E**s**tavel | Paciente, leal | De seguranca, nao pressione |
| **C**onformista | Analitico, preciso | Apresente dados, seja tecnico |

### 4.2 Gravacao e Transcricao

#### Capacidades de Audio

- **Formatos suportados**: webm, wav, mp3, mp4, ogg, m4a, aac, flac
- **Tamanho maximo**: 100GB por arquivo
- **Armazenamento**: Supabase Storage com URLs assinadas
- **Visualizacao**: WaveSurfer.js em tempo real

#### Pipeline de Transcricao

```
AUDIO UPLOAD
     |
     v
+------------------+
| Supabase Storage |
+------------------+
     |
     v
+------------------+
| Gemini API       |
| (transcricao)    |
+------------------+
     |
     v
+------------------+
| Anti-Loop System |
| (remocao de      |
|  repeticoes)     |
+------------------+
     |
     v
+------------------+
| Refinamento      |
| (limpeza final)  |
+------------------+
     |
     v
TRANSCRICAO FINAL
```

### 4.3 Analise de Performance

Analisa consultas gravadas contra o framework de briefing:

#### Tipos de Analise

| Tipo | Quando Usar | Output |
|------|-------------|--------|
| **Venda Realizada** | Consulta com fechamento | Padroes de sucesso |
| **Venda Perdida** | Consulta sem conversao | Erros criticos + coaching |

#### Metricas Geradas

- Score geral (0-10)
- Score por fase
- Erros criticos identificados
- Perfil DISC detectado na conversa
- Narrativa de coaching personalizada
- Scripts de correcao

### 4.4 Mapeamento de Perfil de Paciente

Analisa arquivos de pacientes para gerar perfis completos:

#### Entrada Aceita

- **PDF**: Fichas clinicas, anamneses
- **TXT**: Notas de atendimento
- **CSV**: Dados estruturados

#### Saida Gerada

```
MAPEAMENTO DE PERFIL
|
+-- Perfil Comportamental DISC
|   +-- Perfil primario
|   +-- Perfil secundario
|   +-- Score de confianca
|
+-- Analise SPIN do Paciente
|   +-- Situacao
|   +-- Problemas
|   +-- Implicacoes
|   +-- Necessidades
|
+-- Perguntas Estrategicas
|   +-- 5-10 perguntas personalizadas
|
+-- Medos e Objecoes
|   +-- Principais medos identificados
|   +-- Objecoes provaveis
|
+-- Recomendacoes
    +-- Abordagem sugerida
    +-- Pontos de atencao
```

### 4.5 Dashboard Analitico

#### KPIs Principais

| Metrica | Descricao |
|---------|-----------|
| Taxa de Conversao | % de consultas com venda |
| Ticket Medio | Valor medio por venda |
| Receita Total | Soma dos valores fechados |
| Oportunidade Perdida | Valor de vendas nao realizadas |

#### Visualizacoes

- **Grafico de Pizza**: Distribuicao de conversao
- **Grafico de Linha**: Tendencia temporal
- **Radar Chart**: Performance por fase
- **Bar Chart**: Distribuicao DISC
- **Lista**: Top erros criticos

#### Filtros Disponiveis

- Periodo (7 dias, 30 dias, 3 meses, 6 meses, 1 ano, todos)
- Outcome (Venda Realizada / Perdida)
- Perfil DISC

### 4.6 Relatorio de Secretaria

Gera relatorios formatados para secretarias:

- **Relatorio Padrao**: Resumo da consulta
- **Relatorio de Fechamento**: Proximos passos e acoes

---

## 5. Fluxos de Usuario

### 5.1 Fluxo de Autenticacao

```
+--------+     +--------+     +--------+     +-----------+
| Login  | --> | Auth   | --> | Profile| --> | Dashboard |
| Page   |     | Check  |     | Load   |     |           |
+--------+     +--------+     +--------+     +-----------+
```

### 5.2 Fluxo de Briefing Pre-Consulta

```
1. Acessar /briefings
2. Clicar "Novo Briefing"
3. Preencher dados do paciente:
   - Nome
   - Idade
   - Queixa principal
   - Contexto adicional (opcional)
4. Aguardar geracao IA
5. Revisar e personalizar briefing
6. Salvar para uso na consulta
```

### 5.3 Fluxo de Gravacao e Analise

```
1. Acessar /gravacoes
2. Opcao A: Gravar consulta
   - Clicar "Iniciar Gravacao"
   - Conduzir consulta
   - Clicar "Parar"
3. Opcao B: Upload de audio
   - Arrastar arquivo ou clicar upload
   - Aguardar upload
4. Aguardar transcricao automatica
5. Selecionar tipo de analise:
   - Analise de Performance
   - Briefing SPIN
   - Relatorio Secretaria
6. Selecionar outcome (se aplicavel)
7. Aguardar analise IA
8. Revisar resultados
9. Salvar analise
```

### 5.4 Fluxo de Mapeamento de Perfil

```
1. Acessar /mapeamento-perfil
2. Clicar "Upload de Arquivo"
3. Selecionar arquivo (PDF/TXT/CSV)
4. Aguardar processamento
5. Revisar perfil gerado:
   - Perfil DISC
   - Analise SPIN
   - Perguntas estrategicas
6. Salvar mapeamento
7. Usar em consultas futuras
```

### 5.5 Fluxo de Dashboard

```
1. Acessar /dashboard
2. Visualizar KPIs principais
3. Aplicar filtros desejados
4. Analisar graficos de tendencia
5. Identificar areas de melhoria
6. Revisar erros criticos mais frequentes
7. Exportar dados (se necessario)
```

---

## 6. Sistema de IA - Gemini

### 6.1 Configuracao de Modelos

```typescript
// Configuracoes por tipo de tarefa
const GENERATION_CONFIG = {
  ANALYSIS: {
    temperature: 0.3,      // Baixa para precisao
    maxOutputTokens: 65536
  },
  TRANSCRIPTION: {
    temperature: 0.1,      // Muito baixa para fidelidade
    maxOutputTokens: 1000000
  },
  BRIEFING: {
    temperature: 0.3,
    maxOutputTokens: 65536
  },
  REPORT: {
    temperature: 0.3,
    maxOutputTokens: 65536
  }
};
```

### 6.2 Sistema de Fallback

```
Requisicao
    |
    v
gemini-2.5-flash (tentativa 1)
    |
    +-- Sucesso --> Retorna
    |
    +-- Falha --> gemini-2.5-pro (tentativa 2)
                      |
                      +-- Sucesso --> Retorna
                      |
                      +-- Falha --> gemini-2.0-flash (tentativa 3)
                                        |
                                        +-- Sucesso --> Retorna
                                        |
                                        +-- Falha --> Erro ao usuario
```

### 6.3 Rate Limiting e Circuit Breaker

```typescript
// Rate Limiter
const RATE_LIMITS = {
  requestsPerMinute: 60,
  requestsPerHour: 1000,
  cooldownMs: 1000
};

// Circuit Breaker
const CIRCUIT_BREAKER = {
  failureThreshold: 5,     // Falhas para abrir
  resetTimeout: 30000,     // Tempo para tentar novamente
  halfOpenRequests: 3      // Requisicoes de teste
};
```

### 6.4 Servicos de IA

| Servico | Funcao | Modelo Preferido |
|---------|--------|-----------------|
| TranscriptionService | Audio para texto | gemini-2.5-flash |
| BriefingSpinService | Geracao de briefings | gemini-2.5-flash |
| PatientProfileMappingService | Analise de perfil | gemini-2.5-flash |
| PerformanceAnalysisService | Analise de consulta | gemini-2.5-flash |
| SecretaryReportService | Relatorios | gemini-2.5-flash |

---

## 7. Estrutura de Banco de Dados

### 7.1 Diagrama ER Simplificado

```
+------------+     +-------------+     +---------------+
|  profiles  |---->| consultations|<----| briefings     |
+------------+     +-------------+     +---------------+
      |                  |                    |
      |                  v                    |
      |           +-------------+             |
      +---------->|  patients   |<------------+
                  +-------------+
                        |
                        v
            +------------------------+
            | patient_profile_mappings|
            +------------------------+
                        |
                        v
              +------------------+
              | saved_analyses   |
              +------------------+
```

### 7.2 Tabelas Principais

#### profiles
```sql
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users,
  full_name TEXT,
  email TEXT,
  avatar_url TEXT,
  specialty TEXT,
  clinic_name TEXT,
  phone TEXT,
  onboarding_completed BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

#### patients
```sql
CREATE TABLE patients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id),
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  birth_date DATE,
  behavioral_profile TEXT, -- DISC
  medical_history TEXT,
  main_complaint TEXT,
  last_consultation_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

#### consultations
```sql
CREATE TABLE consultations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id),
  patient_id UUID REFERENCES patients(id),
  briefing_id UUID REFERENCES briefings(id),
  audio_url TEXT,
  transcription TEXT,
  analysis_result JSONB,
  outcome TEXT, -- 'venda_realizada' | 'venda_perdida'
  ticket_value DECIMAL,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

#### briefings
```sql
CREATE TABLE briefings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id),
  patient_id UUID REFERENCES patients(id),
  briefing_data JSONB NOT NULL, -- BriefingAIResponse completo
  used_in_consultation BOOLEAN DEFAULT false,
  consultation_occurred_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

#### patient_profile_mappings
```sql
CREATE TABLE patient_profile_mappings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id),
  patient_id UUID REFERENCES patients(id),
  mapping_data JSONB NOT NULL,
  disc_profile TEXT,
  disc_profile_secondary TEXT,
  confidence_score DECIMAL,
  warnings TEXT[],
  file_name TEXT,
  file_type TEXT,
  file_size INTEGER,
  status TEXT DEFAULT 'completed', -- processing | completed | failed
  created_at TIMESTAMPTZ DEFAULT now()
);
```

#### saved_analyses
```sql
CREATE TABLE saved_analyses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id),
  patient_id UUID REFERENCES patients(id),
  analysis_type TEXT NOT NULL, -- briefing_spin | performance_analysis | secretary_report | secretary_closing | profile_adherence
  analysis_data JSONB NOT NULL,
  recording_id UUID,
  mapping_id UUID REFERENCES patient_profile_mappings(id),
  created_at TIMESTAMPTZ DEFAULT now()
);
```

#### performance_metrics
```sql
CREATE TABLE performance_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id),
  period_start DATE,
  period_end DATE,
  total_consultations INTEGER,
  successful_sales INTEGER,
  conversion_rate DECIMAL,
  average_ticket DECIMAL,
  total_revenue DECIMAL,
  phase_scores JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

### 7.3 Row Level Security (RLS)

Todas as tabelas implementam RLS para isolamento de dados:

```sql
-- Exemplo de politica RLS
ALTER TABLE consultations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can only access own consultations"
ON consultations
FOR ALL
USING (user_id = auth.uid());
```

---

## 8. Componentes e Servicos

### 8.1 Estrutura de Pastas

```
src/
|
+-- components/
|   +-- analysis/
|   |   +-- AnalysisTypeModal.tsx
|   |   +-- OutcomeModal.tsx
|   |   +-- SecretaryTypeModal.tsx
|   |
|   +-- briefing-spin/
|   |   +-- BriefingSpinViewer.tsx
|   |   +-- BriefingAnalyzeModal.tsx
|   |
|   +-- dashboard/
|   |   +-- KPICard.tsx
|   |   +-- ConversionPieChart.tsx
|   |   +-- TrendLineChart.tsx
|   |   +-- StageRadarChart.tsx
|   |   +-- DISCBarChart.tsx
|   |
|   +-- patient-profile-mapping/
|   |   +-- PatientProfileUploadModal.tsx
|   |   +-- ProfileAdherenceViewer.tsx
|   |   +-- sections/
|   |
|   +-- performance-analysis/
|   |   +-- PerformanceLostSaleViewer.tsx
|   |   +-- StageAnalysisEditable.tsx
|   |
|   +-- secretary-report/
|   |   +-- SecretaryReportViewer.tsx
|   |   +-- SecretaryClosingViewer.tsx
|   |
|   +-- ui/
|       +-- [componentes Radix UI]
|
+-- lib/
|   +-- ai-service.ts
|   +-- briefing-spin-service.ts
|   +-- csv-service.ts
|   +-- dashboard-service.ts
|   +-- file-extraction-service.ts
|   +-- gemini-config.ts
|   +-- patient-profile-mapping-service.ts
|   +-- performance-analysis-service.ts
|   +-- rate-limiter.ts
|   +-- circuit-breaker.ts
|   +-- saved-analyses-service.ts
|   +-- secretary-report-service.ts
|   +-- storage-service.ts
|   +-- supabase.ts
|   +-- transcription-service.ts
|
+-- pages/
|   +-- DashboardPage.tsx
|   +-- BriefingsPage.tsx
|   +-- RecordingsPage.tsx
|   +-- ProfileMappingPage.tsx
|   +-- AnalysesPage.tsx
|   +-- ScriptsPage.tsx
|   +-- SettingsPage.tsx
|   +-- LoginPage.tsx
|
+-- hooks/
|   +-- useScalableRecorder.ts
|   +-- useSimpleRecorder.ts
|
+-- store/
|   +-- auth-store.ts
|
+-- types/
    +-- [definicoes de tipos]
```

### 8.2 Servicos Principais

#### ai-service.ts
Orquestrador central de chamadas IA com:
- Gerenciamento de rate limiting
- Circuit breaker
- Filas de requisicao
- Monitoramento de saude

#### transcription-service.ts
- Transcricao de audio via Gemini
- Sistema anti-loop
- Refinamento de transcricao
- Tracking de progresso

#### briefing-spin-service.ts
- Geracao de briefings SPIN
- Identificacao de perfil DISC
- Scripts por fase
- Deteccao de placeholders

#### patient-profile-mapping-service.ts
- Analise de arquivos de paciente
- Classificacao DISC
- Analise SPIN
- Persistencia em banco

#### performance-analysis-service.ts
- Analise de transcricoes
- Comparacao com framework
- Identificacao de erros
- Narrativa de coaching

#### dashboard-service.ts
- Agregacao de metricas
- Calculo de KPIs
- Analise de tendencias
- Performance por fase

---

## 9. Guia de Uso

### 9.1 Primeiro Acesso

1. **Criar conta** no sistema
2. **Completar onboarding** com dados da clinica
3. **Configurar preferencias** em Settings

### 9.2 Preparando uma Consulta

```
ANTES DA CONSULTA
-----------------
1. Acessar Mapeamento de Perfil
2. Upload da ficha do paciente
3. Analisar perfil DISC gerado
4. Criar Briefing SPIN
5. Revisar scripts e perguntas
6. Memorizar erros fatais
```

### 9.3 Durante a Consulta

```
DURANTE A CONSULTA
------------------
1. Iniciar gravacao (ou usar app externo)
2. Seguir roteiro do briefing
3. Usar perguntas SPIN
4. Observar sinais comportamentais
5. Adaptar tom conforme DISC
6. Encerrar gravacao
```

### 9.4 Apos a Consulta

```
APOS A CONSULTA
---------------
1. Upload do audio (se externo)
2. Aguardar transcricao
3. Selecionar tipo de analise
4. Informar outcome
5. Revisar coaching
6. Salvar para historico
7. Gerar relatorio secretaria (se necessario)
```

### 9.5 Analise de Performance Semanal

```
REVISAO SEMANAL
---------------
1. Acessar Dashboard
2. Filtrar ultimos 7 dias
3. Verificar taxa de conversao
4. Identificar erros recorrentes
5. Revisar fases com menor score
6. Ajustar abordagem
```

---

## 10. Protocolos Anti-Alucinacao

### 10.1 Header Protocol

Todos os prompts incluem banner anti-alucinacao:

```
=================================================================
               PROTOCOLO ANTI-ALUCINACAO ATIVADO
=================================================================
MANDATORIO: Leia 100% do conteudo antes de responder.
USE APENAS: Dados explicitos fornecidos.
PROIBIDO: Inferir, deduzir, assumir ou inventar.
AUSENTE: Use "DADO_NAO_FORNECIDO" para campos sem dados.
=================================================================
```

### 10.2 Validacao de Placeholders

O sistema detecta e corrige automaticamente:

```typescript
const PLACEHOLDERS = [
  'DADO_NAO_FORNECIDO',
  '[inserir',
  '[adicionar',
  '[completar',
  'XXX',
  '...',
  'etc.'
];
```

### 10.3 Sistema de Parse JSON (7 Camadas)

```
RESPOSTA IA
    |
    v
1. Parse direto
    |
    +-- Sucesso --> Retorna
    |
    +-- Falha --> 2. Limpar markdown
                      |
                      +-- Falha --> 3. Extrair de texto misto
                                        |
                                        +-- Falha --> 4. Remover caracteres invisiveis
                                                          |
                                                          +-- Falha --> 5. Corrigir aspas
                                                                            |
                                                                            +-- Falha --> 6. Fechar estruturas truncadas
                                                                                              |
                                                                                              +-- Falha --> 7. jsonrepair library
                                                                                                                |
                                                                                                                +-- Falha --> ERRO
```

---

## 11. Seguranca e Performance

### 11.1 Seguranca

#### Autenticacao
- Supabase Auth com email/senha
- Tokens JWT com refresh automatico
- Sessoes persistentes

#### Autorizacao
- Row Level Security em todas as tabelas
- Isolamento por user_id
- Politicas de acesso no banco

#### Storage
- URLs assinadas com expiracao
- Buckets isolados por usuario
- Validacao de MIME type

### 11.2 Performance

#### Frontend
- Code splitting automatico
- Lazy loading de rotas
- React Query caching
- Debounce em inputs

#### Backend
- Rate limiting (60 req/min)
- Circuit breaker
- Conexao pool Supabase
- Indices no PostgreSQL

### 11.3 Limites do Sistema

| Recurso | Limite |
|---------|--------|
| Arquivo de audio | 100GB |
| Arquivo de perfil | 10MB |
| Tokens de saida | 65.536 |
| Requisicoes/minuto | 60 |
| Requisicoes/hora | 1000 |

---

## 12. Troubleshooting

### 12.1 Problemas Comuns

#### Transcricao nao inicia
```
Causa: Arquivo muito grande ou formato invalido
Solucao:
1. Verificar formato (webm, wav, mp3, mp4, ogg, m4a, aac, flac)
2. Verificar tamanho (< 100GB)
3. Tentar converter para mp3
```

#### Briefing com placeholders
```
Causa: Dados insuficientes fornecidos
Solucao:
1. Fornecer mais contexto do paciente
2. Incluir queixa principal detalhada
3. Adicionar historico relevante
```

#### Dashboard sem dados
```
Causa: Nenhuma analise salva ou filtros restritivos
Solucao:
1. Verificar se ha analises salvas
2. Expandir periodo de filtro
3. Remover filtros de outcome/DISC
```

#### Erro de rate limit
```
Causa: Muitas requisicoes em pouco tempo
Solucao:
1. Aguardar 1 minuto
2. Nao abrir multiplas abas
3. Nao fazer uploads simultaneos
```

### 12.2 Logs e Debug

```typescript
// Ativar logs detalhados no console
localStorage.setItem('debug', 'true');

// Verificar estado da IA
console.log(AIService.getHealthStatus());

// Verificar rate limiter
console.log(RateLimiter.getStatus());
```

---

## 13. Glossario

| Termo | Definicao |
|-------|-----------|
| **Briefing** | Documento de preparacao pre-consulta |
| **SPIN** | Situacao, Problemas, Implicacoes, Necessidades |
| **DISC** | Dominante, Influente, Estavel, Conformista |
| **Transcricao** | Conversao de audio em texto |
| **Outcome** | Resultado da consulta (venda/nao venda) |
| **Ticket** | Valor da venda realizada |
| **Mapeamento** | Analise de perfil do paciente |
| **Coaching** | Orientacao para melhoria |
| **KPI** | Indicador-chave de performance |
| **RLS** | Row Level Security (seguranca por linha) |
| **Circuit Breaker** | Padrao de protecao contra falhas |
| **Rate Limiting** | Controle de taxa de requisicoes |

---

## Apendice A: Variaveis de Ambiente

```env
# Supabase
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-anonima

# Google Gemini
VITE_GEMINI_API_KEY=sua-chave-gemini
```

## Apendice B: Comandos de Desenvolvimento

```bash
# Instalar dependencias
pnpm install

# Iniciar desenvolvimento
pnpm dev

# Build producao
pnpm build

# Preview build
pnpm preview

# Lint
pnpm lint
```

## Apendice C: Estrutura de Tipos Principais

```typescript
// Perfil DISC
type DISCProfile = 'Dominante' | 'Influente' | 'Estavel' | 'Analitico';

// Outcome de consulta
type ConsultationOutcome = 'venda_realizada' | 'venda_perdida';

// Tipo de analise
type AnalysisType =
  | 'briefing_spin'
  | 'performance_analysis'
  | 'secretary_report'
  | 'secretary_closing'
  | 'profile_adherence';

// Status de processamento
type ProcessingStatus = 'processing' | 'completed' | 'failed';
```

---

**Med Briefing v2.0** - Transformando consultas em resultados atraves da inteligencia artificial.

*Documento gerado em Fevereiro de 2026*
