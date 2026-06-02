# TypMed — Formulário de Intake do Paciente → Mapeamento de Perfil automático

> **Status:** Planejamento (nenhuma linha de código alterada ainda)
> **Autor:** Planejamento técnico
> **Objetivo:** Permitir que cada doutor crie formulários personalizados ("Typeform interno"), com rota pública própria, que o paciente preenche. Ao concluir, as respostas alimentam **automaticamente** o relatório de **Mapeamento de Perfil** existente, sem retrabalho.

---

## 1. Visão geral

Hoje o **Mapeamento de Perfil** (`ProfileMappingPage`) funciona assim:

```
Doutor faz upload de PDF/TXT/CSV
  → extractTextFromFile() vira texto livre (fileContent)
    → generatePatientProfileMapping({ patientName, patientAge, fileContent, ... })  [Gemini, client-side]
      → JSON validado (PatientProfileMapping)
        → createPatientProfileMapping() salva em `patient_profile_mappings` (RLS por user_id)
          → Viewer exibe DISC / SPIN / Perguntas / Objeções
```

O TypMed **reaproveita 100% desse núcleo**. A única novidade conceitual é trocar a fonte de entrada:
em vez de um arquivo enviado pelo doutor, a fonte passa a ser **um conjunto de respostas do paciente** vindas de um formulário público. As respostas são **compiladas num texto** (`fileContent`) e entregues ao **mesmo** `generatePatientProfileMapping`. O relatório final é idêntico em estrutura ao que já existe.

> **Decisão-chave (validada no código):** como o relatório atual é rico (DISC + SPIN + objeções, gerado por IA a partir de linguagem natural), seguimos a **opção "Formulário → IA → Relatório"**. As respostas viram texto e alimentam o pipeline de IA já existente. Isso preserva a qualidade do relatório e evita um "preenchimento de ficha" raso.

---

## 2. Decisões de arquitetura

### 2.1. A geração por IA NÃO pode rodar na rota pública
O `generatePatientProfileMapping` roda **no browser** usando `genAI` (`@google/generative-ai`) com a chave Gemini exposta via `import.meta.env` (ver `src/lib/gemini-config.ts`). Isso é aceitável hoje porque só roda dentro da área autenticada. **Numa página pública de paciente, expor essa chave é inaceitável.**

**Solução:** dividir o fluxo em duas etapas:

| Etapa | Quem dispara | Onde roda | O que faz |
|-------|--------------|-----------|-----------|
| **A. Submissão** | Paciente (sem login) | Página pública | Apenas **grava as respostas** em `intake_form_submissions`. Nenhuma IA. |
| **B. Geração** | Automática ao submeter | **Edge Function** (server-side) | Compila respostas → texto → chama Gemini → grava em `patient_profile_mappings`. |

A Etapa B vai para uma **Supabase Edge Function** nova (`generate-intake-mapping`), seguindo o padrão das funções já existentes (`generate-briefing-spin`, `analyze-consultation`, etc.). A chave Gemini fica como secret no servidor, nunca no client público.

> **Alternativa mais simples (fallback, se quiser MVP rápido):** a submissão pública só grava as respostas com `status='pending'`; a geração da IA acontece quando **o doutor** abre o submission dentro da área autenticada (reusando o serviço client-side atual). Custa um clique do doutor, mas não exige Edge Function nova. **Recomendado começar pela Edge Function** para que o relatório esteja pronto antes mesmo de o doutor abrir.

### 2.2. Multi-tenant já existe — reutilizar
O isolamento por conta/doutor já é feito por `user_id` + RLS (`auth.uid() = user_id`). Cada formulário, cada submissão e cada mapeamento pertencem a um `doctor_id` (= `auth.users.id`). Nenhuma mudança no modelo de auth é necessária. O `useAuth()` já entrega `user.id`, `role` e `plan`.

### 2.3. Rotas públicas — novo segmento fora do `PrivateRoute`
Hoje, em `src/App.tsx`, tudo que não é `/login` está atrás de `PrivateRoute` (exige login) ou `AdminRoute`. O paciente **não tem login**. Precisamos de um **terceiro grupo de rotas públicas**, irmão de `/login`, sem `PrivateRoute`:

```
/f/:slug            → formulário público do doutor (preenchimento do paciente)
/f/:slug/obrigado   → tela de confirmação pós-envio
```

