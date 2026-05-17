# Desygner Telas — Med Briefing 2.0.0

Mapeamento completo de todas as telas da aplicação para fins de redesign.

---

## Índice

1. [Login Page](#1-login-page)
2. [Dashboard Page](#2-dashboard-page)
3. [Briefings Page](#3-briefings-page)
4. [Análises Page](#4-análises-page)
5. [Gravações Page](#5-gravações-page)
6. [Protocolo Page](#6-protocolo-page)
7. [Análises Salvas Page](#7-análises-salvas-page)
8. [Scripts Page](#8-scripts-page)
9. [Mapeamento de Perfil Page](#9-mapeamento-de-perfil-page)
10. [Settings Page](#10-settings-page)

---

## 1. Login Page

**Arquivo:** `src/pages/LoginPage.tsx`
**Rota:** `/login`
**Acesso:** Público

### Estrutura Visual

- Fundo: gradiente azul primário → azul-100
- Card central branco com sombra elevada
- Logo "Med Briefing" no topo do card (escalonada)

### Formulário de Login

| Elemento | Tipo | Detalhes |
|----------|------|----------|
| Campo Email | Input text | Ícone de envelope à esquerda |
| Campo Senha | Input password | Ícone de cadeado à esquerda |
| Botão "Entrar" | Button primary | Azul primário, full width |
| Link alternância | Link | "Não tem conta? Criar agora" |

### Formulário de Cadastro (toggle)

| Elemento | Tipo | Detalhes |
|----------|------|----------|
| Campo Nome Completo | Input text | — |
| Campo Email | Input text | — |
| Campo Senha | Input password | — |
| Botão "Criar Conta" | Button primary | Azul primário, full width |
| Link alternância | Link | "Já tem conta? Entrar" |

### Estados

- **Erro:** Card vermelho com ícone de alerta acima do botão
- **Loading:** Botão com estado desabilitado durante autenticação

### Rodapé

Texto: *"Sistema seguro com criptografia de dados médicos"*

---

## 2. Dashboard Page

**Arquivo:** `src/pages/DashboardPage.tsx`
**Rota:** `/dashboard`
**Acesso:** Privado

### Header

| Elemento | Tipo | Detalhes |
|----------|------|----------|
| Título | H1 | "Dashboard de Performance" |
| Subtítulo | Paragraph | "Métricas e insights das suas análises de consultas" |
| Filtro de Período | Dropdown | Últimos 7 dias / 30 dias / 3 meses / 6 meses / Este ano |

### KPI Cards — Linha 1 (5 cards)

| Card | Ícone | Cor | Métrica |
|------|-------|-----|---------|
| Total de Consultas | FileText | Azul | Número total |
| Vendas Realizadas | TrendingUp | Verde | Número |
| Vendas Perdidas | TrendingDown | Vermelho | Número |
| Taxa de Conversão | Target | Esmeralda | % |
| Score Médio Geral | BarChart3 | Roxo | Número 0–10 |

### KPI Cards — Linha 2 (2 cards)

| Card | Ícone | Cor | Métrica |
|------|-------|-----|---------|
| Faturamento Total | DollarSign | Esmeralda | R$ |
| Ticket Médio Realizado | Receipt | Primário | R$ |

### KPI Cards — Linha 3 (3 cards)

| Card | Ícone | Cor | Métrica |
|------|-------|-----|---------|
| Total Desperdiçado | TrendingDown | Vermelho | R$ |
| Ticket Médio Perdido | AlertTriangle | Laranja | R$ |
| Lucro Líquido | Calculator | Verde/Vermelho dinâmico | R$ |

### Seção de Gráficos

| Gráfico | Tipo | Dados |
|---------|------|-------|
| Conversão | Pizza | Venda Realizada vs Venda Perdida |
| Tendências Temporais | Linhas | Evolução ao longo do período filtrado |
| Performance por Estágio | Radar | Score por etapa da consulta |
| DISC Distribution | Barras | Distribuição dos perfis DISC dos pacientes |

### Seção de Listas e Alertas

| Elemento | Conteúdo |
|----------|----------|
| Top Errors List | Erros mais comuns cometidos nas consultas |
| Critical Stages Alert | Etapas críticas identificadas com baixo desempenho |

### Rodapé

Dica com ícone de bulbo sobre uso de filtros.

---

## 3. Briefings Page

**Arquivo:** `src/pages/BriefingsPage.tsx`
**Rota:** `/briefings`
**Acesso:** Privado

### Header

| Elemento | Tipo | Detalhes |
|----------|------|----------|
| Título | H1 | "Briefings Inteligentes" |
| Subtítulo | Paragraph | "Planejamento estratégico pré-consulta com IA" |
| Botão "+ Novo Briefing" | Button primary | Azul, abre modal |

### Estado Vazio

- Ícone FileText grande em cinza
- Mensagem: *"Nenhum briefing criado"*
- Botão: "Criar Primeiro Briefing"

### Lista de Briefings (Grid 3 colunas)

Cada card contém:

| Elemento | Detalhes |
|----------|----------|
| Ícone FileText | Em badge azul claro |
| Nome do Paciente | Título do card |
| Badge "Utilizado" | Opcional, cor esmeralda |
| Idade | Com ícone User |
| Data de Criação | Com ícone Calendar |
| Preview da Queixa | Texto clampado em 2 linhas |

### Modal — Criar Novo Briefing

| Campo | Tipo | Detalhes |
|-------|------|----------|
| Nome do Paciente | Input text | Obrigatório |
| Idade | Input number | Obrigatório |
| Queixa Principal | Textarea | Obrigatório |
| Observações Adicionais | Textarea | Opcional |
| Botão "Cancelar" | Button secondary | Fecha modal |
| Botão "Gerar com IA" | Button primary | Dispara Edge Function |

---

## 4. Análises Page

**Arquivo:** `src/pages/AnalysesPage.tsx`
**Rota:** `/analises`
**Acesso:** Privado

### Header

| Elemento | Tipo | Detalhes |
|----------|------|----------|
| Título | H1 | "Análises" |
| Subtítulo | Paragraph | "Gerencie e visualize todas as suas análises de consultas" |
| Botão "+ Nova Análise" | Button primary | Full width em mobile |

### Stats Cards (6 colunas)

| Card | Cor | Tipo de Análise |
|------|-----|-----------------|
| Total | Cinza | Todas |
| Briefing SPIN | Azul | Tipo briefing |
| Venda Realizada | Verde | Performance positiva |
| Venda Perdida | Vermelho | Performance negativa |
| Relatório Secretária | Roxo | Secretaria |
| Fechamento | Âmbar | Closing |

### Filtros

| Elemento | Tipo | Detalhes |
|----------|------|----------|
| Search | Input com ícone Search | "Buscar por nome do paciente..." |
| Dropdown Tipo | Select | Todos / Briefing SPIN / Venda Realizada / Venda Perdida / Relatório Secretária / Fechamento |

### Estado Vazio

- Ícone AlertCircle grande
- Mensagem: *"Nenhuma análise encontrada"*
- Botão: "Criar Análise"

### Tabela de Análises

| Coluna | Detalhes |
|--------|----------|
| Paciente | Ícone FileText + nome |
| Tipo de Análise | Badge colorida por tipo |
| Valor (R$) | Editável inline para análises de performance — campo input com ícone DollarSign, botões CheckCircle e X |
| Data | Com ícone Calendar |
| Ações | Botão "Visualizar" (azul) + Botão "Excluir" (vermelho) |

### Viewers Modais

- `BriefingSpinViewer` — para análises de briefing
- `PerformanceLostSaleViewer` — para vendas realizadas/perdidas
- `SecretaryReportViewer` — para relatório de secretária
- `SecretaryClosingViewer` — para fechamento

---

## 5. Gravações Page

**Arquivo:** `src/pages/RecordingsPage.tsx`
**Rota:** `/gravacoes`
**Acesso:** Privado

### Header

| Elemento | Tipo | Detalhes |
|----------|------|----------|
| Título | H1 | "Gravações" |
| Subtítulo | Paragraph | "Gerencie suas gravações e transcrições de consultas" |
| Botão "Subir Gravação" | Button secondary | Ícone Upload |
| Botão "+ Nova Gravação" | Button primary | Ícone Plus |

### Search Bar

Input com ícone Search — *"Buscar por nome ou texto da transcrição..."*

### Estado Vazio

- Ícone Mic em círculo grande
- Mensagem: *"Nenhuma gravação ainda"*
- Botão: "Criar Primeira Gravação"

### Grid de Cards (3 colunas)

**Header do Card:**

| Elemento | Detalhes |
|----------|----------|
| Ícone Mic | Em círculo com gradient primário |
| Badge de Status | Canto superior direito — variantes abaixo |
| Botão Delete | Visível apenas no hover |

**Status Badges:**

| Status | Cor | Detalhe |
|--------|-----|---------|
| Salvo | Cinza | Estado inicial |
| Transcrevendo | Azul | Com spinner animado |
| Transcrito | Verde | Concluído |
| Falhou | Vermelho | Com mensagem de erro |

**Body do Card:**

| Elemento | Detalhes |
|----------|----------|
| Nome da Gravação | H3, truncado |
| Duração | Ícone Clock |
| Tamanho do Arquivo | Ícone FileText |
| Data/Hora de Criação | — |
| Mensagem de Erro | Visível se status = Falhou |
| Preview da Transcrição | Texto clampado em 3 linhas |

**Botões de Ação no Card:**

| Botão | Cor | Condição |
|-------|-----|----------|
| Ouvir | Primário claro | Sempre |
| Baixar | Neutro | Sempre |
| Ver | Verde | Apenas se Transcrito |
| Retry | Âmbar | Apenas se Falhou |
| Transcrever com IA | Azul | Apenas se Salvo |
| Acessar Transcrição | Verde | Apenas se Transcrito |

### Modais Disponíveis

| Modal | Função |
|-------|--------|
| RecordingModal | Gravar áudio em tempo real |
| UploadRecordingModal | Fazer upload de arquivo |
| AudioPlayer (WaveSurfer) | Reproduzir áudio com waveform |
| TranscriptionModal | Visualizar transcrição completa |
| AnalysisTypeModal | Escolher tipo de análise |
| OutcomeModal | Escolher resultado (venda realizada/perdida) |
| SecretaryTypeModal | Tipo de relatório de secretária |
| Loading Modal | Exibido durante processamento de análise |
| Delete Confirmation Modal | Confirmar exclusão |

---

## 6. Protocolo Page

**Arquivo:** `src/pages/ProtocolPage.tsx`
**Rota:** `/protocolo`
**Acesso:** Privado

### Header

| Elemento | Tipo | Detalhes |
|----------|------|----------|
| Título | H1 | Ícone ClipboardList + "Protocolo" |
| Subtítulo | Paragraph | "Registre os protocolos da primeira consulta para a secretária" |
| Botão "+ Novo Protocolo" | Button primary | Abre modal de seleção de modo |

### Stats Cards (3)

| Card | Cor/Ícone | Métrica |
|------|-----------|---------|
| Total | Cinza / ClipboardList | Total de protocolos |
| Rascunhos | Amarelo / Clock | Protocolos em rascunho |
| Finalizados | Verde / CheckCircle2 | Protocolos finalizados |

### Filtros

| Elemento | Tipo | Detalhes |
|----------|------|----------|
| Search | Input | "Buscar por nome do paciente..." |
| Dropdown Status | Select | Todos / Rascunho / Finalizado |

### Estado Vazio

- Ícone AlertCircle
- Mensagem: *"Nenhum protocolo encontrado"*
- Botão: "Criar Protocolo"

### Tabela de Protocolos

| Coluna | Detalhes |
|--------|----------|
| Paciente | Ícone ClipboardList + nome + subtexto (protocolo recomendado em Flash; primeiros 60 chars em Control) + valor total (apenas Flash) |
| Modo | Badge "Flash" (âmbar + ícone Zap) ou "Control" (azul + ícone FileEdit) |
| Status | Badge "Rascunho" (amarelo + Clock) ou "Finalizado" (verde + CheckCircle2) |
| Data | Com ícone Calendar |
| Ações | Botão "Ver" (primário) + Botão "Editar" (azul, desabilitado se finalizado) + Botão "Excluir" (vermelho) |

### Modal — Seleção de Modo

**Título:** "Novo Protocolo"
**Subtítulo:** "Escolha como deseja registrar o protocolo da consulta."

| Opção | Ícone | Badge | Descrição |
|-------|-------|-------|-----------|
| Flash | Zap | Âmbar | Registro rápido e estruturado. Ideal para consultas rápidas. |
| Control | FileEdit | Azul | Documento livre estilo Google Docs. Ideal para protocolos detalhados. |

---

## 7. Análises Salvas Page

**Arquivo:** `src/pages/SavedAnalysesPage.tsx`
**Rota:** `/analises-salvas`
**Acesso:** Privado

### Header

| Elemento | Tipo | Detalhes |
|----------|------|----------|
| Título | H1 | "Análises Salvas" |
| Subtítulo | Paragraph | "Histórico completo de todas as suas análises" |

### Stats Cards (5)

| Card | Cor | Tipo |
|------|-----|------|
| Total | Cinza | Todas |
| Briefing SPIN | Azul | — |
| Venda Realizada | Verde | — |
| Venda Perdida | Vermelho | — |
| Relatório Secretária | Roxo | — |

### Filtros

| Elemento | Tipo | Detalhes |
|----------|------|----------|
| Search | Input | "Buscar por nome do paciente..." |
| Dropdown Tipo | Select | Todos / Briefing SPIN / Venda Realizada / Venda Perdida / Relatório Secretária |
| Dropdown Origem | Select | Todas as origens / Via Gravação / Via Mapeamento de Perfil (ícone UserSearch) |

### Estado Vazio

- Ícone AlertCircle
- Mensagem: *"Nenhuma análise encontrada"*

### Tabela de Análises Salvas

| Coluna | Detalhes |
|--------|----------|
| Paciente | Ícone FileText + nome |
| Tipo de Análise | Badge colorida |
| Origem | Badge com ícone UserSearch se via Mapeamento de Perfil |
| Data | Com ícone Calendar |
| Ações | Botão "Visualizar" (azul) + Botão "Excluir" (vermelho) |

### Modal de Visualização

- Botão de fechar (X) no canto superior direito
- Renderiza o viewer correspondente ao tipo da análise

---

## 8. Scripts Page

**Arquivo:** `src/pages/ScriptsPage.tsx`
**Rota:** `/scripts`
**Acesso:** Privado

### Header

| Elemento | Tipo | Detalhes |
|----------|------|----------|
| Ícone ScrollText | Badge gradient primário | — |
| Título | H1 | "Scripts de Atendimento" |
| Subtítulo | Paragraph | "Guias práticos para consultas de alta conversão" |

### Seção de Seleção

- Label com ícone Sparkles: *"Selecione um Script"*
- Grid 3 colunas com ScriptCards
  - Cada card exibe nome do script e descrição
  - Estado selecionado: borda destacada + fundo diferenciado
  - Estado normal: aparência padrão

### Seção de Visualização

- Componente `ScriptViewer` renderizado à direita ou abaixo
- Exibe conteúdo completo do script selecionado

---

## 9. Mapeamento de Perfil Page

**Arquivo:** `src/pages/ProfileMappingPage.tsx`
**Rota:** `/mapeamento-perfil`
**Acesso:** Privado

### Header

| Elemento | Tipo | Detalhes |
|----------|------|----------|
| Ícone UserSearch | Badge roxo | — |
| Título | H1 | "Mapeamento de Perfil" |
| Subtítulo | Paragraph | "Analise arquivos de pacientes e gere perfis comportamentais completos" |
| Info de contagem | Badge verde | Ícone Database + "X mapeamento(s) salvo(s)" |
| Botão Refresh | Icon button | Desabilitado durante loading |
| Botão "+ Novo Mapeamento" | Button | Cor roxa, abre modal |

### Estados da Lista

**Loading:**
- Spinner roxo com texto *"Carregando mapeamentos..."*

**Erro:**
- Ícone AlertTriangle vermelho
- Mensagem de erro
- Botão "Tentar novamente"

**Vazio:**
- Ícone Brain em badge roxo grande
- Título: *"Pronto para Mapear!"*
- Descrição da funcionalidade
- Botão "Selecionar Arquivo" (roxo)
- Box verde com ícone Database: *"Salvamento Automático"*

### Lista de Mapeamentos

Cada item da lista exibe:

| Elemento | Detalhes |
|----------|----------|
| Badge DISC | Cor dinâmica conforme tipo (D/I/S/C) |
| Nome do Paciente | Título |
| Idade + Badge DISC | Subtítulo com nome do perfil |
| Data | Com ícone Calendar |
| % de Confiança | Score da análise |
| Botão "Ver" | Abre viewer |
| Botão "Excluir" | Vermelho, abre confirmação |

### Viewer de Mapeamento

**Header do Viewer:**

| Elemento | Detalhes |
|----------|----------|
| Botão Voltar | Ícone ArrowLeft |
| Badge DISC | Com nome, idade e data |
| Botão "Baixar PDF" | Esmeralda, ícone Download |
| Badge "Salvo" | Verde |
| % de Confiança | — |

**Tabs:**

| Tab | Ícone | Conteúdo |
|-----|-------|---------|
| Perfil DISC | Brain | Análise comportamental DISC completa |
| SPIN | Target | Situation, Problem, Implication, Need |
| Perguntas | MessageSquare | Perguntas estratégicas personalizadas |
| Objeções | AlertTriangle | Medos identificados e objeções |

**Seção de Resumo Executivo:**
- Conteúdo copiável
- Botões de cópia por seção

**Rodapé do Viewer:**

| Campo | Detalhes |
|-------|----------|
| ID do Registro | Hash UUID |
| Nome do Arquivo | Arquivo original |
| Tipo do Arquivo | PDF / TXT |
| Status | "Salvo" |

### Modal — Upload de Arquivo do Paciente

- Seleção de arquivo (PDF ou TXT)
- Drag & drop ou click para upload
- Processamento com IA (loading state)
- Salvamento automático no banco

---

## 10. Settings Page

**Arquivo:** `src/pages/SettingsPage.tsx`
**Rota:** `/configuracoes`
**Acesso:** Privado

### Header

| Elemento | Tipo | Detalhes |
|----------|------|----------|
| Título | H1 | "Configurações" |
| Subtítulo | Paragraph | "Gerencie suas preferências e informações pessoais" |

### Layout (3 colunas em desktop)

**Coluna Principal — Upload de Avatar:**
- Componente `ProfileImageUpload`
- Área de drag & drop para foto de perfil
- Preview do avatar atual

**Coluna de 2 colunas — Informações Pessoais (Card):**

| Elemento | Detalhes |
|----------|----------|
| Header do card | Ícone User + "Informações Pessoais" |
| Subtítulo | "Atualize seus dados profissionais" |

| Campo | Tipo | Editável? |
|-------|------|-----------|
| Nome Completo | Input text | Sim |
| Email | Input text | Não (disabled) |
| Especialidade | Input text | Sim |
| Telefone | Input text | Sim |
| Nome da Clínica | Input text | Sim |

| Botão | Cor | Ação |
|-------|-----|------|
| "Salvar Informações" | Primário | Persiste dados pessoais |

**Coluna Lateral — Cards de Preferências:**

**Card Notificações:**

| Elemento | Tipo | Detalhes |
|----------|------|----------|
| Header | — | Ícone Bell + "Notificações" |
| Subtítulo | — | "Gerencie alertas" |
| Toggle | Switch | Email notifications — alertas importantes |
| Divider | — | — |
| Toggle | Switch | Weekly reports — resumo semanal |

**Card Aparência:**

| Elemento | Tipo | Detalhes |
|----------|------|----------|
| Header | — | Ícone Palette + "Aparência" |
| Subtítulo | — | "Tema do sistema" |
| Dropdown Tema | Select | Claro / Escuro / Automático |

**Botão "Salvar Preferências":** Primário, abaixo dos cards laterais

**Seção de Teste de Upload:**

| Elemento | Detalhes |
|----------|----------|
| Header | Ícone FlaskConical + "Teste de Upload" |
| Subtítulo | "Teste os limites de upload de áudio (até 100GB)" |
| Componente | `AudioUploadTest` |

---

## Resumo Geral

### Total de Telas: 10

### Mapa de Navegação

```
/login  ─── público
   │
   └─── /dashboard (após autenticação)
           ├── /briefings
           ├── /gravacoes
           ├── /analises
           ├── /analises-salvas
           ├── /mapeamento-perfil
           ├── /scripts
           ├── /protocolo
           └── /configuracoes
```

### Paleta de Cores da Aplicação

| Cor | Uso |
|-----|-----|
| Azul Primário | Ações principais, botões primários, ícones default |
| Verde / Esmeralda | Vendas realizadas, sucesso, faturamento, salvo |
| Vermelho | Vendas perdidas, erros, excluir, desperdiçado |
| Roxo | Mapeamento de Perfil, score geral |
| Âmbar / Laranja | Flash mode, rascunhos, ticket médio perdido |
| Cinza | Estados neutros, total, cancelar |

### Padrões Comuns entre Telas

- **Header padrão:** Título + Subtítulo + Botão de ação principal
- **Stats Cards:** Número em destaque + Label + Ícone + Cor temática
- **Tabela com ações:** Colunas de dados + Coluna de ações (Ver, Editar, Excluir)
- **Empty States:** Ícone grande + Mensagem + Botão CTA
- **Modais:** Para criação, visualização e confirmação de exclusão
- **Filtros:** Search input + Dropdowns de tipo/status/origem
- **Badges:** Tags coloridas por tipo/status para escaneabilidade
- **Ícones:** Lucide icons em todos os elementos
