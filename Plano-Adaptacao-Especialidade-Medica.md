# Plano — Adaptação da IA por Especialidade Médica

> **Status:** Planejamento (não implementado)
> **Data:** 2026-05-14
> **Owner:** contato@digitalwisdom.com.br
> **Objetivo:** Fazer a IA do Med Briefing adaptar suas análises, briefings e dicas à especialidade do médico logado (nutrologia, dermatologia, ginecologia, ortopedia, endocrinologia, etc.), em vez de assumir que toda consulta é estética/dermatológica.

---

## 1. Contexto

### 1.1 O problema reportado pelo cliente

> *"A IA foca muito em consulta estética. E faz uma análise incompleta pra nutrologia. Toda e qualquer dica ele me dá como se eu trabalhasse com dermatologia. Preciso que a IA não somente dê dicas para estética mas consiga atender todo e qualquer médico mas antes identificando a sua especialidade."*

### 1.2 Causa raiz

Os prompts da IA estão **hardcoded com "medicina estética"** em 5 lugares. O sistema **já coleta** a especialidade do médico no cadastro (tabela `profiles.specialty`), mas esse dado **nunca chega aos prompts**.

| # | Arquivo | Local | Status |
|---|---------|-------|--------|
| 1 | `supabase/functions/generate-briefing/index.ts:27` | Edge function — **ATIVA** (chamada por `BriefingsPage.tsx:129`) | Alta prioridade |
| 2 | `supabase/functions/analyze-consultation/index.ts:33, 126` | Edge function — sem caller visível no frontend | Verificar uso |
| 3 | `supabase/functions/generate-spin-briefing/index.ts:33` | Edge function — sem caller visível | Verificar uso |
| 4 | `supabase/functions/generate-briefing-spin/index.ts:26` | Edge function — sem caller visível | Verificar uso |
| 5 | `src/lib/briefing-spin-service.ts:517` | Client-side (browser) — **ATIVA** (chamada por `RecordingsPage.tsx:237` e `AnalysisUploadModal.tsx:123`) | Alta prioridade |
| 6 | `src/lib/performance-analysis-service.ts:13` | Client-side — **ATIVA** (chamada por `AnalysisUploadModal.tsx:145`) | Alta prioridade |

Surface real em produção: **3 caminhos críticos** (1, 5, 6). Os demais podem ser legados — confirmar com o time antes de tocar.

### 1.3 Infraestrutura que já existe (e pode ser reusada)

- `profiles.specialty` (string livre) — coluna no banco (`src/lib/types.ts:47`)
- Cadastro obrigatório em `AdminCreateUserPage.tsx:131`
- Edição em `SettingsPage.tsx:175` e `AdminUserDetailPage.tsx:190`
- Hook `useAuth` (`src/hooks/useAuth.ts:33-60`) já carrega o `profile` completo (com `specialty`) no `useAuthStore` ao login

**Conclusão:** o dado existe, está acessível, falta só conectá-lo aos prompts.

---

## 2. Solução proposta

### 2.1 Arquitetura

Criar uma **camada de contexto de especialidade** isolada, sem alterar a coluna `specialty` (que continua string livre, retrocompatível).

```
┌─────────────────────────────────────────────────────────────┐
│  src/lib/specialty-context.ts   (NOVO — fonte única)        │
│  ┌───────────────────────────────────────────────────────┐  │
│  │  - SPECIALTIES_CATALOG (id, nome, sinônimos, contexto)│  │
│  │  - resolveSpecialty(rawSpecialty: string)             │  │
│  │  - buildSpecialtyContextBlock(specialty)              │  │
│  │  - getFallbackSpecialty() → "medicina estética"       │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
              │                          │
              ▼                          ▼
   ┌──────────────────────┐   ┌──────────────────────────────┐
   │ Client-side          │   │ Edge functions (Deno)        │
   │ - briefing-spin-svc  │   │ - generate-briefing          │
   │ - performance-svc    │   │ - (analyze-consultation, etc │
   │                      │   │    se confirmadas como ativas)│
   │ Lê profile.specialty │   │ Recebe doctorSpecialty no body│
   │ de useAuthStore      │   │ (passado pelo client)         │
   └──────────────────────┘   └──────────────────────────────┘
```

### 2.2 Por que esta abordagem (e não alternativas)