O `:slug` identifica o formulário (e, por consequência, o doutor). Cada doutor pode ter vários formulários, cada um com seu slug único.

---

## 3. Modelo de dados (novas tabelas)

Seguindo o padrão de `20251214000000_create_patient_profile_mappings.sql` (UUID, RLS por `user_id`, trigger `updated_at`, índices, comentários).

### 3.1. `intake_forms` — definição do formulário (por doutor)
```sql
CREATE TABLE intake_forms (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  doctor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slug VARCHAR(80) NOT NULL UNIQUE,        -- usado na rota pública /f/:slug
  title VARCHAR(200) NOT NULL,
  description TEXT,
  -- Definição das perguntas (estrutura flexível, validada na app)
  schema JSONB NOT NULL DEFAULT '[]',      -- array de campos (ver 3.4)
  -- Personalização visual (logo, cor, mensagem de boas-vindas / agradecimento)
  branding JSONB DEFAULT '{}',
  -- Para onde os dados vão. Hoje sempre 'patient_profile'; deixa extensível.
  target_report VARCHAR(40) NOT NULL DEFAULT 'patient_profile',
  is_active BOOLEAN NOT NULL DEFAULT true, -- desliga o link público sem apagar
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 3.2. `intake_form_submissions` — respostas do paciente
```sql
CREATE TABLE intake_form_submissions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  form_id UUID NOT NULL REFERENCES intake_forms(id) ON DELETE CASCADE,
  doctor_id UUID NOT NULL,                 -- desnormalizado p/ RLS simples e rápida
  -- Identificação básica do paciente (alimenta patientName/patientAge do mapeamento)
  patient_name VARCHAR(255),
  patient_age INTEGER,
  -- Respostas cruas: { [fieldId]: valor }
  answers JSONB NOT NULL DEFAULT '{}',
  -- Ciclo de vida da geração do relatório
  status VARCHAR(20) NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('submitted','processing','completed','failed')),
  -- Ligação com o relatório gerado (preenchido na Etapa B)
  mapping_id UUID REFERENCES patient_profile_mappings(id) ON DELETE SET NULL,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 3.3. RLS (políticas)
- **`intake_forms`**: doutor faz CRUD apenas dos próprios (`auth.uid() = doctor_id`). **+ leitura pública** restrita: um `SELECT` anônimo só pode ler um form **ativo** pelo `slug` (necessário para a página pública renderizar). Implementar com policy `USING (is_active = true)` para o role `anon`, expondo **apenas** colunas não sensíveis (preferível via uma **VIEW pública** ou RPC `get_public_form(slug)` que devolve só `title/description/schema/branding`).
- **`intake_form_submissions`**:
  - `INSERT` público (`anon`): permitido **somente** se o `form_id` referido estiver ativo (validar via RPC/`SECURITY DEFINER` para não vazar nada).
  - `SELECT/UPDATE/DELETE`: apenas o doutor dono (`auth.uid() = doctor_id`).

> **Ponto sensível de segurança:** a inserção anônima precisa ser controlada para evitar spam. Mitigações no plano: RPC `submit_intake(slug, answers)` `SECURITY DEFINER` que valida o slug ativo e grava com `doctor_id` correto; rate limiting básico; honeypot no formulário. Detalhar com a skill `14-seguranca` antes de ir a produção.

### 3.4. Estrutura de um campo do formulário (`schema` JSONB)
```jsonc
{
  "id": "queixa_principal",
  "type": "long_text",        // short_text | long_text | single_choice | multi_choice | number | scale | email | phone
  "label": "O que mais te incomoda hoje na sua aparência?",
  "help": "Pode escrever livremente.",
  "required": true,
  "options": [],              // para single_choice / multi_choice
  // Mapeia esta resposta para o pipeline do relatório (ver seção 4)
  "mapsTo": "queixa"          // dica semântica usada na compilação do texto
}
```

---

## 4. O coração: respostas → `fileContent` → relatório

Esta é a peça que conecta o TypMed ao Mapeamento de Perfil **sem mexer no serviço de IA**.

Criar um compilador puro (sem efeitos colaterais), ex. `src/lib/intake-to-mapping.ts`:

```
compileAnswersToText(form, submission) : string
```

Ele transforma as respostas num texto narrativo, no mesmo formato que o Gemini já espera receber como "conteúdo do arquivo do paciente". Exemplo de saída:

```
FICHA DE INTAKE — preenchida pela paciente Maria Silva, 38 anos.

QUEIXA PRINCIPAL:
"Sinto que minha pele perdeu firmeza e isso me deixa insegura em fotos."

HÁ QUANTO TEMPO PERCEBE:
"Mais ou menos 2 anos."

JÁ FEZ ALGUM PROCEDIMENTO ANTES?
"Sim, botox uma vez, gostei do resultado."

O QUE ESPERA ALCANÇAR:
"Aparência natural, sem parecer artificial."

... (demais respostas)
```

Esse texto vai direto como `fileContent` para `generatePatientProfileMapping({ patientName, patientAge, fileContent, fileName: 'Formulário TypMed', fileType: 'txt' })`.

> **Por que isso funciona sem retrabalho:** o serviço atual já é agnóstico à origem — ele só recebe `fileContent` em linguagem natural. Quanto mais "fala do paciente" o formulário capturar (perguntas abertas), melhor sai o DISC/SPIN. Por isso o **design das perguntas** importa tanto quanto a engenharia.

> **Diretriz de conteúdo do formulário:** priorizar perguntas abertas estratégicas (dores, objeções, expectativas, histórico, motivação) em vez de só múltipla escolha. Múltipla escolha serve para dados objetivos (idade, procedimentos já feitos); texto livre alimenta a análise comportamental.

---

## 5. Rotas (mudanças em `src/App.tsx`)

### 5.1. Públicas (novas — fora de `PrivateRoute`)
```tsx
<Route path="/f/:slug" element={<PublicIntakeFormPage />} />
<Route path="/f/:slug/obrigado" element={<IntakeThankYouPage />} />
```

### 5.2. Autenticadas (área do doutor — dentro do `Layout` existente)
```tsx
<Route path="formularios"           element={<FormBuilderListPage />} />   // lista de formulários do doutor
<Route path="formularios/novo"      element={<FormBuilderEditPage />} />   // criar
<Route path="formularios/:id"       element={<FormBuilderEditPage />} />   // editar
<Route path="formularios/:id/respostas" element={<FormSubmissionsPage />} /> // ver submissões → abrir relatório gerado
```

Adicionar item "Formulários" na `Sidebar` (e, se aplicável, gate por `plan` via `PlanRoute`, seguindo o padrão das outras features).

---

## 6. Fluxo end-to-end

```
1. Doutor (autenticado) cria um formulário em /formularios/novo
   → escolhe perguntas, branding, slug → salva em intake_forms (doctor_id = user.id)
   → recebe o link público: https://app.../f/clinica-dra-ana

2. Doutor envia o link à paciente (WhatsApp, etc.)

3. Paciente abre /f/clinica-dra-ana (SEM login)
   → vê o formulário (título, perguntas, branding do doutor)
   → preenche e envia

4. Submissão (Etapa A):
   → RPC submit_intake(slug, answers) grava em intake_form_submissions (status='submitted')
   → paciente é levada para /f/clinica-dra-ana/obrigado

5. Geração (Etapa B) — Edge Function generate-intake-mapping, disparada após o insert:
   → lê submission + form
   → compileAnswersToText() → fileContent
   → chama Gemini (mesma lógica de patient-profile-mapping-service, porém server-side)
   → grava patient_profile_mappings (user_id = doctor_id)
   → atualiza submission: status='completed', mapping_id=<novo id>

6. Doutor abre /formularios/:id/respostas
   → vê a lista de pacientes que responderam
   → clica → abre o Viewer de Mapeamento de Perfil JÁ EXISTENTE (PatientProfileViewer / sections)
     (mesmas abas: Perfil DISC, SPIN, Perguntas, Objeções)
```

---

## 7. Componentes / arquivos previstos

> Lista de planejamento — **nada criado ainda**.

### Frontend (novos)
- `src/pages/forms/FormBuilderListPage.tsx` — lista de formulários do doutor
- `src/pages/forms/FormBuilderEditPage.tsx` — construtor (drag/add de perguntas, branding, slug)
- `src/pages/forms/FormSubmissionsPage.tsx` — submissões + atalho para o relatório
- `src/pages/public/PublicIntakeFormPage.tsx` — formulário público do paciente
- `src/pages/public/IntakeThankYouPage.tsx` — confirmação
- `src/components/forms/FieldEditor.tsx` — edição de um campo
- `src/components/forms/FieldRenderer.tsx` — renderiza um campo no modo paciente
- `src/lib/intake-forms-types.ts` — tipos (`IntakeForm`, `IntakeField`, `IntakeSubmission`)
- `src/lib/intake-forms-db-service.ts` — CRUD Supabase (espelha `patient-profile-mapping-db-service.ts`)
- `src/lib/intake-to-mapping.ts` — `compileAnswersToText()` (função pura, testável)

