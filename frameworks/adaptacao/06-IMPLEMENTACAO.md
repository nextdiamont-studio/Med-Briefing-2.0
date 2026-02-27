# Plano de Implementacao - Mapeamento de Perfil do Paciente

## 1. Visao Geral das Fases

```
FASE 1: Infraestrutura (Backend)
  |
  v
FASE 2: Service Layer (Logica de Negocio)
  |
  v
FASE 3: Componentes UI (Frontend)
  |
  v
FASE 4: Integracao (Conectar Tudo)
  |
  v
FASE 5: Testes e Refinamentos
```

---

## 2. FASE 1: Infraestrutura

### 1.1 Criar Migracao do Banco
```
Arquivo: supabase/migrations/20251214000000_create_patient_profile_mappings.sql
```

**Tarefas:**
- [ ] Criar tabela `patient_profile_mappings`
- [ ] Criar indices de performance
- [ ] Configurar RLS policies
- [ ] Criar trigger de updated_at
- [ ] Testar migracao localmente
- [ ] Rodar migracao em producao

### 1.2 Criar Tipos TypeScript
```
Arquivo: src/lib/patient-profile-mapping-types.ts
```

**Tarefas:**
- [ ] Interface `PatientProfileMapping` (estrutura completa do JSON)
- [ ] Interface `PatientProfileMappingRow` (row do banco)
- [ ] Interface `PatientProfileMappingInsert`
- [ ] Interface `PatientProfileMappingUpdate`
- [ ] Interface `AnalyzePatientFileRequest`
- [ ] Tipos auxiliares (ProfileScore, PainPoint, etc)

### 1.3 Atualizar types.ts Geral
```
Arquivo: src/lib/types.ts
```

**Tarefas:**
- [ ] Exportar novos tipos
- [ ] Adicionar ao Database type

---

## 3. FASE 2: Service Layer

### 2.1 Criar Servico de Extracao de Texto
```
Arquivo: src/lib/file-extraction-service.ts
```

**Tarefas:**
- [ ] Funcao `extractTextFromPDF(file: File): Promise<string>`
- [ ] Funcao `extractTextFromTXT(file: File): Promise<string>`
- [ ] Funcao `extractText(file: File): Promise<{ text: string; type: 'pdf' | 'txt' }>`
- [ ] Tratamento de erros (PDF corrompido, encoding)
- [ ] Validacao de tamanho maximo (10MB)

**Dependencias:**
```bash
npm install pdfjs-dist
# ou
npm install pdf-parse
```

### 2.2 Criar Servico de Mapeamento (IA)
```
Arquivo: src/lib/patient-profile-mapping-service.ts
```

**Tarefas:**
- [ ] Funcao `generatePatientProfileMapping(input: AnalyzePatientFileRequest): Promise<PatientProfileMapping>`
- [ ] Construcao do prompt (baseado no 03-PROMPT-IA.md)
- [ ] Chamada para Gemini API
- [ ] Parse e validacao do JSON
- [ ] Correcao automatica com jsonrepair
- [ ] Sanitizacao de placeholders
- [ ] Retry logic (max 3 tentativas)
- [ ] Logging detalhado

### 2.3 Criar Servico de Banco de Dados
```
Arquivo: src/lib/patient-profile-mapping-db-service.ts
```

**Tarefas:**
- [ ] Funcao `createPatientProfileMapping()`
- [ ] Funcao `getPatientProfileMappingById()`
- [ ] Funcao `getPatientProfileMappingsByUserId()`
- [ ] Funcao `getPatientProfileMappingsByPatientId()`
- [ ] Funcao `updatePatientProfileMapping()`
- [ ] Funcao `deletePatientProfileMapping()`
- [ ] Funcao `linkMappingToPatient()`
- [ ] Funcao `searchPatientProfileMappings()`
- [ ] Funcao `getPatientProfileMappingsStats()`

---

## 4. FASE 3: Componentes UI

### 3.1 Estrutura de Pastas
```bash
mkdir -p src/components/patient-profile-mapping
mkdir -p src/components/patient-profile-mapping/sections
mkdir -p src/components/patient-profile-mapping/cards
```

### 3.2 Modal de Upload
```
Arquivo: src/components/patient-profile-mapping/PatientProfileUploadModal.tsx
```

**Tarefas:**
- [ ] Layout do modal (form fields, dropzone)
- [ ] Validacao de campos (nome, idade, arquivo)
- [ ] Drag and drop para arquivo
- [ ] Preview do arquivo selecionado
- [ ] Estados de loading (uploading, extracting, processing, saving)
- [ ] Progress bar com mensagens
- [ ] Tratamento de erros com toast
- [ ] Callback de sucesso