| Decisão | Por quê | Alternativa rejeitada |
|---------|---------|-----------------------|
| Manter `specialty` como `string` no DB, sem migration | Zero risco de quebra. Médicos já cadastrados não precisam de re-migração. | Enum no Postgres — exigiria migration + validação de todos os perfis existentes |
| Resolver (normalizar) a especialidade no código, não no DB | Médicos digitam "Nutrologia", "nutrólogo", "Nutrólogo Funcional" — o `resolveSpecialty()` casa tudo no mesmo id `nutrologia` | Forçar dropdown — quebra UX de cadastro existente |
| Passar `doctorSpecialty` do client para a edge function via body | As edge functions já recebem outros parâmetros (`patientName`, etc.) — só somar mais um | Edge function buscar `profile` no Supabase — adiciona round-trip e exige RLS check |
| Fallback para "medicina estética" se `specialty` vier vazio/null | 100% retrocompatível: comportamento atual é preservado para perfis sem especialidade preenchida | Falhar a request — quebraria usuários existentes |
| Catálogo de especialidades como código-fonte (não DB) | Versionável via git, revisável em PR, fácil de adicionar especialidades novas | Tabela `specialties` no DB — adiciona join desnecessário |

### 2.3 Estrutura do catálogo (`specialty-context.ts`)

Mínimo viável — 8 a 12 especialidades de partida, expansível:

```ts
// ESBOÇO (não código final)
export const SPECIALTIES = {
  estetica: {
    id: 'estetica',
    label: 'Medicina Estética',
    synonyms: ['estetica', 'estética', 'medico esteta', 'dermato esteta'],
    promptContext: {
      domainName: 'medicina estética',
      typicalProcedures: 'toxina botulínica, preenchimentos, bioestimuladores, laser, peeling',
      typicalPainPoints: 'envelhecimento facial, flacidez, manchas, autoestima',
      consultationFocus: 'avaliação visual estética + venda consultiva de protocolo',
    },
  },
  nutrologia: {
    id: 'nutrologia',
    label: 'Nutrologia',
    synonyms: ['nutrologia', 'nutrologo', 'nutrólogo', 'nutrologia funcional', 'nutro'],
    promptContext: {
      domainName: 'nutrologia',
      typicalProcedures: 'avaliação metabólica, prescrição nutricional, suplementação, modulação intestinal, reposição hormonal quando indicada',
      typicalPainPoints: 'obesidade, sobrepeso, fadiga crônica, desequilíbrio hormonal, intestino, qualidade de vida',
      consultationFocus: 'anamnese metabólica + plano terapêutico de médio/longo prazo (NÃO procedimento estético pontual)',
    },
  },
  dermatologia: { /* ... */ },
  ginecologia: { /* ... */ },
  endocrinologia: { /* ... */ },
  ortopedia: { /* ... */ },
  cardiologia: { /* ... */ },
  psiquiatria: { /* ... */ },
  // ... expansível
  outra: {
    id: 'outra',
    label: 'Outra especialidade médica',
    synonyms: ['*'],
    promptContext: { /* genérico, mas SEM viés estético */ },
  },
};
```

A função `buildSpecialtyContextBlock(specialty)` retorna um bloco de texto que substitui o trecho "medicina estética" hoje hardcoded:

```
## CONTEXTO DA ESPECIALIDADE
Você está analisando uma consulta de **{{label}}**.
- Procedimentos/intervenções típicos desta especialidade: {{typicalProcedures}}
- Queixas comuns: {{typicalPainPoints}}
- Foco esperado da consulta: {{consultationFocus}}

IMPORTANTE: NÃO assuma que a consulta é estética/dermatológica.
Adapte TODAS as recomendações, scripts e análises ao contexto de {{label}}.
```

### 2.4 Mudanças por arquivo (delta cirúrgico)