### Backend (novos)
- `supabase/migrations/<data>_create_intake_forms.sql` — tabelas + RLS + RPC `submit_intake` / `get_public_form`
- `supabase/functions/generate-intake-mapping/index.ts` — Etapa B (compilar + Gemini + salvar)

### Reaproveitados (sem alteração de lógica)
- `src/lib/patient-profile-mapping-service.ts` — núcleo de IA (a Edge Function replica o prompt/validação server-side)
- `src/components/patient-profile-mapping/PatientProfileViewer.tsx` + `sections/*` — exibição do relatório
- `src/pages/ProfileMappingPage.tsx` — opcionalmente passa a listar também mapeamentos de origem `typmed`

### Pequenas edições
- `src/App.tsx` — registrar rotas públicas + rotas de formulário
- `src/components/Sidebar.tsx` — item "Formulários"
- (opcional) `src/lib/saved-analyses-service.ts` / tracking de origem — marcar `source_type` como vindo de formulário

---

## 8. Fases de implementação (incremental)

| Fase | Entrega | Resultado verificável |
|------|---------|------------------------|
| **0. Migration** | Tabelas `intake_forms`, `intake_form_submissions`, RLS, RPCs | Aplicada no projeto Supabase `pjbthsrnpytdaivchwqe` |
| **1. CRUD doutor** | Construtor + lista de formulários (autenticado) | Doutor cria/edita/salva um formulário e copia o link |
| **2. Página pública** | `/f/:slug` renderiza e grava submissão | Paciente preenche e a resposta aparece no banco |
| **3. Compilador** | `compileAnswersToText()` + testes unitários | Texto gerado bate com o formato esperado pelo Gemini |
| **4. Edge Function** | `generate-intake-mapping` gera o relatório | Submissão vira `patient_profile_mappings` automaticamente |
| **5. Visualização** | `FormSubmissionsPage` abre o Viewer existente | Doutor vê o relatório completo a partir da resposta |
| **6. Polimento** | Branding, gate de plano, segurança anti-spam, estados de erro | Pronto para produção |

Cada fase é testável isoladamente. As Fases 0–2 já entregam valor (coleta estruturada) mesmo sem a IA.

---

## 9. Riscos e pontos de atenção

1. **Exposição da chave Gemini** — resolvido movendo a geração para Edge Function (seção 2.1). **Não** chamar `generatePatientProfileMapping` na rota pública.
2. **Spam / inserção anônima** — RLS + RPC `SECURITY DEFINER` + honeypot + rate limit. Revisar com skill `14-seguranca`.
3. **LGPD** — o formulário coleta dados de saúde de terceiros (paciente). Necessário consentimento explícito no formulário, base legal e política de privacidade. Revisar com `lgpd-plus` antes de produção.
4. **Qualidade do relatório depende das perguntas** — perguntas fechadas demais geram mapeamento raso. Fornecer um **template de formulário padrão** com boas perguntas abertas.
5. **Tempo de geração** — Gemini leva alguns segundos; por isso a Etapa B é assíncrona e a paciente vê "obrigado" sem esperar.
6. **Slug único** — garantir unicidade global (constraint `UNIQUE`) e tratar colisões na criação.
7. **Custo de IA** — cada submissão dispara uma chamada Gemini. Considerar limite por plano (`useAuth().plan`).

---

## 10. Resumo da resposta à pergunta original

- **É possível?** Sim, totalmente — encaixa na arquitetura React + Supabase existente.
- **Typeform interno personalizado por doutor/conta?** Sim — tabela `intake_forms` por `doctor_id`.
- **Rotas próprias por doutor?** Sim — `/f/:slug` público, um slug por formulário.
- **Respostas vão direto para o Mapeamento de Perfil e geram o relatório automaticamente?** Sim — via compilador de respostas → texto → o **mesmo** pipeline de IA já usado hoje, com a geração movida para uma Edge Function por segurança.

> **Próximo passo sugerido:** aprovar este plano e iniciar pela **Fase 0 (migration)**. Nenhuma alteração de código foi feita até aqui.
