# PORTABILIDADE DE SISTEMA BRIEFING - MED BRIEFING

## Documento de Planejamento Estruturado
**Versão:** 1.0
**Data:** 14/12/2024
**Projeto:** Adaptação do Sistema de Clonagem de Briefing para Contexto Médico

---

# ÍNDICE

1. [Visão Geral do Projeto](#1-visão-geral-do-projeto)
2. [Análise do Sistema Original](#2-análise-do-sistema-original)
3. [Adaptação para Contexto Médico](#3-adaptação-para-contexto-médico)
4. [Arquitetura da Solução](#4-arquitetura-da-solução)
5. [Estrutura de Banco de Dados](#5-estrutura-de-banco-de-dados)
6. [Tipos e Interfaces TypeScript](#6-tipos-e-interfaces-typescript)
7. [Serviços de Backend](#7-serviços-de-backend)
8. [Componentes de UI](#8-componentes-de-ui)
9. [Serviço de IA - Prompts Adaptados](#9-serviço-de-ia---prompts-adaptados)
10. [Fluxos de Integração](#10-fluxos-de-integração)
11. [Testes e Validação](#11-testes-e-validação)
12. [Cronograma de Implementação](#12-cronograma-de-implementação)
13. [Considerações de Segurança](#13-considerações-de-segurança)
14. [Apêndices](#14-apêndices)

---

# 1. VISÃO GERAL DO PROJETO

## 1.1 Objetivo Principal

Adaptar o sistema de "Clonagem de Briefing" (originalmente desenvolvido para contexto de vendas/consultoria empresarial) para o contexto médico-estético da aplicação Med-Briefing. O sistema permitirá que médicos e secretárias façam upload de arquivos (TXT ou PDF) contendo dados do paciente, e a IA realizará um mapeamento completo do perfil comportamental e clínico.

## 1.2 Escopo do Projeto

### 1.2.1 O que SERÁ implementado:
- Upload de arquivos TXT e PDF com dados do paciente
- Extração automática de texto dos arquivos
- Análise de IA para mapeamento completo do perfil
- Perfil comportamental DISC adaptado ao contexto médico
- Mapeamento de queixas, dores e motivações
- Previsão de objeções e estratégias de contorno
- Sugestão de protocolos/tratamentos
- Integração com sistema de pacientes existente
- Geração de briefing pré-consulta personalizado
- Visualização completa do perfil gerado
- Salvamento no banco de dados Supabase

### 1.2.2 O que NÃO será implementado (Exclusões):
- **DW (Data Warehouse)** - Conforme solicitado pelo usuário
- Integração com sistemas externos de prontuário
- Exportação para sistemas de terceiros
- Análise de imagens médicas

## 1.3 Usuários-Alvo

| Usuário | Função | Uso Principal |
|---------|--------|---------------|
| Médico | Profissional de saúde estética | Análise pré-consulta, estratégia de atendimento |
| Secretária | Assistente administrativo | Upload de documentos, preparação de briefings |

## 1.4 Benefícios Esperados

1. **Preparação otimizada para consultas** - Médico entra na consulta já conhecendo o perfil do paciente
2. **Personalização do atendimento** - Abordagem adaptada ao perfil comportamental
3. **Aumento de conversão** - Estratégias de venda consultiva baseadas em dados
4. **Redução de objeções** - Previsão e preparação para resistências comuns
5. **Histórico centralizado** - Todos os briefings salvos e vinculados aos pacientes

---

# 2. ANÁLISE DO SISTEMA ORIGINAL

## 2.1 Fonte de Referência

O sistema original está documentado em `clonagem-de-briefing.md` e foi projetado para consultores de vendas que precisam clonar/adaptar briefings de clientes empresariais.

## 2.2 Componentes do Sistema Original

### 2.2.1 Estrutura de Dados Original

```
SISTEMA ORIGINAL:
├── Dados do Cliente (Empresa)
│   ├── Nome da empresa
│   ├── Segmento de mercado
│   ├── Porte da empresa
│   ├── Faturamento
│   └── Número de funcionários
│
├── Perfil Comportamental (DISC)
│   ├── Perfil primário
│   ├── Perfil secundário
│   ├── Scores por dimensão
│   └── Características comportamentais
│
├── Análise de Dores (SPIN)
│   ├── Situação atual
│   ├── Problemas identificados
│   ├── Implicações
│   └── Necessidades/Payoff
│
├── Objeções Previstas
│   ├── Tipo de objeção
│   ├── Probabilidade
│   ├── Resposta sugerida
│   └── Estratégia de prevenção
│
├── DW (Data Warehouse) - NÃO SERÁ ADAPTADO
│   └── [EXCLUÍDO DO ESCOPO]
│
└── Resumo Executivo
    ├── Visão geral
    ├── Pontos de atenção
    ├── Oportunidades
    └── Estratégia recomendada
```

## 2.3 Fluxo Original

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Upload Arquivo │ --> │  Extração de    │ --> │  Análise IA     │
│  (TXT/PDF)      │     │  Texto          │     │  (Gemini)       │
└─────────────────┘     └─────────────────┘     └─────────────────┘
                                                        │
                                                        v
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Salvar no      │ <-- │  Validação e    │ <-- │  Geração do     │
│  Banco          │     │  Sanitização    │     │  Briefing       │
└─────────────────┘     └─────────────────┘     └─────────────────┘
```

## 2.4 Tecnologias Utilizadas no Original

| Tecnologia | Uso |
|------------|-----|
| Google Gemini 2.0 Flash | Análise de IA |
| JSON Repair | Correção de JSON malformado |
| PDF.js | Extração de texto de PDF |
| TypeScript | Tipagem estática |

---

# 3. ADAPTAÇÃO PARA CONTEXTO MÉDICO

## 3.1 Mapeamento de Conceitos

| Conceito Original | Adaptação Médica |
|-------------------|------------------|
| Cliente/Empresa | Paciente |
| Segmento de mercado | Especialidade procurada |
| Faturamento | Potencial de ticket |
| Funcionários | Contexto familiar |
| Dores empresariais | Queixas estéticas/clínicas |
| ROI | Resultado esperado do tratamento |
| Proposta comercial | Protocolo de tratamento |
| Fechamento de venda | Adesão ao tratamento |

## 3.2 Estrutura de Dados Adaptada

```
SISTEMA MED-BRIEFING ADAPTADO:
├── Dados do Paciente
│   ├── Nome completo
│   ├── Idade
│   ├── Gênero (opcional)
│   ├── Profissão (se disponível)
│   ├── Contexto de vida
│   └── Como chegou à clínica
│
├── Perfil Comportamental DISC (Mantido)
│   ├── Perfil primário (D/I/S/C)
│   ├── Perfil secundário
│   ├── Scores por dimensão (0-100)
│   ├── Características comportamentais
│   ├── Estilo de comunicação
│   │   ├── O que fazer
│   │   ├── O que evitar
│   │   └── Frases-chave
│   ├── Tomada de decisão
│   │   ├── Estilo
│   │   ├── Gatilhos
│   │   └── Barreiras
│   └── Evidências do texto
│
├── Informações de Saúde/Estética
│   ├── Queixas principais
│   │   ├── Descrição
│   │   ├── Severidade (alta/média/baixa)
│   │   ├── Duração
│   │   ├── Impacto na vida
│   │   └── Áreas relacionadas
│   ├── Histórico médico/estético
│   ├── Procedimentos anteriores
│   │   ├── Procedimento
│   │   ├── Data
│   │   ├── Resultado
│   │   └── Observações
│   ├── Contraindicações
│   ├── Expectativas
│   ├── Medos e preocupações
│   └── Motivações
│
├── Histórico e Contexto do Paciente
│   ├── Informações pessoais
│   │   ├── Profissão
│   │   ├── Estilo de vida
│   │   ├── Status familiar
│   │   └── Contexto social
│   ├── Jornada do paciente
│   │   ├── Como descobriu a clínica
│   │   ├── Tentativas anteriores
│   │   └── Situação atual
│   └── Influenciadores
│       ├── Quem influencia decisões
│       └── Círculo social relevante
│
├── Insights para Venda Consultiva (SPIN)
│   ├── Dores identificadas
│   │   ├── Dor
│   │   ├── Categoria (estética/emocional/social/funcional)
│   │   ├── Intensidade
│   │   ├── Implicações
│   │   └── Evidência textual
│   ├── Objeções prováveis
│   │   ├── Objeção
│   │   ├── Tipo (preço/tempo/medo/confiança/prioridade)
│   │   ├── Probabilidade
│   │   ├── Resposta sugerida
│   │   └── Estratégia de prevenção
│   ├── Gatilhos de compra
│   ├── Palavras-gatilho
│   ├── Abordagem recomendada
│   │   ├── Abertura
│   │   ├── Pontos-chave
│   │   └── Estratégia de fechamento
│   ├── Protocolos sugeridos
│   │   ├── Nome do protocolo
│   │   ├── Razão da sugestão
│   │   ├── Prioridade (principal/complementar/futuro)
│   │   ├── Valor estimado
│   │   └── Dores relacionadas
│   └── Oportunidades (upsell/cross-sell)
│       ├── Tipo
│       ├── Descrição
│       └── Timing ideal
│
└── Resumo Executivo
    ├── Visão geral (2-3 frases)
    ├── Top 3 pontos de atenção
    ├── Top 3 oportunidades
    ├── Estratégia recomendada
    ├── Risco de perda
    │   ├── Nível (alto/médio/baixo)
    │   └── Fatores principais
    └── Potencial de ticket
        ├── Nível
        ├── Estimativa
        └── Fatores
```

## 3.3 Diferenças Principais

### 3.3.1 Linguagem e Terminologia

| Original | Adaptado |
|----------|----------|
| "Fechar negócio" | "Adesão ao tratamento" |
| "Proposta comercial" | "Protocolo personalizado" |
| "Cliente" | "Paciente" |
| "Vendedor" | "Médico/Profissional" |
| "Produto/Serviço" | "Tratamento/Procedimento" |
| "Concorrência" | "Outras clínicas/Tratamentos caseiros" |

### 3.3.2 Foco da Análise

**Original:**
- Foco em métricas de negócio
- ROI e payback
- Comparação com concorrência
- Decisores de compra corporativos

**Adaptado:**
- Foco em bem-estar do paciente
- Expectativas vs. realidade
- Segurança e confiança
- Influência familiar/social na decisão

### 3.3.3 Componentes Removidos

- **DW (Data Warehouse):** Removido conforme solicitação
- **Análise de mercado:** Não aplicável
- **Benchmark setorial:** Não aplicável

### 3.3.4 Componentes Adicionados

- **Contraindicações médicas:** Importante para segurança
- **Histórico de procedimentos:** Relevante para continuidade
- **Medos específicos do contexto médico:** Medo de dor, resultado, etc.

---

# 4. ARQUITETURA DA SOLUÇÃO

## 4.1 Visão Geral da Arquitetura

```
┌─────────────────────────────────────────────────────────────────────┐
│                         MED-BRIEFING APP                            │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐     │
│  │   PÁGINAS       │  │   COMPONENTES   │  │   CONTEXTOS     │     │
│  ├─────────────────┤  ├─────────────────┤  ├─────────────────┤     │
│  │ BriefingsPage   │  │ PatientFile     │  │ AuthContext     │     │
│  │ PatientsPage    │  │   Upload        │  │ ThemeContext    │     │
│  │ AnalysesPage    │  │ PatientProfile  │  │                 │     │
│  │ DashboardPage   │  │   Viewer        │  │                 │     │
│  └─────────────────┘  │ ProfileBriefing │  └─────────────────┘     │
│                       │   Generator     │                           │
│                       └─────────────────┘                           │
│                                                                     │
├─────────────────────────────────────────────────────────────────────┤
│                          SERVIÇOS (lib/)                            │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐     │
│  │ patient-profile │  │ patient-profile │  │ ai-service      │     │
│  │   -service.ts   │  │   -briefing     │  │   .ts           │     │
│  │                 │  │   -service.ts   │  │                 │     │
│  │ - extractPDF    │  │ - saveBriefing  │  │ - rateLimit     │     │
│  │ - readTXT       │  │ - getBriefing   │  │ - circuitBreak  │     │
│  │ - analyzeFile   │  │ - linkPatient   │  │                 │     │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘     │
│                                                                     │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐     │
│  │ patient-profile │  │ patient         │  │ supabase        │     │
│  │   -types.ts     │  │   -service.ts   │  │   .ts           │     │
│  │                 │  │                 │  │                 │     │
│  │ - Interfaces    │  │ - CRUD patients │  │ - client        │     │
│  │ - Types         │  │ - link/unlink   │  │ - auth          │     │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘     │
│                                                                     │
├─────────────────────────────────────────────────────────────────────┤
│                          INTEGRAÇÕES                                │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐     │
│  │ Google Gemini   │  │ Supabase        │  │ PDF.js          │     │
│  │ 2.0 Flash       │  │ PostgreSQL      │  │                 │     │
│  │                 │  │                 │  │                 │     │
│  │ - Análise IA    │  │ - Persistência  │  │ - Extração PDF  │     │
│  │ - JSON output   │  │ - RLS           │  │                 │     │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘     │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

## 4.2 Fluxo de Dados Completo

```
FLUXO: Upload de Arquivo até Visualização do Briefing

┌──────────────────────────────────────────────────────────────────────────┐
│ 1. UPLOAD DO ARQUIVO                                                     │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Usuário (Médico/Secretária)                                            │
│       │                                                                  │
│       ▼                                                                  │
│  ┌─────────────────────────────────────────┐                            │
│  │ PatientFileUpload Component             │                            │
│  │                                         │                            │
│  │ - Input: Nome do paciente               │                            │
│  │ - Input: Idade do paciente              │                            │
│  │ - Input: Arquivo (TXT ou PDF)           │                            │
│  │                                         │                            │
│  │ Validações:                             │                            │
│  │ - Tipo de arquivo (pdf/txt)             │                            │
│  │ - Tamanho máximo (10MB)                 │                            │
│  │ - Campos obrigatórios preenchidos       │                            │
│  └─────────────────────────────────────────┘                            │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ 2. EXTRAÇÃO DE TEXTO                                                     │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌─────────────────────────────────────────┐                            │
│  │ patient-profile-service.ts              │                            │
│  │                                         │                            │
│  │ SE arquivo é PDF:                       │                            │
│  │   → extractTextFromPDF(file)            │                            │
│  │   → Usa PDF.js para extrair texto       │                            │
│  │   → Concatena texto de todas as páginas │                            │
│  │                                         │                            │
│  │ SE arquivo é TXT:                       │                            │
│  │   → readTextFile(file)                  │                            │
│  │   → FileReader.readAsText()             │                            │
│  │                                         │                            │
│  │ Validação:                              │                            │
│  │ - Mínimo 50 caracteres de conteúdo      │                            │
│  └─────────────────────────────────────────┘                            │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ 3. ANÁLISE COM IA                                                        │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌─────────────────────────────────────────┐                            │
│  │ analyzePatientFile()                    │                            │
│  │                                         │                            │
│  │ Input:                                  │                            │
│  │ - patientName: string                   │                            │
│  │ - patientAge: number                    │                            │
│  │ - fileContent: string                   │                            │
│  │ - fileName: string                      │                            │
│  │ - fileType: 'pdf' | 'txt'               │                            │
│  │                                         │                            │
│  │ Processo:                               │                            │
│  │ 1. Monta prompt especializado           │                            │
│  │ 2. Envia para Gemini 2.0 Flash          │                            │
│  │ 3. Recebe resposta em JSON              │                            │
│  │ 4. Valida e repara JSON se necessário   │                            │
│  │ 5. Sanitiza placeholders                │                            │
│  │ 6. Retorna PatientProfileBriefing       │                            │
│  └─────────────────────────────────────────┘                            │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ 4. VISUALIZAÇÃO DO BRIEFING                                              │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌─────────────────────────────────────────┐                            │
│  │ PatientProfileViewer Component          │                            │
│  │                                         │                            │
│  │ Seções exibidas:                        │                            │
│  │ 1. Header com dados do paciente         │                            │
│  │ 2. Perfil DISC com scores               │                            │
│  │ 3. Resumo executivo                     │                            │
│  │ 4. Risco de perda e potencial           │                            │
│  │ 5. Queixas e informações de saúde       │                            │
│  │ 6. Dores e objeções (SPIN)              │                            │
│  │ 7. Abordagem e comunicação              │                            │
│  │ 8. Protocolos sugeridos                 │                            │
│  │                                         │                            │
│  │ Ações disponíveis:                      │                            │
│  │ - Imprimir                              │                            │
│  │ - Exportar PDF                          │                            │
│  │ - Salvar paciente                       │                            │
│  └─────────────────────────────────────────┘                            │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ 5. SALVAMENTO NO BANCO                                                   │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌─────────────────────────────────────────┐                            │
│  │ patient-profile-briefing-service.ts     │                            │
│  │                                         │                            │
│  │ savePatientProfileBriefing():           │                            │
│  │ - Converte para formato do banco        │                            │
│  │ - Insere em patient_profile_briefings   │                            │
│  │ - Retorna briefing com ID               │                            │
│  │                                         │                            │
│  │ createPatientFromBriefing():            │                            │
│  │ - Cria registro em patients             │                            │
│  │ - Vincula briefing ao paciente          │                            │
│  │ - Retorna patient_id                    │                            │
│  └─────────────────────────────────────────┘                            │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
```

## 4.3 Diagrama de Componentes

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              App.tsx                                    │
│                                                                         │
│  Routes:                                                                │
│  - /briefings      → BriefingsPage                                     │
│  - /pacientes      → PatientsPage (NOVO)                               │
│  - /analises       → AnalysesPage                                      │
│  - /gravacoes      → RecordingsPage                                    │
│  - /dashboard      → DashboardPage                                     │
│  - /scripts        → ScriptsPage                                       │
│  - /configuracoes  → SettingsPage                                      │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                           PatientsPage.tsx                              │
│                                                                         │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐     │
│  │ PatientsList     │  │ PatientFileUpload│  │ PatientProfile   │     │
│  │                  │  │                  │  │ Viewer           │     │
│  │ - Lista pacientes│  │ - Upload arquivo │  │ - Exibe briefing │     │
│  │ - Filtros        │  │ - Nome/idade     │  │ - Ações          │     │
│  │ - Busca          │  │ - Validações     │  │ - Impressão      │     │
│  └──────────────────┘  └──────────────────┘  └──────────────────┘     │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

# 5. ESTRUTURA DE BANCO DE DADOS

## 5.1 Tabelas Existentes (Já implementadas)

### 5.1.1 Tabela: `patients`

```sql
-- Já existe no sistema
CREATE TABLE patients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  age INTEGER,
  phone TEXT,
  email TEXT,
  gender TEXT CHECK (gender IN ('Masculino', 'Feminino', 'Outro', 'Prefiro não informar')),
  main_complaint TEXT,
  medical_history TEXT,
  notes TEXT,
  behavioral_profile TEXT CHECK (behavioral_profile IN ('Dominante', 'Influente', 'Estável', 'Analítico')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 5.1.2 Tabela: `patient_profile_briefings`

```sql
-- Já existe no sistema
CREATE TABLE patient_profile_briefings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,

  -- Dados básicos
  patient_name TEXT NOT NULL,
  patient_age INTEGER NOT NULL,

  -- Arquivo fonte
  source_file_name TEXT NOT NULL,
  source_file_type TEXT NOT NULL CHECK (source_file_type IN ('pdf', 'txt')),
  extracted_text_length INTEGER,

  -- Perfil DISC
  primary_profile TEXT NOT NULL CHECK (primary_profile IN ('Dominante', 'Influente', 'Estável', 'Analítico')),
  secondary_profile TEXT CHECK (secondary_profile IN ('Dominante', 'Influente', 'Estável', 'Analítico')),
  disc_scores JSONB NOT NULL DEFAULT '{"dominance": 25, "influence": 25, "steadiness": 25, "conscientiousness": 25}',
  behavioral_characteristics TEXT[] DEFAULT '{}',
  communication_style JSONB DEFAULT '{"doThis": [], "avoidThis": [], "keyPhrases": []}',
  decision_making JSONB DEFAULT '{"style": "", "triggers": [], "barriers": []}',
  behavioral_evidence TEXT[] DEFAULT '{}',

  -- Informações de saúde (JSON completo)
  health_info JSONB NOT NULL DEFAULT '{}',

  -- Histórico do paciente (JSON completo)
  patient_history JSONB DEFAULT '{}',

  -- Insights para venda (JSON completo)
  sales_insights JSONB NOT NULL DEFAULT '{}',

  -- Resumo executivo (JSON completo)
  executive_summary JSONB NOT NULL DEFAULT '{}',

  -- Metadata
  confidence_score INTEGER DEFAULT 75 CHECK (confidence_score >= 0 AND confidence_score <= 100),
  warnings TEXT[] DEFAULT '{}',

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

## 5.2 Estrutura JSON dos Campos JSONB

### 5.2.1 Campo: `disc_scores`

```json
{
  "dominance": 75,
  "influence": 45,
  "steadiness": 30,
  "conscientiousness": 50
}
```

### 5.2.2 Campo: `communication_style`

```json
{
  "doThis": [
    "Seja direto e objetivo",
    "Apresente resultados antes do processo",
    "Use dados e evidências"
  ],
  "avoidThis": [
    "Não seja muito detalhista no início",
    "Evite rodeios",
    "Não pressione emocionalmente"
  ],
  "keyPhrases": [
    "Resultado comprovado",
    "Método eficiente",
    "Sem perda de tempo"
  ]
}
```

### 5.2.3 Campo: `decision_making`

```json
{
  "style": "Rápido e baseado em resultados",
  "triggers": [
    "Ver resultados de outros pacientes",
    "Garantias de resultado",
    "Prazo definido"
  ],
  "barriers": [
    "Incerteza sobre resultados",
    "Processo muito longo",
    "Falta de controle"
  ]
}
```

### 5.2.4 Campo: `health_info`

```json
{
  "mainComplaints": [
    {
      "complaint": "Linhas de expressão na testa",
      "severity": "alta",
      "duration": "3 anos",
      "impact": "Aparência cansada em reuniões de trabalho",
      "relatedAreas": ["testa", "glabela", "contorno dos olhos"]
    }
  ],
  "medicalHistory": [
    "Sem alergias conhecidas",
    "Não usa medicamentos contínuos"
  ],
  "previousProcedures": [
    {
      "procedure": "Toxina botulínica",
      "date": "2023-06",
      "result": "satisfatório",
      "notes": "Durou 4 meses"
    }
  ],
  "contraindications": [
    "Gestação - descartada"
  ],
  "expectations": [
    "Aparência mais jovem e descansada",
    "Resultado natural, sem exagero"
  ],
  "fears": [
    "Ficar com aparência artificial",
    "Dor durante o procedimento"
  ],
  "motivations": [
    "Evento importante em 2 meses",
    "Promoção no trabalho"
  ]
}
```

### 5.2.5 Campo: `patient_history`

```json
{
  "personalInfo": {
    "profession": "Executiva de Marketing",
    "lifestyle": "Ativo, academia 3x semana",
    "familyStatus": "Casada, 2 filhos",
    "socialContext": "Alto nível de exposição social"
  },
  "patientJourney": {
    "awareness": "Indicação de amiga que fez procedimento aqui",
    "previousAttempts": [
      "Cremes anti-idade por 2 anos",
      "Uma sessão de peeling em outra clínica"
    ],
    "currentSituation": "Insatisfeita com resultados de cremes"
  },
  "influencers": {
    "decisionInfluencers": ["Marido apoia", "Amigas que já fizeram"],
    "socialCircle": "Círculo social com alto padrão estético"
  }
}
```

### 5.2.6 Campo: `sales_insights`

```json
{
  "pains": [
    {
      "pain": "Aparência cansada afeta autoconfiança em reuniões",
      "category": "emocional",
      "intensity": "alta",
      "implications": [
        "Pode afetar desempenho profissional",
        "Impacto na autoestima",
        "Evita fotos e vídeos"
      ],
      "evidence": "\"Me sinto mal quando vejo meu rosto nas videoconferências\""
    }
  ],
  "likelyObjections": [
    {
      "objection": "O preço está acima do que eu esperava",
      "type": "preço",
      "probability": "alta",
      "suggestedResponse": "Entendo sua preocupação. Quando pensamos em custo-benefício, esse protocolo dura em média 8 meses. Dividido por mês, é menos que um creme premium.",
      "preventionStrategy": "Ancorar valor antes de falar preço. Mostrar custo mensal vs resultado."
    }
  ],
  "buyingTriggers": [
    "Evento importante próximo",
    "Ver antes/depois de casos similares",
    "Garantia de naturalidade"
  ],
  "triggerWords": [
    "natural",
    "resultado",
    "confiança",
    "rejuvenescimento",
    "descansada"
  ],
  "recommendedApproach": {
    "opening": "Maria, vi que você foi indicada pela Ana. Ela ficou muito satisfeita com o resultado. Me conta, o que te trouxe aqui hoje?",
    "keyPoints": [
      "Focar em resultado natural, não em quantidade de produto",
      "Mostrar casos de perfil executivo similar",
      "Enfatizar discrição e tempo de recuperação"
    ],
    "closingStrategy": "Para seu evento em 2 meses, precisamos iniciar em até 2 semanas para ter o resultado ideal. Qual dia funciona melhor para você?"
  },
  "suggestedProtocols": [
    {
      "name": "Protocolo Rejuvenescimento Facial Completo",
      "reason": "Aborda todas as queixas de forma integrada",
      "priority": "principal",
      "estimatedValue": "R$ 4.500,00",
      "relatedPains": ["linhas de expressão", "aparência cansada"]
    },
    {
      "name": "Skinbooster",
      "reason": "Complementa hidratação e luminosidade",
      "priority": "complementar",
      "estimatedValue": "R$ 1.200,00",
      "relatedPains": ["pele sem viço"]
    }
  ],
  "opportunities": [
    {
      "type": "upsell",
      "description": "Protocolo de manutenção trimestral",
      "timing": "Após resultado do primeiro protocolo"
    },
    {
      "type": "cross_sell",
      "description": "Tratamento para mãos (exposição em reuniões)",
      "timing": "Segunda consulta"
    }
  ]
}
```

### 5.2.7 Campo: `executive_summary`

```json
{
  "overview": "Paciente com perfil Dominante, executiva de 42 anos, busca rejuvenescimento facial para evento importante. Alta motivação e capacidade financeira. Principal desafio: expectativa de resultado rápido.",
  "keyAttentionPoints": [
    "Perfil impaciente - manter comunicação objetiva",
    "Expectativa de resultado imediato - alinhar tempo real",
    "Experiência prévia com toxina - verificar satisfação"
  ],
  "keyOpportunities": [
    "Alto ticket potencial - aberta a protocolo completo",
    "Evento próximo cria urgência natural",
    "Pode indicar colegas de trabalho"
  ],
  "recommendedStrategy": "Abordagem direta com foco em resultados. Apresentar protocolo completo de primeira, com timeline claro até o evento.",
  "lossRisk": {
    "level": "baixo",
    "mainFactors": [
      "Alta motivação pelo evento",
      "Veio por indicação positiva",
      "Capacidade financeira confirmada"
    ]
  },
  "ticketPotential": {
    "level": "alto",
    "estimate": "R$ 5.000 - R$ 8.000",
    "factors": [
      "Perfil executivo com renda alta",
      "Disposta a investir para resultado",
      "Aberta a protocolo completo"
    ]
  }
}
```

## 5.3 Índices e Otimizações

```sql
-- Índices já existentes
CREATE INDEX idx_patient_profile_briefings_user_id ON patient_profile_briefings(user_id);
CREATE INDEX idx_patient_profile_briefings_patient_id ON patient_profile_briefings(patient_id);
CREATE INDEX idx_patient_profile_briefings_patient_name ON patient_profile_briefings(patient_name);
CREATE INDEX idx_patient_profile_briefings_primary_profile ON patient_profile_briefings(primary_profile);
CREATE INDEX idx_patient_profile_briefings_created_at ON patient_profile_briefings(created_at DESC);

-- Índices GIN para busca em JSONB
CREATE INDEX idx_patient_profile_briefings_health_info ON patient_profile_briefings USING GIN (health_info);
CREATE INDEX idx_patient_profile_briefings_sales_insights ON patient_profile_briefings USING GIN (sales_insights);
```

## 5.4 Row Level Security (RLS)

```sql
-- Políticas já implementadas
ALTER TABLE patient_profile_briefings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own patient profile briefings" ON patient_profile_briefings
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own patient profile briefings" ON patient_profile_briefings
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own patient profile briefings" ON patient_profile_briefings
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own patient profile briefings" ON patient_profile_briefings
  FOR DELETE USING (auth.uid() = user_id);
```

## 5.5 View para Listagem Rápida

```sql
-- Já existe
CREATE OR REPLACE VIEW patient_profile_briefings_summary AS
SELECT
  ppb.id,
  ppb.user_id,
  ppb.patient_id,
  ppb.patient_name,
  ppb.patient_age,
  ppb.primary_profile,
  ppb.secondary_profile,
  ppb.confidence_score,
  ppb.source_file_name,
  ppb.created_at,
  ppb.executive_summary->>'overview' AS overview,
  ppb.executive_summary->'lossRisk'->>'level' AS loss_risk_level,
  ppb.executive_summary->'ticketPotential'->>'level' AS ticket_potential_level,
  jsonb_array_length(COALESCE(ppb.health_info->'mainComplaints', '[]'::jsonb)) AS complaints_count,
  jsonb_array_length(COALESCE(ppb.sales_insights->'pains', '[]'::jsonb)) AS pains_count,
  jsonb_array_length(COALESCE(ppb.sales_insights->'likelyObjections', '[]'::jsonb)) AS objections_count,
  jsonb_array_length(COALESCE(ppb.sales_insights->'suggestedProtocols', '[]'::jsonb)) AS protocols_count,
  p.name AS linked_patient_name
FROM patient_profile_briefings ppb
LEFT JOIN patients p ON ppb.patient_id = p.id;
```

---

# 6. TIPOS E INTERFACES TYPESCRIPT

## 6.1 Arquivo: `src/lib/patient-profile-types.ts`

Este arquivo já existe e contém todas as interfaces necessárias. Abaixo está a documentação detalhada:

### 6.1.1 Interface Principal: `PatientProfileBriefing`

```typescript
export interface PatientProfileBriefing {
  // Dados básicos (informados pelo usuário no upload)
  patientName: string;      // Nome completo do paciente
  patientAge: number;       // Idade do paciente

  // Dados do arquivo fonte
  sourceFileName: string;   // Nome do arquivo original
  sourceFileType: 'pdf' | 'txt';  // Tipo do arquivo

  // Perfil Comportamental DISC
  behavioralProfile: BehavioralProfile;

  // Informações de Saúde/Estética
  healthInfo: HealthInfo;

  // Histórico e Contexto
  patientHistory: PatientHistory;

  // Análise para Venda Consultiva
  salesInsights: SalesInsights;

  // Resumo Executivo
  executiveSummary: ProfileExecutiveSummary;

  // Metadados da análise
  metadata: ProfileMetadata;
}
```

### 6.1.2 Interface: `BehavioralProfile`

```typescript
export interface BehavioralProfile {
  // Perfil DISC principal e secundário
  primaryProfile: 'Dominante' | 'Influente' | 'Estável' | 'Analítico';
  secondaryProfile?: 'Dominante' | 'Influente' | 'Estável' | 'Analítico';

  // Scores por dimensão (0-100)
  scores: {
    dominance: number;      // D - Dominância
    influence: number;      // I - Influência
    steadiness: number;     // S - Estabilidade
    conscientiousness: number;  // C - Conformidade
  };

  // Características comportamentais identificadas
  characteristics: string[];

  // Guia de comunicação
  communicationStyle: {
    doThis: string[];     // O que fazer na comunicação
    avoidThis: string[];  // O que evitar na comunicação
    keyPhrases: string[]; // Frases-chave recomendadas
  };

  // Análise de tomada de decisão
  decisionMaking: {
    style: string;        // Estilo de decisão
    triggers: string[];   // O que acelera a decisão
    barriers: string[];   // O que impede a decisão
  };

  // Trechos do texto que evidenciam o perfil
  evidence: string[];
}
```

### 6.1.3 Interface: `HealthInfo`

```typescript
export interface HealthInfo {
  // Queixas principais do paciente
  mainComplaints: ComplaintInfo[];

  // Histórico médico/estético relevante
  medicalHistory: string[];

  // Procedimentos realizados anteriormente
  previousProcedures: ProcedureInfo[];

  // Contraindicações identificadas
  contraindications: string[];

  // O que o paciente espera alcançar
  expectations: string[];

  // Medos e preocupações
  fears: string[];

  // O que motiva o paciente
  motivations: string[];
}

export interface ComplaintInfo {
  complaint: string;                    // Descrição da queixa
  severity: 'alta' | 'média' | 'baixa'; // Severidade
  duration?: string;                    // Há quanto tempo
  impact: string;                       // Impacto na vida
  relatedAreas: string[];               // Áreas do corpo relacionadas
}

export interface ProcedureInfo {
  procedure: string;                                    // Nome do procedimento
  date?: string;                                        // Data aproximada
  result?: 'satisfatório' | 'parcial' | 'insatisfatório'; // Resultado
  notes?: string;                                       // Observações
}
```

### 6.1.4 Interface: `PatientHistory`

```typescript
export interface PatientHistory {
  // Informações pessoais extraídas
  personalInfo: {
    profession?: string;    // Profissão
    lifestyle?: string;     // Estilo de vida
    familyStatus?: string;  // Status familiar
    socialContext?: string; // Contexto social
  };

  // Jornada do paciente até aqui
  patientJourney: {
    awareness: string;         // Como descobriu/chegou
    previousAttempts: string[]; // Tentativas anteriores
    currentSituation: string;  // Situação atual
  };

  // Influenciadores da decisão
  influencers: {
    decisionInfluencers: string[]; // Quem influencia
    socialCircle: string;          // Círculo social
  };
}
```

### 6.1.5 Interface: `SalesInsights`

```typescript
export interface SalesInsights {
  // Dores identificadas (metodologia SPIN)
  pains: PainPoint[];

  // Objeções que provavelmente surgirão
  likelyObjections: ObjectionPrediction[];

  // O que pode acelerar a decisão de compra
  buyingTriggers: string[];

  // Palavras-chave para usar na consulta
  triggerWords: string[];

  // Estratégia de abordagem
  recommendedApproach: {
    opening: string;          // Como abrir a consulta
    keyPoints: string[];      // Pontos importantes
    closingStrategy: string;  // Como fechar
  };

  // Protocolos/tratamentos sugeridos
  suggestedProtocols: ProtocolSuggestion[];

  // Oportunidades de venda adicional
  opportunities: {
    type: 'upsell' | 'cross_sell' | 'package';
    description: string;
    timing: string;
  }[];
}

export interface PainPoint {
  pain: string;                                           // A dor identificada
  category: 'estética' | 'emocional' | 'social' | 'funcional'; // Categoria
  intensity: 'alta' | 'média' | 'baixa';                  // Intensidade
  implications: string[];                                  // Se não resolver...
  evidence: string;                                        // Trecho que comprova
}

export interface ObjectionPrediction {
  objection: string;                                       // A objeção
  type: 'preço' | 'tempo' | 'medo' | 'confiança' | 'prioridade' | 'outro';
  probability: 'alta' | 'média' | 'baixa';                // Chance de surgir
  suggestedResponse: string;                               // Como responder
  preventionStrategy?: string;                             // Como prevenir
}

export interface ProtocolSuggestion {
  name: string;                                            // Nome do protocolo
  reason: string;                                          // Por que sugeri
  priority: 'principal' | 'complementar' | 'futuro';      // Prioridade
  estimatedValue?: string;                                 // Valor estimado
  relatedPains: string[];                                  // Dores que resolve
}
```

### 6.1.6 Interface: `ProfileExecutiveSummary`

```typescript
export interface ProfileExecutiveSummary {
  // Resumo em 2-3 frases
  overview: string;

  // Top 3 pontos de atenção
  keyAttentionPoints: string[];

  // Top 3 oportunidades
  keyOpportunities: string[];

  // Estratégia em uma frase
  recommendedStrategy: string;

  // Análise de risco de perda
  lossRisk: {
    level: 'alto' | 'médio' | 'baixo';
    mainFactors: string[];
  };

  // Potencial de ticket
  ticketPotential: {
    level: 'alto' | 'médio' | 'baixo';
    estimate?: string;
    factors: string[];
  };
}
```

### 6.1.7 Interface: `ProfileMetadata`

```typescript
export interface ProfileMetadata {
  generatedAt: string;        // Data/hora da geração
  sourceFile: string;         // Arquivo fonte
  extractedTextLength: number; // Tamanho do texto extraído
  confidenceScore: number;    // Score de confiança (0-100)
  warnings?: string[];        // Avisos sobre a análise
}
```

### 6.1.8 Interface de Request

```typescript
export interface AnalyzePatientFileRequest {
  patientName: string;
  patientAge: number;
  fileContent: string;
  fileName: string;
  fileType: 'pdf' | 'txt';
}
```

## 6.2 Tipos de Perfil DISC - Características

```typescript
// Constantes para cada perfil DISC
export const DISC_PROFILES = {
  Dominante: {
    label: 'Dominante',
    color: 'text-red-600',
    bgColor: 'bg-red-100',
    icon: '🎯',
    characteristics: [
      'Foco em resultados',
      'Direto e objetivo',
      'Impaciente com detalhes',
      'Gosta de controle',
      'Decide rápido'
    ],
    communication: {
      doThis: [
        'Seja direto e vá ao ponto',
        'Foque em resultados',
        'Dê opções e deixe decidir',
        'Respeite o tempo'
      ],
      avoidThis: [
        'Rodeios e detalhes excessivos',
        'Indecisão',
        'Falta de objetividade',
        'Pressão emocional'
      ]
    }
  },
  Influente: {
    label: 'Influente',
    color: 'text-yellow-600',
    bgColor: 'bg-yellow-100',
    icon: '⭐',
    characteristics: [
      'Entusiasta e otimista',
      'Gosta de socializar',
      'Emotivo',
      'Impulsivo nas decisões',
      'Busca reconhecimento'
    ],
    communication: {
      doThis: [
        'Seja caloroso e amigável',
        'Conte histórias e casos',
        'Elogie genuinamente',
        'Deixe expressar sentimentos'
      ],
      avoidThis: [
        'Ser frio ou distante',
        'Focar só em números',
        'Ignorar o lado emocional',
        'Pressionar com prazos rígidos'
      ]
    }
  },
  Estável: {
    label: 'Estável',
    color: 'text-green-600',
    bgColor: 'bg-green-100',
    icon: '🛡️',
    characteristics: [
      'Busca segurança',
      'Paciente e leal',
      'Evita mudanças bruscas',
      'Precisa de tempo',
      'Valoriza relacionamentos'
    ],
    communication: {
      doThis: [
        'Dê tempo para decidir',
        'Transmita segurança',
        'Seja consistente',
        'Mostre garantias'
      ],
      avoidThis: [
        'Pressionar por decisão rápida',
        'Mudanças súbitas',
        'Falta de follow-up',
        'Insegurança ou dúvidas'
      ]
    }
  },
  Analítico: {
    label: 'Analítico',
    color: 'text-blue-600',
    bgColor: 'bg-blue-100',
    icon: '📊',
    characteristics: [
      'Detalhista e preciso',
      'Lógico e racional',
      'Questiona muito',
      'Precisa de dados',
      'Avesso a riscos'
    ],
    communication: {
      doThis: [
        'Apresente dados e evidências',
        'Seja preciso e detalhado',
        'Responda todas as perguntas',
        'Dê tempo para análise'
      ],
      avoidThis: [
        'Generalizar ou ser vago',
        'Pressão emocional',
        'Falta de evidências',
        'Pressa nas decisões'
      ]
    }
  }
} as const;
```

---

# 7. SERVIÇOS DE BACKEND

## 7.1 Visão Geral dos Serviços

```
src/lib/
├── patient-profile-service.ts      # Extração de texto e análise IA
├── patient-profile-briefing-service.ts  # CRUD no banco de dados
├── patient-profile-types.ts        # Tipos e interfaces
├── patient-service.ts              # CRUD de pacientes
├── ai-service.ts                   # Rate limiting e circuit breaker
├── supabase.ts                     # Cliente Supabase
└── placeholder-sanitizer.ts        # Sanitização de placeholders
```

## 7.2 Serviço: `patient-profile-service.ts`

### 7.2.1 Funções de Extração de Texto

```typescript
/**
 * Extrai texto de um arquivo PDF usando PDF.js
 */
export async function extractTextFromPDF(file: File): Promise<string> {
  // Usa PDF.js (pdfjs-dist) para extrair texto
  // Concatena texto de todas as páginas
  // Retorna string com conteúdo extraído
}

/**
 * Lê conteúdo de um arquivo de texto
 */
export async function readTextFile(file: File): Promise<string> {
  // Usa FileReader.readAsText()
  // Retorna conteúdo como string
}
```

### 7.2.2 Função Principal de Análise

```typescript
/**
 * Analisa arquivo do paciente usando IA (Gemini)
 */
export async function analyzePatientFile(
  request: AnalyzePatientFileRequest
): Promise<PatientProfileBriefing> {
  // 1. Validar input
  // 2. Montar prompt especializado
  // 3. Chamar Gemini 2.0 Flash
  // 4. Processar resposta JSON
  // 5. Validar e reparar JSON se necessário
  // 6. Sanitizar placeholders
  // 7. Retornar PatientProfileBriefing
}
```

### 7.2.3 Funções Auxiliares

```typescript
/**
 * Retorna configurações de exibição para perfil DISC
 */
export function getDISCProfileDisplay(profile: string): {
  label: string;
  color: string;
  bgColor: string;
  icon: string;
}

/**
 * Retorna cor baseada na severidade
 */
export function getSeverityColor(severity: string): string
```

## 7.3 Serviço: `patient-profile-briefing-service.ts`

### 7.3.1 Funções CRUD

```typescript
// CRIAR
export async function savePatientProfileBriefing(
  userId: string,
  briefing: PatientProfileBriefing,
  patientId?: string
): Promise<PatientProfileBriefing & { id: string; patientId: string | null }>

// LER - Por ID
export async function getPatientProfileBriefing(
  briefingId: string
): Promise<(PatientProfileBriefing & { id: string; patientId: string | null }) | null>

// LER - Por usuário
export async function getUserPatientProfileBriefings(
  userId: string
): Promise<(PatientProfileBriefing & { id: string; patientId: string | null })[]>

// LER - Por paciente
export async function getPatientProfileBriefingsByPatient(
  patientId: string
): Promise<(PatientProfileBriefing & { id: string; patientId: string | null })[]>

// ATUALIZAR
export async function updatePatientProfileBriefing(
  briefingId: string,
  updates: Partial<PatientProfileBriefing>
): Promise<PatientProfileBriefing & { id: string; patientId: string | null }>

// DELETAR
export async function deletePatientProfileBriefing(briefingId: string): Promise<void>
```

### 7.3.2 Funções de Vinculação

```typescript
// Vincular briefing a paciente
export async function linkBriefingToPatient(
  briefingId: string,
  patientId: string
): Promise<void>

// Desvincular briefing de paciente
export async function unlinkBriefingFromPatient(briefingId: string): Promise<void>

// Criar paciente a partir do briefing
export async function createPatientFromBriefing(
  userId: string,
  briefing: PatientProfileBriefing & { id: string }
): Promise<string>  // Retorna patient_id
```

### 7.3.3 Funções de Busca

```typescript
// Buscar por perfil DISC
export async function getProfileBriefingsByDISC(
  userId: string,
  profile: 'Dominante' | 'Influente' | 'Estável' | 'Analítico'
): Promise<(PatientProfileBriefing & { id: string; patientId: string | null })[]>

// Contar briefings do usuário
export async function countUserBriefings(userId: string): Promise<number>

// Buscar briefings recentes
export async function getRecentBriefings(
  userId: string,
  limit?: number
): Promise<(PatientProfileBriefing & { id: string; patientId: string | null })[]>
```

## 7.4 Serviço: `patient-service.ts`

### 7.4.1 CRUD de Pacientes

```typescript
// Interface do Paciente
export interface Patient {
  id: string;
  user_id: string;
  name: string;
  age: number | null;
  phone: string | null;
  email: string | null;
  gender: 'Masculino' | 'Feminino' | 'Outro' | 'Prefiro não informar' | null;
  main_complaint: string | null;
  medical_history: string | null;
  notes: string | null;
  behavioral_profile: 'Dominante' | 'Influente' | 'Estável' | 'Analítico' | null;
  created_at: string;
  updated_at: string;
}

// Criar paciente
export async function createPatient(
  userId: string,
  data: Omit<Patient, 'id' | 'user_id' | 'created_at' | 'updated_at'>
): Promise<Patient>

// Buscar paciente por ID
export async function getPatient(patientId: string): Promise<Patient | null>

// Listar pacientes do usuário
export async function getUserPatients(userId: string): Promise<Patient[]>

// Atualizar paciente
export async function updatePatient(
  patientId: string,
  updates: Partial<Patient>
): Promise<Patient>

// Deletar paciente
export async function deletePatient(patientId: string): Promise<void>

// Buscar pacientes por nome
export async function searchPatientsByName(
  userId: string,
  searchTerm: string
): Promise<Patient[]>

// Buscar pacientes por perfil
export async function getPatientsByProfile(
  userId: string,
  profile: string
): Promise<Patient[]>
```

---

# 8. COMPONENTES DE UI

## 8.1 Estrutura de Componentes

```
src/components/
├── patient-profile/
│   ├── PatientFileUpload.tsx       # Upload e análise de arquivo
│   ├── PatientProfileViewer.tsx    # Visualização do briefing
│   ├── PatientProfileCard.tsx      # Card resumido do briefing
│   └── PatientProfileList.tsx      # Lista de briefings
│
├── patients/
│   ├── PatientsList.tsx            # Lista de pacientes
│   ├── PatientCard.tsx             # Card do paciente
│   ├── PatientDetail.tsx           # Detalhes do paciente
│   └── PatientForm.tsx             # Formulário de paciente
│
└── shared/
    ├── DISCBadge.tsx               # Badge do perfil DISC
    ├── SeverityBadge.tsx           # Badge de severidade
    └── FileDropzone.tsx            # Área de drop de arquivos
```

## 8.2 Componente: `PatientFileUpload.tsx`

### 8.2.1 Propósito
Componente para upload de arquivo do paciente e geração do briefing de perfil.

### 8.2.2 Props

```typescript
interface PatientFileUploadProps {
  onAnalysisComplete: (briefing: PatientProfileBriefing) => void;
  onCancel: () => void;
}
```

### 8.2.3 Estados

```typescript
type Step = 'input' | 'uploading' | 'analyzing' | 'complete';

const [step, setStep] = useState<Step>('input');
const [patientName, setPatientName] = useState('');
const [patientAge, setPatientAge] = useState('');
const [selectedFile, setSelectedFile] = useState<File | null>(null);
const [error, setError] = useState<string | null>(null);
const [progress, setProgress] = useState('');
```

### 8.2.4 Fluxo do Componente

```
1. ESTADO: input
   - Formulário com nome, idade e upload de arquivo
   - Validações: tipo (pdf/txt), tamanho (max 10MB)
   - Drag and drop habilitado

2. ESTADO: uploading
   - Mostra spinner de carregamento
   - Extrai texto do arquivo (PDF ou TXT)

3. ESTADO: analyzing
   - Mostra progresso da análise
   - Chama analyzePatientFile()
   - Aguarda resposta da IA

4. ESTADO: complete
   - Mostra check de sucesso
   - Chama onAnalysisComplete(briefing)
```

### 8.2.5 Validações

| Campo | Validação |
|-------|-----------|
| Nome | Obrigatório, não vazio |
| Idade | Obrigatório, 1-120 |
| Arquivo | Obrigatório, pdf ou txt, max 10MB |
| Conteúdo | Mínimo 50 caracteres |

## 8.3 Componente: `PatientProfileViewer.tsx`

### 8.3.1 Propósito
Exibe o briefing de perfil completo do paciente em formato visual rico.

### 8.3.2 Props

```typescript
interface PatientProfileViewerProps {
  briefing: PatientProfileBriefing;
  onClose?: () => void;
  onSavePatient?: (briefing: PatientProfileBriefing) => void;
  isSaving?: boolean;
}
```

### 8.3.3 Seções Exibidas

```
1. HEADER
   - Nome e idade do paciente
   - Perfil DISC com badge colorido
   - Botões: Imprimir, Exportar PDF, Salvar Paciente

2. VISÃO GERAL
   - Overview do resumo executivo
   - Estratégia recomendada

3. PERFIL DISC
   - Scores das 4 dimensões em cards coloridos
   - Características comportamentais em badges

4. RISCO E POTENCIAL (2 colunas)
   - Risco de perda com nível e fatores
   - Potencial de ticket com estimativa e fatores

5. PONTOS DE ATENÇÃO E OPORTUNIDADES (2 colunas)
   - Lista numerada de pontos de atenção
   - Lista numerada de oportunidades

6. QUEIXAS E SAÚDE
   - Cards de queixas principais com severidade
   - Grid: Expectativas, Medos, Motivações
   - Contraindicações (se houver)

7. DORES E OBJEÇÕES (SPIN)
   - Cards de dores com categoria e intensidade
   - Objeções com resposta sugerida e prevenção

8. ABORDAGEM E COMUNICAÇÃO
   - Abertura recomendada
   - Pontos-chave numerados
   - Estratégia de fechamento
   - Palavras-gatilho e gatilhos de compra
   - O que fazer vs O que evitar
   - Frases recomendadas

9. PROTOCOLOS SUGERIDOS
   - Cards com nome, razão, prioridade e valor
   - Oportunidades de upsell/cross-sell

10. FOOTER
    - Arquivo fonte
    - Data de geração
    - Score de confiança
```

## 8.4 Componente: `PatientProfileCard.tsx`

### 8.4.1 Propósito
Card resumido de um briefing para exibição em listas.

### 8.4.2 Props

```typescript
interface PatientProfileCardProps {
  briefing: PatientProfileBriefing & { id: string };
  onClick?: () => void;
  onDelete?: () => void;
}
```

### 8.4.3 Informações Exibidas

- Nome e idade
- Perfil DISC (badge colorido)
- Overview resumido (truncado)
- Potencial de ticket
- Risco de perda
- Data de criação
- Número de queixas

## 8.5 Componente: `PatientsList.tsx`

### 8.5.1 Propósito
Lista todos os pacientes do usuário com filtros e busca.

### 8.5.2 Props

```typescript
interface PatientsListProps {
  patients: Patient[];
  onSelectPatient: (patient: Patient) => void;
  onCreateNew: () => void;
  isLoading?: boolean;
}
```

### 8.5.3 Funcionalidades

- Busca por nome
- Filtro por perfil DISC
- Ordenação por nome/data
- Paginação

## 8.6 Componente: `DISCBadge.tsx`

### 8.6.1 Propósito
Badge visual do perfil DISC com cor correspondente.

### 8.6.2 Props

```typescript
interface DISCBadgeProps {
  profile: 'Dominante' | 'Influente' | 'Estável' | 'Analítico';
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
}
```

### 8.6.3 Cores por Perfil

| Perfil | Cor | Background |
|--------|-----|------------|
| Dominante | text-red-600 | bg-red-100 |
| Influente | text-yellow-600 | bg-yellow-100 |
| Estável | text-green-600 | bg-green-100 |
| Analítico | text-blue-600 | bg-blue-100 |

---

# 9. SERVIÇO DE IA - PROMPTS ADAPTADOS

## 9.1 Configuração do Gemini

```typescript
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

const model = genAI.getGenerativeModel({
  model: 'gemini-2.0-flash-exp',
  generationConfig: {
    temperature: 0.7,
    maxOutputTokens: 100000,
    responseMimeType: 'application/json',
    topP: 0.95,
    topK: 40,
  },
});
```

## 9.2 Prompt Principal para Análise de Perfil do Paciente

```typescript
function buildPatientProfilePrompt(request: AnalyzePatientFileRequest): string {
  const { patientName, patientAge, fileContent, fileName, fileType } = request;

  return `Você é um especialista em análise de perfil comportamental e preparação de consultas médicas estéticas.

**DADOS FORNECIDOS:**
- Nome do Paciente: ${patientName}
- Idade: ${patientAge} anos
- Arquivo: ${fileName} (${fileType})

**CONTEÚDO DO ARQUIVO:**
${fileContent}

**SUA MISSÃO:**
Analise o conteúdo do arquivo e gere um BRIEFING DE PERFIL COMPLETO do paciente para preparação de consulta médica estética.

**INSTRUÇÕES DE ANÁLISE:**

1. **PERFIL COMPORTAMENTAL DISC**
   Identifique o perfil DISC do paciente baseado em:
   - Como se expressa no texto
   - Preocupações mencionadas
   - Forma de tomar decisões
   - O que valoriza

   Perfis:
   - **Dominante (D):** Foco em resultados, direto, impaciente, quer controle
   - **Influente (I):** Emocional, social, busca reconhecimento, impulsivo
   - **Estável (S):** Busca segurança, paciente, evita mudanças, leal
   - **Analítico (C):** Detalhista, lógico, questiona, precisa de dados

2. **INFORMAÇÕES DE SAÚDE/ESTÉTICA**
   Extraia do texto:
   - Queixas principais (com severidade e impacto)
   - Histórico médico/estético relevante
   - Procedimentos anteriores e resultados
   - Contraindicações identificadas
   - Expectativas do paciente
   - Medos e preocupações
   - Motivações para buscar tratamento

3. **HISTÓRICO E CONTEXTO**
   Identifique (se disponível):
   - Profissão e estilo de vida
   - Status familiar e contexto social
   - Como descobriu a clínica
   - Tentativas anteriores de resolver
   - Quem influencia suas decisões

4. **INSIGHTS PARA VENDA CONSULTIVA (SPIN)**
   Gere:
   - Dores identificadas (categoria, intensidade, implicações)
   - Objeções prováveis com respostas sugeridas
   - Gatilhos de compra
   - Palavras-gatilho para usar
   - Abordagem recomendada (abertura, pontos-chave, fechamento)
   - Protocolos sugeridos com valores estimados
   - Oportunidades de upsell/cross-sell

5. **RESUMO EXECUTIVO**
   Crie um resumo com:
   - Overview em 2-3 frases
   - Top 3 pontos de atenção
   - Top 3 oportunidades
   - Estratégia recomendada em uma frase
   - Risco de perda (nível e fatores)
   - Potencial de ticket (nível, estimativa e fatores)

**REGRAS CRÍTICAS:**

1. **PERSONALIZAÇÃO:** Use o nome "${patientName}" nos exemplos de frases
2. **ESPECIFICIDADE:** Não use placeholders genéricos como [dor], [desejo]
3. **CONTEXTO MÉDICO:** Adapte linguagem para consultório médico estético
4. **ÉTICA:** Foque no bem-estar do paciente, não apenas na venda
5. **EVIDÊNCIAS:** Cite trechos do texto que sustentam suas análises

**FORMATO JSON OBRIGATÓRIO:**

{
  "patientName": "${patientName}",
  "patientAge": ${patientAge},
  "sourceFileName": "${fileName}",
  "sourceFileType": "${fileType}",

  "behavioralProfile": {
    "primaryProfile": "Dominante" | "Influente" | "Estável" | "Analítico",
    "secondaryProfile": "..." | null,
    "scores": {
      "dominance": 0-100,
      "influence": 0-100,
      "steadiness": 0-100,
      "conscientiousness": 0-100
    },
    "characteristics": ["característica 1", "característica 2", ...],
    "communicationStyle": {
      "doThis": ["o que fazer 1", "o que fazer 2", ...],
      "avoidThis": ["o que evitar 1", "o que evitar 2", ...],
      "keyPhrases": ["frase-chave 1", "frase-chave 2", ...]
    },
    "decisionMaking": {
      "style": "descrição do estilo de decisão",
      "triggers": ["gatilho 1", "gatilho 2", ...],
      "barriers": ["barreira 1", "barreira 2", ...]
    },
    "evidence": ["trecho do texto 1", "trecho do texto 2", ...]
  },

  "healthInfo": {
    "mainComplaints": [
      {
        "complaint": "descrição da queixa",
        "severity": "alta" | "média" | "baixa",
        "duration": "tempo (se mencionado)",
        "impact": "impacto na vida do paciente",
        "relatedAreas": ["área 1", "área 2"]
      }
    ],
    "medicalHistory": ["item 1", "item 2", ...],
    "previousProcedures": [
      {
        "procedure": "nome do procedimento",
        "date": "data aproximada",
        "result": "satisfatório" | "parcial" | "insatisfatório",
        "notes": "observações"
      }
    ],
    "contraindications": ["contraindicação 1", ...],
    "expectations": ["expectativa 1", "expectativa 2", ...],
    "fears": ["medo 1", "medo 2", ...],
    "motivations": ["motivação 1", "motivação 2", ...]
  },

  "patientHistory": {
    "personalInfo": {
      "profession": "profissão",
      "lifestyle": "estilo de vida",
      "familyStatus": "status familiar",
      "socialContext": "contexto social"
    },
    "patientJourney": {
      "awareness": "como descobriu/chegou",
      "previousAttempts": ["tentativa 1", ...],
      "currentSituation": "situação atual"
    },
    "influencers": {
      "decisionInfluencers": ["influenciador 1", ...],
      "socialCircle": "descrição do círculo social"
    }
  },

  "salesInsights": {
    "pains": [
      {
        "pain": "descrição da dor",
        "category": "estética" | "emocional" | "social" | "funcional",
        "intensity": "alta" | "média" | "baixa",
        "implications": ["implicação 1", "implicação 2", ...],
        "evidence": "trecho do texto que evidencia"
      }
    ],
    "likelyObjections": [
      {
        "objection": "a objeção",
        "type": "preço" | "tempo" | "medo" | "confiança" | "prioridade" | "outro",
        "probability": "alta" | "média" | "baixa",
        "suggestedResponse": "resposta sugerida completa",
        "preventionStrategy": "como prevenir esta objeção"
      }
    ],
    "buyingTriggers": ["gatilho 1", "gatilho 2", ...],
    "triggerWords": ["palavra 1", "palavra 2", ...],
    "recommendedApproach": {
      "opening": "script de abertura personalizado para ${patientName}",
      "keyPoints": ["ponto 1", "ponto 2", ...],
      "closingStrategy": "estratégia de fechamento"
    },
    "suggestedProtocols": [
      {
        "name": "nome do protocolo",
        "reason": "por que é indicado",
        "priority": "principal" | "complementar" | "futuro",
        "estimatedValue": "R$ X.XXX,XX",
        "relatedPains": ["dor que resolve 1", ...]
      }
    ],
    "opportunities": [
      {
        "type": "upsell" | "cross_sell" | "package",
        "description": "descrição da oportunidade",
        "timing": "quando abordar"
      }
    ]
  },

  "executiveSummary": {
    "overview": "Resumo em 2-3 frases sobre ${patientName}",
    "keyAttentionPoints": ["ponto 1", "ponto 2", "ponto 3"],
    "keyOpportunities": ["oportunidade 1", "oportunidade 2", "oportunidade 3"],
    "recommendedStrategy": "Estratégia em uma frase",
    "lossRisk": {
      "level": "alto" | "médio" | "baixo",
      "mainFactors": ["fator 1", "fator 2", ...]
    },
    "ticketPotential": {
      "level": "alto" | "médio" | "baixo",
      "estimate": "R$ X.XXX - R$ X.XXX",
      "factors": ["fator 1", "fator 2", ...]
    }
  },

  "metadata": {
    "generatedAt": "${new Date().toISOString()}",
    "sourceFile": "${fileName}",
    "extractedTextLength": ${fileContent.length},
    "confidenceScore": 0-100,
    "warnings": ["aviso 1", ...] // Se houver dados incompletos ou inconsistências
  }
}

**IMPORTANTE - FORMATAÇÃO JSON:**
- Retorne APENAS o JSON válido, sem texto adicional
- Use aspas duplas para strings
- Escape caracteres especiais corretamente
- Certifique-se de fechar todos os brackets e chaves
- NÃO truncar a resposta - o JSON deve estar completo

Gere o briefing agora:`;
}
```

## 9.3 Validação e Reparo de JSON

```typescript
/**
 * Tenta reparar JSON malformado
 */
function attemptJsonFix(jsonText: string): string {
  let fixed = jsonText;

  // Remove texto antes do primeiro { e depois do último }
  const firstBrace = fixed.indexOf('{');
  const lastBrace = fixed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1) {
    fixed = fixed.substring(firstBrace, lastBrace + 1);
  }

  // Remove vírgulas antes de ] ou }
  fixed = fixed.replace(/,(\s*[}\]])/g, '$1');

  // Adiciona vírgulas faltantes entre elementos
  fixed = fixed.replace(/}(\s*){/g, '},{');
  fixed = fixed.replace(/](\s*)\[/g, '],[');
  fixed = fixed.replace(/"(\s*)"/g, '","');

  // Remove vírgulas duplicadas
  fixed = fixed.replace(/,+/g, ',');

  return fixed;
}

/**
 * Usa jsonrepair como fallback
 */
import { jsonrepair } from 'jsonrepair';

function repairJson(jsonText: string): string {
  try {
    return jsonrepair(jsonText);
  } catch (e) {
    console.error('jsonrepair falhou:', e);
    return jsonText;
  }
}
```

## 9.4 Sanitização de Placeholders

```typescript
/**
 * Remove placeholders genéricos que a IA pode ter deixado
 */
const PLACEHOLDER_PATTERNS = [
  /\[dor\]/gi,
  /\[desejo\]/gi,
  /\[motivação\]/gi,
  /\[medo\]/gi,
  /\[problema\]/gi,
  /\[sentimento\]/gi,
  /\[nome\]/gi,
  /\[idade\]/gi,
  /\(dor\)/gi,
  /\(desejo\)/gi,
  // ... mais padrões
];

function sanitizePlaceholders(
  obj: any,
  context: { patientName: string; patientAge?: number; mainConcern?: string }
): any {
  // Recursivamente percorre o objeto
  // Substitui placeholders por valores do contexto ou texto genérico
  // Retorna objeto sanitizado
}
```

---

# 10. FLUXOS DE INTEGRAÇÃO

## 10.1 Fluxo Completo: Upload até Visualização

```
┌────────────────────────────────────────────────────────────────────────────┐
│                     FLUXO: GERAR BRIEFING DE PERFIL                        │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│  USUÁRIO                    FRONTEND                    BACKEND/IA         │
│     │                          │                           │               │
│     │  1. Acessa página        │                           │               │
│     │  de Pacientes            │                           │               │
│     │────────────────────────>│                           │               │
│     │                          │                           │               │
│     │  2. Clica "Novo          │                           │               │
│     │  Paciente"               │                           │               │
│     │────────────────────────>│                           │               │
│     │                          │                           │               │
│     │                          │  3. Abre modal            │               │
│     │                          │  PatientFileUpload        │               │
│     │<────────────────────────│                           │               │
│     │                          │                           │               │
│     │  4. Preenche nome/idade  │                           │               │
│     │────────────────────────>│                           │               │
│     │                          │                           │               │
│     │  5. Upload arquivo       │                           │               │
│     │  (drag/drop ou click)    │                           │               │
│     │────────────────────────>│                           │               │
│     │                          │                           │               │
│     │                          │  6. Valida arquivo        │               │
│     │                          │  (tipo, tamanho)          │               │
│     │                          │                           │               │
│     │  7. Clica "Gerar         │                           │               │
│     │  Briefing"               │                           │               │
│     │────────────────────────>│                           │               │
│     │                          │                           │               │
│     │                          │  8. Extrai texto          │               │
│     │                          │  (PDF.js ou FileReader)   │               │
│     │                          │──────────────────────────>│               │
│     │                          │                           │               │
│     │                          │                           │  9. Monta     │
│     │                          │                           │  prompt       │
│     │                          │                           │               │
│     │                          │                           │  10. Chama    │
│     │                          │                           │  Gemini API   │
│     │                          │                           │               │
│     │                          │                           │  11. Processa │
│     │                          │                           │  JSON         │
│     │                          │                           │               │
│     │                          │                           │  12. Repara   │
│     │                          │                           │  JSON (se     │
│     │                          │                           │  necessário)  │
│     │                          │                           │               │
│     │                          │                           │  13. Sanitiza │
│     │                          │                           │  placeholders │
│     │                          │<──────────────────────────│               │
│     │                          │                           │               │
│     │                          │  14. Exibe                │               │
│     │                          │  PatientProfileViewer     │               │
│     │<────────────────────────│                           │               │
│     │                          │                           │               │
│     │  15. Visualiza           │                           │               │
│     │  briefing completo       │                           │               │
│     │                          │                           │               │
│     │  16. Clica "Salvar       │                           │               │
│     │  Paciente"               │                           │               │
│     │────────────────────────>│                           │               │
│     │                          │                           │               │
│     │                          │  17. Salva em             │               │
│     │                          │  patient_profile_         │               │
│     │                          │  briefings                │               │
│     │                          │──────────────────────────>│ Supabase      │
│     │                          │                           │               │
│     │                          │  18. Cria registro        │               │
│     │                          │  em patients              │               │
│     │                          │──────────────────────────>│ Supabase      │
│     │                          │                           │               │
│     │                          │  19. Vincula briefing     │               │
│     │                          │  ao paciente              │               │
│     │                          │──────────────────────────>│ Supabase      │
│     │                          │                           │               │
│     │                          │  20. Confirma             │               │
│     │<────────────────────────│  salvamento               │               │
│     │                          │                           │               │
└────────────────────────────────────────────────────────────────────────────┘
```

## 10.2 Fluxo: Vincular Briefing a Paciente Existente

```
┌────────────────────────────────────────────────────────────────────────────┐
│                 FLUXO: VINCULAR BRIEFING A PACIENTE                        │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│  1. Usuário visualiza briefing não vinculado                               │
│                    │                                                       │
│                    ▼                                                       │
│  2. Clica "Vincular a Paciente"                                           │
│                    │                                                       │
│                    ▼                                                       │
│  3. Modal com lista de pacientes                                          │
│     - Busca por nome                                                       │
│     - Filtro por perfil DISC                                              │
│                    │                                                       │
│                    ▼                                                       │
│  4. Seleciona paciente existente                                          │
│                    │                                                       │
│                    ▼                                                       │
│  5. linkBriefingToPatient(briefingId, patientId)                          │
│                    │                                                       │
│                    ▼                                                       │
│  6. Atualiza patient_id no briefing                                       │
│                    │                                                       │
│                    ▼                                                       │
│  7. Exibe confirmação e atualiza UI                                       │
│                                                                            │
└────────────────────────────────────────────────────────────────────────────┘
```

## 10.3 Fluxo: Visualizar Histórico do Paciente

```
┌────────────────────────────────────────────────────────────────────────────┐
│               FLUXO: HISTÓRICO COMPLETO DO PACIENTE                        │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│  1. Usuário acessa página de Pacientes                                    │
│                    │                                                       │
│                    ▼                                                       │
│  2. Seleciona paciente da lista                                           │
│                    │                                                       │
│                    ▼                                                       │
│  3. Carrega dados:                                                        │
│     ┌─────────────────────────────────────────────┐                       │
│     │ a) Dados do paciente (patients)             │                       │
│     │ b) Briefings de perfil (patient_profile_    │                       │
│     │    briefings)                               │                       │
│     │ c) Análises de performance (performance_    │                       │
│     │    analyses)                                │                       │
│     │ d) Gravações (recordings)                   │                       │
│     └─────────────────────────────────────────────┘                       │
│                    │                                                       │
│                    ▼                                                       │
│  4. Exibe tela com abas:                                                  │
│     ┌─────────────────────────────────────────────┐                       │
│     │ [Perfil] [Briefings] [Análises] [Gravações] │                       │
│     └─────────────────────────────────────────────┘                       │
│                    │                                                       │
│                    ▼                                                       │
│  5. Usuário navega entre abas para ver histórico completo                 │
│                                                                            │
└────────────────────────────────────────────────────────────────────────────┘
```

## 10.4 Integração com Briefing SPIN Existente

```
┌────────────────────────────────────────────────────────────────────────────┐
│          INTEGRAÇÃO: PERFIL DO PACIENTE + BRIEFING SPIN                    │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│  CENÁRIO: Médico vai atender paciente que já tem Briefing de Perfil       │
│                                                                            │
│  1. Acessa página de Briefings SPIN                                       │
│                    │                                                       │
│                    ▼                                                       │
│  2. Clica "Novo Briefing SPIN"                                            │
│                    │                                                       │
│                    ▼                                                       │
│  3. Sistema verifica se há pacientes com briefing de perfil               │
│                    │                                                       │
│                    ▼                                                       │
│  4. Exibe opção: "Importar dados de paciente existente?"                  │
│                    │                                                       │
│        ┌──────────┴──────────┐                                            │
│        ▼                     ▼                                             │
│  [SIM - Selecionar]    [NÃO - Manual]                                     │
│        │                     │                                             │
│        ▼                     ▼                                             │
│  5a. Lista pacientes    5b. Formulário                                    │
│      com briefing           manual                                         │
│        │                     │                                             │
│        ▼                     │                                             │
│  6. Seleciona paciente       │                                             │
│        │                     │                                             │
│        ▼                     │                                             │
│  7. Auto-preenche:           │                                             │
│     - Nome                   │                                             │
│     - Idade                  │                                             │
│     - Queixa principal       │                                             │
│     - Info adicional         │                                             │
│     (do briefing perfil)     │                                             │
│        │                     │                                             │
│        └─────────┬───────────┘                                            │
│                  ▼                                                         │
│  8. Gera Briefing SPIN com dados contextualizados                         │
│                                                                            │
└────────────────────────────────────────────────────────────────────────────┘
```

---

# 11. TESTES E VALIDAÇÃO

## 11.1 Testes de Unidade

### 11.1.1 Serviço de Extração de Texto

```typescript
describe('patient-profile-service', () => {
  describe('extractTextFromPDF', () => {
    it('deve extrair texto de PDF válido', async () => {
      const pdfFile = createMockPDFFile('conteúdo de teste');
      const result = await extractTextFromPDF(pdfFile);
      expect(result).toContain('conteúdo de teste');
    });

    it('deve lançar erro para PDF corrompido', async () => {
      const invalidFile = createMockFile('dados inválidos', 'application/pdf');
      await expect(extractTextFromPDF(invalidFile)).rejects.toThrow();
    });
  });

  describe('readTextFile', () => {
    it('deve ler arquivo TXT corretamente', async () => {
      const txtFile = createMockFile('texto do arquivo', 'text/plain');
      const result = await readTextFile(txtFile);
      expect(result).toBe('texto do arquivo');
    });
  });
});
```

### 11.1.2 Serviço de Briefing

```typescript
describe('patient-profile-briefing-service', () => {
  describe('savePatientProfileBriefing', () => {
    it('deve salvar briefing corretamente', async () => {
      const briefing = createMockBriefing();
      const result = await savePatientProfileBriefing('user-id', briefing);
      expect(result.id).toBeDefined();
      expect(result.patientName).toBe(briefing.patientName);
    });
  });

  describe('linkBriefingToPatient', () => {
    it('deve vincular briefing a paciente', async () => {
      await linkBriefingToPatient('briefing-id', 'patient-id');
      const briefing = await getPatientProfileBriefing('briefing-id');
      expect(briefing?.patientId).toBe('patient-id');
    });
  });
});
```

### 11.1.3 Validação de JSON

```typescript
describe('JSON validation', () => {
  describe('attemptJsonFix', () => {
    it('deve corrigir vírgulas faltantes', () => {
      const broken = '{"a": "1" "b": "2"}';
      const fixed = attemptJsonFix(broken);
      expect(() => JSON.parse(fixed)).not.toThrow();
    });

    it('deve remover trailing commas', () => {
      const broken = '{"a": "1", "b": "2",}';
      const fixed = attemptJsonFix(broken);
      expect(() => JSON.parse(fixed)).not.toThrow();
    });
  });
});
```

## 11.2 Testes de Integração

### 11.2.1 Fluxo Completo de Upload

```typescript
describe('Fluxo de Upload', () => {
  it('deve processar arquivo e gerar briefing', async () => {
    // 1. Criar arquivo de teste
    const file = createMockPatientFile();

    // 2. Extrair texto
    const text = await readTextFile(file);
    expect(text.length).toBeGreaterThan(50);

    // 3. Analisar com IA (mock)
    const briefing = await analyzePatientFile({
      patientName: 'Maria Silva',
      patientAge: 42,
      fileContent: text,
      fileName: 'paciente.txt',
      fileType: 'txt',
    });

    // 4. Validar estrutura do briefing
    expect(briefing.patientName).toBe('Maria Silva');
    expect(briefing.behavioralProfile.primaryProfile).toBeDefined();
    expect(briefing.healthInfo.mainComplaints.length).toBeGreaterThan(0);
    expect(briefing.salesInsights.pains.length).toBeGreaterThan(0);
  });
});
```

### 11.2.2 Integração com Supabase

```typescript
describe('Integração Supabase', () => {
  it('deve criar e recuperar briefing', async () => {
    const briefing = createMockBriefing();

    // Salvar
    const saved = await savePatientProfileBriefing('test-user', briefing);
    expect(saved.id).toBeDefined();

    // Recuperar
    const retrieved = await getPatientProfileBriefing(saved.id);
    expect(retrieved?.patientName).toBe(briefing.patientName);

    // Limpar
    await deletePatientProfileBriefing(saved.id);
  });
});
```

## 11.3 Testes de UI (E2E)

### 11.3.1 Fluxo de Upload

```typescript
describe('PatientFileUpload Component', () => {
  it('deve permitir upload e gerar briefing', async () => {
    // 1. Renderizar componente
    render(<PatientFileUpload onAnalysisComplete={mockFn} onCancel={mockFn} />);

    // 2. Preencher nome
    await userEvent.type(screen.getByPlaceholderText('Nome completo'), 'Maria Silva');

    // 3. Preencher idade
    await userEvent.type(screen.getByPlaceholderText('Ex: 35'), '42');

    // 4. Upload de arquivo
    const file = new File(['conteúdo'], 'paciente.txt', { type: 'text/plain' });
    await userEvent.upload(screen.getByLabelText('Arquivo'), file);

    // 5. Submeter
    await userEvent.click(screen.getByText('Gerar Briefing de Perfil'));

    // 6. Verificar loading
    expect(screen.getByText('Analisando com IA...')).toBeInTheDocument();
  });
});
```

## 11.4 Casos de Teste por Funcionalidade

### 11.4.1 Upload de Arquivo

| ID | Cenário | Entrada | Resultado Esperado |
|----|---------|---------|-------------------|
| U01 | Upload PDF válido | PDF com texto | Texto extraído com sucesso |
| U02 | Upload TXT válido | TXT com conteúdo | Conteúdo lido corretamente |
| U03 | Arquivo muito grande | PDF > 10MB | Erro "Arquivo muito grande" |
| U04 | Tipo inválido | .docx | Erro "Tipo não suportado" |
| U05 | PDF sem texto | PDF só com imagens | Erro "Pouco conteúdo" |
| U06 | Campos obrigatórios | Nome vazio | Erro de validação |

### 11.4.2 Análise de IA

| ID | Cenário | Entrada | Resultado Esperado |
|----|---------|---------|-------------------|
| A01 | Texto completo | Arquivo detalhado | Briefing completo |
| A02 | Texto mínimo | 50 caracteres | Briefing com warnings |
| A03 | JSON malformado | Resposta IA quebrada | JSON reparado |
| A04 | Placeholders | IA deixou [dor] | Placeholders sanitizados |
| A05 | Timeout | API lenta | Erro amigável |

### 11.4.3 Salvamento

| ID | Cenário | Entrada | Resultado Esperado |
|----|---------|---------|-------------------|
| S01 | Salvar novo | Briefing completo | ID gerado |
| S02 | Vincular paciente | briefingId + patientId | Vínculo criado |
| S03 | Criar paciente | briefingId | Paciente criado e vinculado |
| S04 | Deletar briefing | briefingId | Registro removido |

---

# 12. CRONOGRAMA DE IMPLEMENTAÇÃO

## 12.1 Fases do Projeto

### FASE 1: Preparação e Infraestrutura
- [ ] Revisar migrations existentes
- [ ] Garantir que tabelas estão criadas
- [ ] Verificar RLS policies
- [ ] Testar conexão Supabase

### FASE 2: Serviços de Backend
- [ ] Implementar/revisar `patient-profile-service.ts`
- [ ] Implementar/revisar `patient-profile-briefing-service.ts`
- [ ] Implementar/revisar `patient-service.ts`
- [ ] Criar testes unitários

### FASE 3: Componentes de UI
- [ ] Revisar `PatientFileUpload.tsx`
- [ ] Revisar `PatientProfileViewer.tsx`
- [ ] Criar `PatientProfileCard.tsx`
- [ ] Criar `PatientProfileList.tsx`
- [ ] Criar `PatientsList.tsx`

### FASE 4: Páginas
- [ ] Criar/atualizar `PatientsPage.tsx`
- [ ] Integrar com navegação
- [ ] Adicionar rota no `App.tsx`

### FASE 5: Integrações
- [ ] Integrar com Briefing SPIN existente
- [ ] Integrar com Dashboard
- [ ] Integrar com Análises

### FASE 6: Testes e Refinamento
- [ ] Testes de integração
- [ ] Testes E2E
- [ ] Correção de bugs
- [ ] Otimizações de performance

### FASE 7: Documentação e Deploy
- [ ] Documentar APIs
- [ ] Atualizar README
- [ ] Deploy em staging
- [ ] Deploy em produção

## 12.2 Checklist de Implementação

```
PRÉ-REQUISITOS:
□ Gemini API Key configurada
□ Supabase configurado
□ PDF.js instalado (pdfjs-dist)
□ jsonrepair instalado

BANCO DE DADOS:
□ Tabela patients criada
□ Tabela patient_profile_briefings criada
□ Índices criados
□ RLS habilitado
□ View criada

TIPOS:
□ PatientProfileBriefing
□ BehavioralProfile
□ HealthInfo
□ PatientHistory
□ SalesInsights
□ ProfileExecutiveSummary
□ ProfileMetadata

SERVIÇOS:
□ extractTextFromPDF
□ readTextFile
□ analyzePatientFile
□ savePatientProfileBriefing
□ getPatientProfileBriefing
□ getUserPatientProfileBriefings
□ createPatientFromBriefing
□ linkBriefingToPatient

COMPONENTES:
□ PatientFileUpload
□ PatientProfileViewer
□ PatientProfileCard
□ PatientsList
□ DISCBadge

PÁGINAS:
□ PatientsPage
□ Rota /pacientes

INTEGRAÇÕES:
□ Menu de navegação
□ Dashboard widgets
□ Briefing SPIN integration
```

---

# 13. CONSIDERAÇÕES DE SEGURANÇA

## 13.1 Proteção de Dados

### 13.1.1 Row Level Security (RLS)

Todas as tabelas usam RLS para garantir que usuários só acessem seus próprios dados:

```sql
-- Exemplo: Usuário só vê seus próprios briefings
CREATE POLICY "Users can view own patient profile briefings"
ON patient_profile_briefings
FOR SELECT USING (auth.uid() = user_id);
```

### 13.1.2 Dados Sensíveis

| Dado | Classificação | Proteção |
|------|---------------|----------|
| Nome do paciente | PII | RLS + Criptografia em trânsito |
| Idade | PII | RLS + Criptografia em trânsito |
| Queixas médicas | PHI | RLS + Criptografia em trânsito |
| Histórico médico | PHI | RLS + Criptografia em trânsito |

### 13.1.3 Transmissão de Dados

- Todas as comunicações via HTTPS
- API Keys armazenadas em variáveis de ambiente
- Tokens JWT para autenticação

## 13.2 Validação de Input

### 13.2.1 Upload de Arquivo

```typescript
// Validações implementadas:
const ALLOWED_TYPES = ['application/pdf', 'text/plain'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const MIN_CONTENT_LENGTH = 50;

// Validar tipo
if (!ALLOWED_TYPES.includes(file.type)) {
  throw new Error('Tipo de arquivo não suportado');
}

// Validar tamanho
if (file.size > MAX_FILE_SIZE) {
  throw new Error('Arquivo muito grande');
}

// Validar conteúdo
if (content.length < MIN_CONTENT_LENGTH) {
  throw new Error('Conteúdo insuficiente');
}
```

### 13.2.2 Sanitização de Dados

- Escape de caracteres especiais em JSON
- Remoção de scripts maliciosos
- Validação de tipos TypeScript

## 13.3 Rate Limiting

```typescript
// Configuração existente em ai-service.ts
const geminiRateLimiter = new RateLimiter({
  maxConcurrent: 3,
  minTime: 1000, // 1 segundo entre requisições
});

// Circuit breaker para proteção
const circuitBreaker = new CircuitBreaker({
  failureThreshold: 5,
  resetTimeout: 60000, // 1 minuto
});
```

## 13.4 Logs e Auditoria

```typescript
// Logs importantes a implementar:
console.log('[PatientProfile] Briefing gerado:', briefingId);
console.log('[PatientProfile] Paciente criado:', patientId);
console.log('[PatientProfile] Briefing vinculado:', { briefingId, patientId });
console.error('[PatientProfile] Erro:', error.message);
```

---

# 14. APÊNDICES

## 14.1 Glossário

| Termo | Definição |
|-------|-----------|
| **DISC** | Modelo de perfil comportamental (Dominante, Influente, Estável, Conforme/Analítico) |
| **SPIN** | Metodologia de vendas (Situação, Problema, Implicação, Necessidade) |
| **Briefing** | Documento resumido para preparação de consulta |
| **RLS** | Row Level Security - segurança a nível de linha no banco |
| **PHI** | Protected Health Information - dados de saúde protegidos |
| **PII** | Personally Identifiable Information - dados pessoais identificáveis |

## 14.2 Referências

- **Metodologia DISC:** [Wikipedia - DISC Assessment](https://en.wikipedia.org/wiki/DISC_assessment)
- **Metodologia SPIN:** [Wikipedia - SPIN Selling](https://en.wikipedia.org/wiki/SPIN_Selling)
- **Google Gemini API:** [Documentação](https://ai.google.dev/docs)
- **Supabase:** [Documentação](https://supabase.com/docs)
- **PDF.js:** [Documentação](https://mozilla.github.io/pdf.js/)

## 14.3 Arquivos Relacionados no Projeto

```
EXISTENTES:
src/lib/
├── patient-profile-types.ts        ✓ Existe
├── patient-profile-service.ts      ✓ Existe (precisa revisar)
├── patient-profile-briefing-service.ts  ✓ Existe
├── patient-service.ts              ✓ Existe
├── ai-service.ts                   ✓ Existe
├── briefing-spin-service.ts        ✓ Existe (referência)
├── types.ts                        ✓ Existe
└── supabase.ts                     ✓ Existe

src/components/patient-profile/
├── PatientFileUpload.tsx           ✓ Existe
└── PatientProfileViewer.tsx        ✓ Existe

supabase/migrations/
├── 20251211000001_create_patients_table.sql          ✓ Existe
└── 20251211000002_create_patient_profile_briefings.sql  ✓ Existe

A CRIAR/REVISAR:
src/pages/
└── PatientsPage.tsx                ⚠ Existe (revisar)

src/components/patient-profile/
├── PatientProfileCard.tsx          ❌ Criar
└── PatientProfileList.tsx          ❌ Criar

src/components/patients/
├── PatientsList.tsx                ❌ Criar
├── PatientCard.tsx                 ❌ Criar
└── PatientDetail.tsx               ❌ Criar

src/components/shared/
├── DISCBadge.tsx                   ❌ Criar
└── SeverityBadge.tsx               ❌ Criar
```

## 14.4 Variáveis de Ambiente Necessárias

```env
# Supabase
VITE_SUPABASE_URL=https://xxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...

# Google Gemini
VITE_GEMINI_API_KEY=AIza...
```

## 14.5 Dependências NPM

```json
{
  "dependencies": {
    "@google/generative-ai": "^0.x.x",
    "@supabase/supabase-js": "^2.x.x",
    "pdfjs-dist": "^4.x.x",
    "jsonrepair": "^3.x.x",
    "lucide-react": "^0.x.x",
    "react": "^18.x.x",
    "react-dom": "^18.x.x",
    "react-router-dom": "^6.x.x",
    "@tanstack/react-query": "^5.x.x"
  }
}
```

---

# FIM DO DOCUMENTO

**Documento criado em:** 14/12/2024
**Última atualização:** 14/12/2024
**Versão:** 1.0
**Autor:** Claude Code Assistant

---

## RESUMO EXECUTIVO

Este documento detalha o plano completo para adaptar o sistema de "Clonagem de Briefing" para o contexto médico-estético do Med-Briefing.

**Principais entregas:**
1. Sistema de upload de arquivos (PDF/TXT) com dados do paciente
2. Análise automática de perfil comportamental DISC via IA
3. Mapeamento de queixas, dores, objeções e oportunidades
4. Sugestão de protocolos/tratamentos personalizados
5. Integração completa com sistema existente de pacientes e briefings

**Exclusões:** DW (Data Warehouse) conforme solicitado.

**Status:** Planejamento concluído. Pronto para implementação.