### 3.3 Visualizador Principal
```
Arquivo: src/components/patient-profile-mapping/PatientProfileViewer.tsx
```

**Tarefas:**
- [ ] Header com nome do paciente e acoes
- [ ] Resumo executivo (destaque no topo)
- [ ] Sistema de tabs/accordions para secoes
- [ ] Botoes de acao (PDF, Briefing, Editar, Deletar)
- [ ] Responsividade mobile

### 3.4 Secoes Internas
```
Arquivos em: src/components/patient-profile-mapping/sections/
```

**Tarefas:**
- [ ] `ExecutiveSummarySection.tsx`
- [ ] `BehavioralProfileSection.tsx`
- [ ] `SpinAnalysisSection.tsx`
- [ ] `StrategicQuestionsSection.tsx`
- [ ] `RelatedCasesSection.tsx`
- [ ] `FearsObjectionsSection.tsx`
- [ ] `TreatmentOpportunitiesSection.tsx`
- [ ] `HistoryContextSection.tsx`

### 3.5 Cards Reutilizaveis
```
Arquivos em: src/components/patient-profile-mapping/cards/
```

**Tarefas:**
- [ ] `ProfileBadge.tsx` (badge DISC colorido)
- [ ] `RiskBadge.tsx` (badge de risco/potencial)
- [ ] `ScoreBar.tsx` (barra de score horizontal)
- [ ] `PainPointCard.tsx` (card de problema)
- [ ] `ObjectionCard.tsx` (card de objecao)
- [ ] `CaseCard.tsx` (card de caso de sucesso)
- [ ] `TreatmentCard.tsx` (card de tratamento)
- [ ] `QuestionCard.tsx` (card de pergunta estrategica)

### 3.6 Exportacao de Index
```
Arquivo: src/components/patient-profile-mapping/index.ts
```

**Tarefas:**
- [ ] Exportar todos os componentes

---

## 5. FASE 4: Integracao

### 4.1 Adicionar a Pagina de Pacientes
```
Arquivo: src/pages/PatientsPage.tsx
```

**Tarefas:**
- [ ] Botao "Novo Mapeamento de Perfil" no header
- [ ] Modal de upload ao clicar
- [ ] Lista de mapeamentos existentes (ou aba separada)
- [ ] Link para visualizar cada mapeamento
- [ ] Acao de vincular mapeamento a paciente existente

### 4.2 Criar Rota para Viewer (Opcional)
```
Arquivo: src/App.tsx
```

**Tarefas:**
- [ ] Rota `/pacientes/perfil/:mappingId` (se pagina separada)
- [ ] Ou modal inline na pagina de pacientes

### 4.3 Integracao com Briefing SPIN Existente
```
Arquivos: src/components/patient-profile-mapping/PatientProfileViewer.tsx
          src/lib/briefing-spin-service.ts
```

**Tarefas:**
- [ ] Botao "Gerar Briefing SPIN" no viewer
- [ ] Funcao para converter PatientProfileMapping para BriefingSpinInput
- [ ] Chamar generateBriefingSpin() com dados pre-preenchidos
- [ ] Navegar para resultado do briefing

### 4.4 Adicionar ao Sidebar (Opcional)
```
Arquivo: src/components/Sidebar.tsx
```

**Tarefas:**
- [ ] Item de menu "Mapeamentos de Perfil"
- [ ] Badge com contador (se aplicavel)

---

## 6. FASE 5: Testes e Refinamentos

### 5.1 Testes Funcionais
**Tarefas:**
- [ ] Upload de PDF pequeno (< 1MB)
- [ ] Upload de PDF grande (5-10MB)
- [ ] Upload de TXT
- [ ] PDF com pouco texto
- [ ] PDF com muito texto
- [ ] Validacao de campos obrigatorios
- [ ] Erro de API (timeout, rate limit)
- [ ] JSON invalido da IA
- [ ] Salvamento no banco
- [ ] Edicao de mapeamento
- [ ] Exclusao de mapeamento
- [ ] Vinculo com paciente

### 5.2 Testes de UI
**Tarefas:**
- [ ] Modal responsivo (desktop e mobile)
- [ ] Viewer responsivo
- [ ] Loading states visiveis
- [ ] Erros claros e actionable
- [ ] Copiar textos (perguntas, etc)
- [ ] Exportar PDF