| Arquivo | Mudança |
|---------|---------|
| `src/lib/specialty-context.ts` | **NOVO.** Catálogo + `resolveSpecialty()` + `buildSpecialtyContextBlock()`. |
| `src/lib/briefing-spin-service.ts` | (a) `BriefingSpinInput` ganha `doctorSpecialty?: string` opcional. (b) `buildPrompt()` injeta `buildSpecialtyContextBlock()` em vez de "medicina estética" hardcoded. |
| `src/lib/performance-analysis-service.ts` | (a) `AnalyzePerformanceRequest` ganha `doctorSpecialty?: string`. (b) `PERFORMANCE_ANALYSIS_PROMPT` ganha placeholder `{{specialtyContext}}` que é resolvido no `.replace()` da linha 1197. |
| `src/components/analysis/AnalysisUploadModal.tsx` | Ler `profile?.specialty` via `useAuth()` e passar como `doctorSpecialty` nas chamadas (linhas 123, 145). |
| `src/pages/RecordingsPage.tsx` | Mesma alteração no chamado de `generateBriefingSpin` (linha 237). |
| `src/pages/BriefingsPage.tsx` | Mesma alteração na chamada de `supabase.functions.invoke('generate-briefing', ...)` (linha 129) — adicionar `doctorSpecialty` ao body. |
| `supabase/functions/generate-briefing/index.ts` | (a) Ler `doctorSpecialty` do `req.json()` (linha 14). (b) Substituir "medicina estética" hardcoded pela versão portável do `buildSpecialtyContextBlock()` (replicar a função em Deno — ver §2.5). |
| `supabase/functions/_shared/specialty-context.ts` | **NOVO.** Cópia Deno-compatible do catálogo. (Ver §2.5 sobre não-duplicação.) |
| `supabase/functions/analyze-consultation/index.ts` + `generate-spin-briefing/index.ts` + `generate-briefing-spin/index.ts` | **Investigar primeiro** se ainda estão ativas em produção. Se sim, aplicar mesma mudança. Se não, marcar como deprecadas. |

### 2.5 Sobre duplicação client/edge

O catálogo precisa existir nos dois lados (browser TS + Deno). Três caminhos:

| Caminho | Prós | Contras | Recomendação |
|---------|------|---------|--------------|
| **A. Duplicar** os 2 arquivos | Simples, isolado | Manutenção paralela | Aceitável dado o tamanho pequeno (<200 linhas) |
| **B. Pasta `supabase/functions/_shared`** (já existe no projeto!) com import relativo do client | DRY | Build do Deno precisa resolver TS do client | Avaliar viabilidade técnica |
| **C. Edge function chama Supabase RPC** que retorna o bloco pronto | DRY total | Mais latência, mais complexidade | Não recomendado |

**Recomendação:** começar com **(A) duplicar** e revisitar para **(B)** numa segunda iteração. A pasta `supabase/functions/_shared/` já existe no projeto (vi no `git status`), o que sugere que o padrão de código compartilhado já é usado.

---

## 3. Estratégia anti-quebra (CRÍTICO)

Garantias para **não regredir nada**:

| Garantia | Como é cumprida |
|----------|-----------------|
| Médicos sem `specialty` preenchida continuam funcionando | Fallback automático para `estetica` → comportamento idêntico ao atual |
| `specialty` com texto livre não padronizado (ex: "Médica Estética") | `resolveSpecialty()` faz fuzzy match contra `synonyms[]`; se não casar, cai em `outra` (genérico médico, sem viés estético) |
| Edge function recebe payload antigo sem `doctorSpecialty` | Campo é opcional; se ausente → fallback `estetica` |
| Briefings já salvos no banco | Não tocados. Mudança afeta só gerações futuras. |
| Schemas JSON de retorno da IA | **Inalterados.** A IA continua retornando a mesma estrutura — só o conteúdo passa a ser adaptado à especialidade. Nenhum componente de UI precisa mudar. |
| Performance | Acréscimo: ~300 a 500 tokens no prompt (bloco de contexto). Impacto desprezível em latência. |

---

## 4. Fases de implementação

### Fase 1 — Fundação (sem impacto na UI)
1. Criar `src/lib/specialty-context.ts` com catálogo + funções.
2. Criar `supabase/functions/_shared/specialty-context.ts` (ou link simbólico, conforme §2.5).
3. Criar testes unitários do resolver e do builder (§5.1).
4. **Critério de saída:** typecheck passa, lint passa, testes unitários verdes. Nenhum prompt alterado ainda.

### Fase 2 — Integração client-side
5. Atualizar `briefing-spin-service.ts` para aceitar `doctorSpecialty` opcional e injetar o bloco.
6. Atualizar `performance-analysis-service.ts` (mesma coisa).
7. Atualizar `AnalysisUploadModal.tsx` e `RecordingsPage.tsx` para passar `profile?.specialty`.
8. **Critério de saída:** typecheck/lint passam. Teste manual com profile vazio (fallback) + profile com "Nutrologia" + profile com texto não reconhecido.

### Fase 3 — Edge function `generate-briefing`
9. Atualizar `supabase/functions/generate-briefing/index.ts` para ler `doctorSpecialty` do body e injetar contexto.
10. Atualizar `BriefingsPage.tsx` para enviar `doctorSpecialty`.
11. Deploy da edge function em ambiente de staging (se houver) ou direto em prod sob feature flag (ver §4.1).
12. **Critério de saída:** smoke test passa em staging com 3 especialidades (nutrologia, dermatologia, ginecologia).

### Fase 4 — Demais edge functions
13. Auditar caller-tree de `analyze-consultation`, `generate-spin-briefing`, `generate-briefing-spin`. **Se ativas:** aplicar mesma mudança. **Se mortas:** abrir issue para deprecar.

### Fase 5 — Lançamento & monitoramento
14. Comunicação aos médicos clientes ("agora a IA adapta às especialidades — confira sua especialidade nas configurações").
15. Monitorar primeiros 10–20 briefings/análises gerados por médicos não-estetas (nutrologistas, etc.) e coletar feedback.

### 4.1 Feature flag opcional

Para mitigar risco, considerar variável de ambiente:
- `VITE_ENABLE_SPECIALTY_CONTEXT` (client) e `ENABLE_SPECIALTY_CONTEXT` (edge function `Deno.env.get`).
- Quando `false` → comportamento legado (hardcoded "medicina estética").
- Quando `true` → usa o contexto dinâmico.

Permite rollback instantâneo sem rebuild/redeploy.

---

## 5. Plano de testes

### 5.1 Testes unitários (pré-requisito: instalar Vitest)

**Hoje o projeto NÃO tem framework de teste instalado** (apenas `tsc --noEmit` e `eslint`). Para a parte testável (resolver puro + prompt builder), recomenda-se adicionar `vitest`:

```bash
pnpm add -D vitest @vitest/ui
```

Adicionar ao `package.json`:
```json
"test": "vitest run",
"test:watch": "vitest"
```

Arquivos de teste:

#### `src/lib/__tests__/specialty-context.test.ts`

| # | Caso | Entrada | Saída esperada |
|---|------|---------|----------------|
| T1.1 | Resolve nome canônico exato | `resolveSpecialty('Nutrologia')` | `id: 'nutrologia'` |
| T1.2 | Resolve com case diferente | `resolveSpecialty('NUTROLOGIA')` | `id: 'nutrologia'` |
| T1.3 | Resolve por sinônimo | `resolveSpecialty('nutrólogo')` | `id: 'nutrologia'` |
| T1.4 | Resolve com acentuação inconsistente | `resolveSpecialty('Nutrologia Funcional')` | `id: 'nutrologia'` |
| T1.5 | Especialidade vazia → fallback estética | `resolveSpecialty('')` | `id: 'estetica'` |
| T1.6 | Especialidade null/undefined → fallback estética | `resolveSpecialty(null)` | `id: 'estetica'` |
| T1.7 | Texto não reconhecido → cai em "outra" (genérico) | `resolveSpecialty('Astrologia Médica')` | `id: 'outra'` |
| T1.8 | Builder produz bloco contendo o `label` correto | `buildSpecialtyContextBlock('nutrologia')` | string contém `"Nutrologia"` |
| T1.9 | Builder produz bloco SEM a palavra "estética" para nutrologia | `buildSpecialtyContextBlock('nutrologia')` | string NÃO contém `/estét/i` |
| T1.10 | Builder produz bloco com viés estético APENAS para `estetica` | `buildSpecialtyContextBlock('estetica')` | string contém `"estética"` |
| T1.11 | Catálogo tem todos os IDs únicos | Verifica `Set(ids).size === array.length` | Pass |
| T1.12 | Toda entry do catálogo tem campos obrigatórios | Loop em `SPECIALTIES` | Cada uma tem `id, label, promptContext.{domainName, typicalProcedures, typicalPainPoints, consultationFocus}` |

#### `src/lib/__tests__/briefing-spin-service.test.ts`

Testar **apenas a função `buildPrompt`** (puramente determinística, sem chamada à IA):