### 5.3 Refinamentos
**Tarefas:**
- [ ] Ajustar prompt se resultados inconsistentes
- [ ] Melhorar mensagens de erro
- [ ] Adicionar tooltips explicativos
- [ ] Performance (lazy loading de secoes)
- [ ] Cache de mapeamentos recentes

---

## 7. Checklist de Arquivos a Criar

### Backend/Services
- [ ] `supabase/migrations/20251214000000_create_patient_profile_mappings.sql`
- [ ] `src/lib/patient-profile-mapping-types.ts`
- [ ] `src/lib/file-extraction-service.ts`
- [ ] `src/lib/patient-profile-mapping-service.ts`
- [ ] `src/lib/patient-profile-mapping-db-service.ts`

### Frontend/Components
- [ ] `src/components/patient-profile-mapping/index.ts`
- [ ] `src/components/patient-profile-mapping/PatientProfileUploadModal.tsx`
- [ ] `src/components/patient-profile-mapping/PatientProfileViewer.tsx`
- [ ] `src/components/patient-profile-mapping/sections/ExecutiveSummarySection.tsx`
- [ ] `src/components/patient-profile-mapping/sections/BehavioralProfileSection.tsx`
- [ ] `src/components/patient-profile-mapping/sections/SpinAnalysisSection.tsx`
- [ ] `src/components/patient-profile-mapping/sections/StrategicQuestionsSection.tsx`
- [ ] `src/components/patient-profile-mapping/sections/RelatedCasesSection.tsx`
- [ ] `src/components/patient-profile-mapping/sections/FearsObjectionsSection.tsx`
- [ ] `src/components/patient-profile-mapping/sections/TreatmentOpportunitiesSection.tsx`
- [ ] `src/components/patient-profile-mapping/sections/HistoryContextSection.tsx`
- [ ] `src/components/patient-profile-mapping/cards/ProfileBadge.tsx`
- [ ] `src/components/patient-profile-mapping/cards/RiskBadge.tsx`
- [ ] `src/components/patient-profile-mapping/cards/ScoreBar.tsx`
- [ ] `src/components/patient-profile-mapping/cards/PainPointCard.tsx`
- [ ] `src/components/patient-profile-mapping/cards/ObjectionCard.tsx`
- [ ] `src/components/patient-profile-mapping/cards/CaseCard.tsx`
- [ ] `src/components/patient-profile-mapping/cards/TreatmentCard.tsx`
- [ ] `src/components/patient-profile-mapping/cards/QuestionCard.tsx`

### Arquivos a Modificar
- [ ] `src/lib/types.ts` (adicionar novos tipos)
- [ ] `src/pages/PatientsPage.tsx` (integrar funcionalidade)
- [ ] `src/App.tsx` (se nova rota)
- [ ] `src/components/Sidebar.tsx` (se novo item de menu)

---

## 8. Ordem de Execucao Recomendada

```
1. Criar migracao do banco (testar localmente)
2. Criar tipos TypeScript
3. Criar servico de extracao de arquivos
4. Criar servico de mapeamento (IA)
5. Criar servico de banco de dados
6. Criar modal de upload (sem integracao)
7. Testar fluxo completo (upload -> IA -> banco)
8. Criar viewer com secoes
9. Integrar na pagina de pacientes
10. Testar integracao com Briefing SPIN
11. Refinamentos e ajustes
12. Deploy em producao
```

---

## 9. Dependencias NPM Novas

```bash
# Para extracao de PDF (escolher uma)
npm install pdfjs-dist
# ou
npm install pdf-parse

# Ja existentes no projeto (verificar):
# - @google/generative-ai (Gemini)
# - jsonrepair
# - @supabase/supabase-js
```

---

## 10. Consideracoes Finais

### Riscos
1. **PDF complexos**: PDFs escaneados ou com imagens podem ter extracao ruim
2. **JSON da IA**: Gemini pode retornar JSON malformado em casos edge
3. **Tamanho do JSON**: Mapeamentos muito grandes podem impactar performance

### Mitigacoes
1. Mensagem clara quando PDF tem pouco texto
2. Retry com jsonrepair e validacao rigorosa
3. Lazy loading de secoes no viewer

### Metricas de Sucesso
- [ ] 95%+ de uploads processados com sucesso
- [ ] < 60 segundos tempo medio de processamento
- [ ] 80%+ de confidence score medio nos mapeamentos
- [ ] Zero erros criticos de JSON nao recuperaveis

---

*Documento de Planejamento - Med Briefing*
*Versao: 1.0 - Dezembro 2025*