| # | Caso | Verificação |
|---|------|-------------|
| T2.1 | Sem `doctorSpecialty` → prompt contém bloco de estética (fallback) | `buildPrompt({patientName:'X', patientConcern:'Y'})` contém `"Medicina Estética"` |
| T2.2 | Com `doctorSpecialty: 'Nutrologia'` → prompt contém bloco de nutrologia | contém `"Nutrologia"` e não contém `"medicina estética"` (case-insensitive) |
| T2.3 | Prompt continua exigindo o mesmo JSON schema final | regex testa presença das chaves obrigatórias (`pacienteNome`, `perfilComportamental`, `fases`, etc.) |
| T2.4 | `${patientName}` continua sendo interpolado em todos os scripts esperados | contagem de ocorrências do nome do paciente ≥ N (limite mínimo) |
| T2.5 | Tamanho do prompt não explode | `prompt.length < 50000` (sanity check) |

#### `src/lib/__tests__/performance-analysis-service.test.ts`

Testar **só o trecho de montagem do prompt** (extrair `.replace()` em função pura `buildPerformancePrompt()` para tornar testável):

| # | Caso | Verificação |
|---|------|-------------|
| T3.1 | Replace de `{{specialtyContext}}` quando especialidade fornecida | Prompt resultante contém label da especialidade |
| T3.2 | Replace de `{{specialtyContext}}` com fallback quando vazio | Prompt contém "Medicina Estética" |
| T3.3 | Demais placeholders (`{{doctorName}}`, `{{patientName}}`, `{{outcome}}`, `{{transcript}}`) continuam sendo substituídos | Nenhum `{{...}}` remanescente no output |

### 5.2 Testes de regressão (manuais, antes do deploy)

Cenários que **DEVEM** ter o mesmo comportamento de hoje:

| # | Cenário | Resultado esperado |
|---|---------|-------------------|
| R1 | Médico estético (especialidade="Medicina Estética") gera briefing | Briefing idêntico em conteúdo e estrutura ao gerado hoje |
| R2 | Médico sem especialidade preenchida gera briefing | Fallback para estética — comportamento idêntico ao de hoje |
| R3 | Médico estético analisa consulta (venda perdida) | Análise mantém viés estético, scripts mantêm padrão atual |
| R4 | Briefings antigos salvos no banco abrem normalmente | UI renderiza sem erro (schema inalterado) |
| R5 | Análises de performance antigas abrem normalmente | UI renderiza sem erro |

### 5.3 Testes funcionais (manuais, novos cenários)

| # | Cenário | Resultado esperado |
|---|---------|-------------------|
| F1 | Nutrologista gera briefing para paciente com queixa "obesidade e cansaço" | Briefing fala de **anamnese metabólica**, **plano nutricional**, **suplementação** — NÃO fala em botox, preenchimento, protocolo facial |
| F2 | Nutrologista analisa consulta venda perdida | Análise não recomenda "mostrar fotos antes/depois de procedimentos estéticos"; recomenda comprovação adequada à nutrologia |
| F3 | Ginecologista gera briefing para queixa "TPM severa" | Foco em ciclo hormonal, não em estética facial |
| F4 | Endocrinologista analisa consulta | Tom adaptado, sem recomendar protocolos estéticos |
| F5 | Médico com especialidade "Médico do Esporte" (não no catálogo) → fallback "outra" | Briefing genérico médico, **sem** viés estético |
| F6 | Médico edita especialidade no `SettingsPage` de "Estética" para "Nutrologia" e gera novo briefing | A nova geração reflete nutrologia (validação de pipeline end-to-end) |

### 5.4 Testes de integração (smoke test em staging)

| # | Cenário | Validação |
|---|---------|-----------|
| I1 | `BriefingsPage` → edge function `generate-briefing` com `doctorSpecialty: 'Nutrologia'` | Response 200, JSON parsea, conteúdo coerente com nutrologia |
| I2 | Mesmo cenário sem campo `doctorSpecialty` no body | Response 200, conteúdo fallback estética (retrocompatibilidade) |
| I3 | `AnalysisUploadModal` → `analyzePerformance({doctorSpecialty: 'Ginecologia'})` | Response coerente com ginecologia |
| I4 | `RecordingsPage` → `generateBriefingSpin({doctorSpecialty: 'Dermatologia'})` | Mantém viés estético/dermato (esperado) |

### 5.5 Lint / Typecheck (automático)

```bash
pnpm typecheck   # tsc -b --noEmit — deve passar limpo
pnpm lint        # eslint . — deve passar sem warnings novos
```

### 5.6 Checklist final pré-deploy

- [ ] Todos os testes unitários (5.1) verdes
- [ ] Todos os testes de regressão (5.2) com mesmo comportamento de hoje
- [ ] Todos os testes funcionais (5.3) validados manualmente com 3+ especialidades não-estéticas
- [ ] `pnpm typecheck` limpo
- [ ] `pnpm lint` sem warnings novos
- [ ] Smoke test em staging das 3 surfaces críticas (5.4)
- [ ] Feature flag testada nos dois estados (on/off) se implementada
- [ ] Catálogo de especialidades revisado por médico/cliente (sanity check do conteúdo `promptContext` de cada uma)
- [ ] Comunicação preparada para os médicos clientes

---

## 6. Critérios de aceite

A entrega só é considerada completa quando:

1. **Nutrologista** gera briefing/análise e recebe conteúdo que reflete nutrologia (não estética).
2. **Cliente original (que reclamou)** valida que a nova análise está adequada à sua especialidade.
3. **Médico estético** continua recebendo briefings com mesma qualidade de hoje (nenhuma regressão).
4. **Médico sem especialidade preenchida** continua funcionando (fallback transparente).
5. Logs de erro do Supabase não mostram novos `FunctionsHttpError` nas edge functions afetadas pós-deploy.
6. Suíte de testes unitários (≥12 casos em §5.1) verde no CI.

---

## 7. Riscos & mitigações

| Risco | Probabilidade | Impacto | Mitigação |
|-------|---------------|---------|-----------|
| Médicos com `specialty` em formato livre não casam com nenhum sinônimo → caem em "outra" | Média | Baixo (genérico ainda é melhor que estética forçada) | Logar ocorrências de fallback "outra" para expandir catálogo |
| IA do Gemini ignora o bloco de contexto e continua com viés estético | Baixa | Alto | Reforço no prompt: `IMPORTANTE: NÃO assuma estética` + testes funcionais §5.3 |
| Catálogo inicial não cobre alguma especialidade importante | Média | Baixo | Expansível em PR isolado, sem mudança de schema |
| Edge function deploy falha em produção | Baixa | Alto | Feature flag (§4.1) permite rollback instantâneo. Como segundo backup: `git revert` da edge function (a Supabase preserva a versão anterior) |
| Médico esquece de preencher especialidade e fica reclamando da resposta estética | Média | Baixo | Adicionar banner no `SettingsPage` se `specialty` está vazio + tornar campo obrigatório no onboarding |

---

## 8. Plano de rollback

Se algo der errado pós-deploy:

1. **Cenário 1 (feature flag ativa):** setar `VITE_ENABLE_SPECIALTY_CONTEXT=false` e `ENABLE_SPECIALTY_CONTEXT=false`. Sem rebuild necessário se variáveis vierem de runtime; senão, rebuild rápido do frontend.
2. **Cenário 2 (sem feature flag):**
   - Edge functions: `supabase functions deploy generate-briefing` com a versão anterior do `index.ts` (recuperar do git).
   - Client: `git revert` dos commits + rebuild + deploy.
3. **Dados gerados durante incidente:** não há corrupção possível, pois a mudança só afeta o **conteúdo textual** da resposta da IA, não a estrutura. Briefings/análises gerados continuam abrindo normalmente.

---

## 9. Esforço estimado

| Fase | Esforço |
|------|---------|
| Fase 1 — Fundação + testes unitários | 4–6h |
| Fase 2 — Integração client-side | 2–3h |
| Fase 3 — Edge function `generate-briefing` | 2h |
| Fase 4 — Auditoria + atualização das demais edge functions | 2–4h (depende do uso real) |
| Testes manuais (regressão + funcionais) | 3–4h |
| Comunicação + monitoramento pós-deploy | 1–2h |
| **Total** | **14–21h** (~2–3 dias úteis) |

---

## 10. Itens fora de escopo (próximas iterações)

- Detecção automática da especialidade pela transcrição da consulta (Caminho B do diagnóstico original) — só faz sentido como **complemento** se o médico não preencheu cadastro.
- Sub-especialidades dentro de uma especialidade (ex: "Nutrologia funcional" vs "Nutrologia esportiva") — manter como sinônimo da raiz nesta versão.
- Tradução de especialidades para outras línguas.
- Tabela `specialties` no banco com gestão admin (mover catálogo para DB) — só se o catálogo crescer muito.
- Multi-especialidade (médico que atua em duas) — improvável caso de uso, postergar.

---

*Fim do plano.*
