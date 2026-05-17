# Relatório de Conformidade LGPD+ — Med Briefing 2.0

> **Data:** 2026-05-14
> **Skill aplicada:** `lgpd-plus`
> **Modo:** Auditoria read-only (nenhum código modificado, nenhum commit)
> **Escopo:** Repositório local `Med-Briefing-2.0.0-master` + migrations Supabase
> **Auditor:** Conformidade documental + UX + direitos do titular (Lei 13.709/2018)

---

## 1. Sumário Executivo

### 🚨 Score Geral de Conformidade LGPD: **1,5 / 10**

| Severidade | Quantidade | Status |
|------------|------------|--------|
| 🔴 CRÍTICA | **7** | Multa simples até 2% faturamento, máx R$ 50M (Art. 52, II) |
| 🟠 ALTA | **5** | Advertência + prazo correção (Art. 52, I) |
| 🟡 MÉDIA | **3** | Recomendação ANPD |
| 🟢 BAIXA | 1 | Melhoria sugerida |

### Diagnóstico em uma frase

O Med Briefing 2.0 trata **dados sensíveis de saúde** (gravações de consulta, transcrições, queixas, histórico médico) sem nenhuma das salvaguardas obrigatórias da LGPD: **não há Política de Privacidade publicada**, **não há Termos de Uso**, **não há canal de DPO**, **não há banner de cookies**, **não há fluxo de exportação ou exclusão de conta**, **áudios e transcrições ficam em buckets públicos no Supabase Storage**, **IP é armazenado em texto claro** e **transcrições contendo dados de saúde são enviadas para Google (EUA) sem informar o titular**.

### Recomendação prioritária

**SUSPENDER o uso em produção** com novos cadastros até que pelo menos os itens críticos sejam corrigidos. O sistema atualmente expõe a clínica/médico controlador a multa potencial de até **R$ 50 milhões por infração** (Art. 52, II da LGPD) caso haja vazamento ou denúncia à ANPD.

---

## 2. Escopo Auditado

### 2.1 Stack tecnológica identificada

- **Frontend:** React 18 + Vite 6 + TypeScript + Tailwind CSS + PWA (service worker)
- **Backend/BaaS:** Supabase (PostgreSQL + Auth + Storage + Edge Functions)
- **IA:** Google Gemini 2.5 Flash (análise de transcrições)
- **Transcrição:** Backend customizado em Render.com (`back-end-med.onrender.com`) + Google Speech-to-Text (alternativa)
- **Fontes externas:** Google Fonts + Fontshare.com (preconnect em `index.html:114-118`)
- **URL produção:** `https://e12nel45zlrb.space.minimax.io` (declarada em `README.md:7`)

### 2.2 Dados pessoais coletados

| Categoria | Tabela / Local | Campo | Tipo (LGPD) |
|-----------|----------------|-------|-------------|
| Dados do médico | `profiles` | `full_name`, `email`, `phone`, `specialty`, `clinic_name`, `avatar_url` | Pessoal (Art. 5, I) |
| Dados do paciente | `patients` | `name`, `age`, `phone`, `email`, `gender`, `main_complaint`, `behavioral_profile`, `notes` | Pessoal (Art. 5, I) |
| **Dados sensíveis de saúde** | `patients` | `medical_history` | **Sensível (Art. 5, II + Art. 11)** |
| **Dados sensíveis de saúde** | `recordings` | `audio_url`, `audio_file_path`, `transcription_text` | **Sensível (Art. 11)** |
| **Dados sensíveis** | `saved_analyses`, `performance_analyses`, `briefing_spin` | conteúdo da consulta + IA | **Sensível (Art. 11)** |
| Metadados administrativos | `admin_audit_log` | `ip_address`, `user_agent`, `actor_email`, `target_email`, `payload` | Pessoal (Art. 5, I) |
| Storage de áudio | Bucket `recordings` | Arquivos de áudio (.mp3, .webm, .ogg) | **Sensível (Art. 11)** |

### 2.3 Operadores (3ª partes) identificados

| Operador | Função | Localização do servidor | Risco |
|----------|--------|--------------------------|-------|
| Supabase | Auth, DB, Storage | South America (São Paulo) — projeto `pjbthsrnpytdaivchwqe` | Baixo |
| Google Gemini API | Análise de transcrições | EUA (Google Cloud) | **Alto — transferência internacional** |
| Google Speech-to-Text | Transcrição alternativa | EUA | **Alto — transferência internacional** |
| Backend Render | Transcrição principal | Provavelmente EUA | **Alto — transferência internacional** |
| Google Fonts (`fonts.googleapis.com`) | CDN de fontes | EUA | Médio — captura IP do visitante |
| Fontshare (`api.fontshare.com`) | CDN de fonte Satoshi | EUA (Indian Type Foundry) | Médio — captura IP |

**Sentry, Google Analytics, Hotjar, Mixpanel, Amplitude, PostHog:** ✅ **Não instalados** — verificado em `package.json`.

---

## 3. Resultado dos 8 Pontos Críticos (auditoria FindMySAS)

### 🔴 Ponto 1 — Política de Privacidade existe e é completa?

**Status:** ❌ **NÃO CONFORME**

**Evidência:**
- Procura por `privacy.?policy|política.de.privacidade|PrivacyPolicy` retornou **apenas o README.md** (que menciona "LGPD/GDPR Ready" em `README.md:140-145` mas **sem implementação**).
- Não há rota `/privacy`, `/politica-de-privacidade`, `/lgpd` no router (`src/App.tsx`).
- Não há arquivo de página `PrivacyPolicy.tsx` em `src/pages/`.
- Coleta dados pessoais e sensíveis (saúde) **sem informar** finalidade, base legal, prazo de retenção ou direitos do titular.

**Artigos LGPD violados:** Art. 9 (direito à informação) · Art. 6, VI (transparência)

**Severidade:** 🔴 **CRÍTICA**

**Recomendação:**
1. Criar página `/politica-de-privacidade` com seções obrigatórias: finalidade, base legal (Art. 7), dados coletados, prazo de retenção, direitos do titular, transferências a terceiros (Google, Render), canal DPO.
2. Adicionar link no footer e no signup.
3. Aceite explícito no cadastro (checkbox obrigatório, não pré-marcado).

---

### 🔴 Ponto 2 — Cookies analíticos/marketing carregam ANTES do opt-in?

**Status:** ⚠️ **PARCIAL — sem analytics, mas Google Fonts carrega antes de qualquer consentimento**

**Evidência:**
- `index.html:110-118`: `preconnect` e `<link rel="stylesheet">` para `fonts.googleapis.com`, `fonts.gstatic.com` e `api.fontshare.com` **carregam imediatamente** ao abrir o site.
- **Não há banner de cookies** em nenhum arquivo (`grep` retornou zero matches para `CookieBanner|cookie.*consent|cookie.*opt`).
- Google Fonts é um vetor conhecido de transferência internacional de IP (a Justiça alemã condenou um site por isso em 2022). Mesmo sem GA/GTM, este já é um problema.

**Artigos LGPD violados:** Art. 7, I (consentimento prévio) · Art. 8, §3 (consentimento prévio) · Art. 33 (transferência internacional)

**Severidade:** 🔴 **CRÍTICA**

**Recomendação:**
1. Implementar banner de cookies opt-in (default OFF para fontes externas).
2. Alternativa: **self-host das fontes** (Satoshi e DM Mono) — elimina o problema na origem.
3. Documentar todos os cookies/localStorage usados.

---

### 🔴 Ponto 3 — Endereço IP e User-Agent são armazenados em texto claro?

**Status:** ❌ **NÃO CONFORME** — armazenamento em texto claro confirmado

**Evidência (citação literal):**
- `supabase/migrations/20260513000000_admin_panel_schema.sql:51-52`:
  ```sql
  ip_address     INET,
  user_agent     TEXT,
  ```
- `supabase/functions/_shared/admin-guard.ts:85-96` extrai IP de `x-forwarded-for` e armazena **sem hash, sem anonimização, sem truncamento**.
- `supabase/functions/_shared/admin-guard.ts:112-113` faz `INSERT` direto:
  ```ts
  ip_address: ctx.ip,
  user_agent: ctx.userAgent,
  ```
- `pgcrypto` está habilitado (`linha 6 do schema`), mas **não usado**.
- **Não há retenção definida**: `grep` por `retention|DELETE.*WHERE.*created_at|expire` em `supabase/migrations/` retornou zero matches.

**Artigos LGPD violados:** Art. 46 (segurança) · Art. 6, VII (segurança) · Art. 16 (eliminação após fim do tratamento)

**Severidade:** 🔴 **CRÍTICA**

**Recomendação:**
1. Aplicar hash SHA-256 nos IPs ao armazenar (`digest(ip, 'sha256')`), ou anonimizar com truncamento (`192.168.1.X` → `192.168.1.0/24`).
2. Definir TTL de retenção (ex: 90 dias) com job cron de `DELETE FROM admin_audit_log WHERE created_at < NOW() - INTERVAL '90 days'`.
3. Documentar essa retenção na Política de Privacidade.

---

### 🔴 Ponto 4 — Dados enviados a terceiros (Sentry, GA, etc.) com PII?

**Status:** ❌ **NÃO CONFORME — situação grave, mas diferente do FindMySAS**

**Evidência:**
- ✅ **Sentry não está instalado** (verificado em `package.json`).
- ✅ **Google Analytics, GTM, Hotjar, Mixpanel, Amplitude, PostHog não estão instalados.**
- ❌ **PORÉM, dados sensíveis de saúde são enviados a terceiros nos EUA sem consentimento específico:**
  - **Google Gemini API** recebe transcrições inteiras de consultas (conteúdo médico) — `src/lib/briefing-spin-service.ts`, `src/lib/performance-analysis-service.ts`, edge function `generate-briefing`
  - **Backend Render** (`back-end-med.onrender.com`) recebe áudios das consultas para transcrição — `.env.example:25`
  - **Google Speech-to-Text** (alternativa) recebe áudios — `.env.example:40`
  - **Google Fonts / Fontshare** recebem IP do navegador a cada page load — `index.html:114-118`
- Nenhuma dessas transferências é informada ao titular.
- Não há DPA (Data Processing Agreement) documentado em nenhum lugar.

**Artigos LGPD violados:** Art. 7 (base legal) · Art. 11 (consentimento específico para dados sensíveis) · Art. 33 (transferência internacional) · Art. 39 (operador)

**Severidade:** 🔴 **CRÍTICA**

**Recomendação:**
1. Obter consentimento específico e destacado (Art. 11, §1) ao cadastrar paciente E ao gravar consulta. Checkbox separado: *"Autorizo o uso de IA (Google Gemini) para análise das transcrições, ciente de que o conteúdo será processado em servidores nos EUA."*
2. Assinar DPA com Google Cloud (Gemini, Speech-to-Text) — disponível em https://cloud.google.com/terms/data-processing-addendum
3. Documentar todas as transferências internacionais na Política de Privacidade (Art. 33, VI).
4. Considerar self-host das fontes para eliminar o problema do Google Fonts.

---

### 🟠 Ponto 5 — Termos de Uso publicados?

**Status:** ❌ **NÃO CONFORME**

**Evidência:**
- `grep` por `terms.?(of.?service|of.?use)|termos.?de.?uso|TermsOfService` retornou **zero matches** em todo o projeto.
- Não há rota `/terms`, `/termos-de-uso` em `src/App.tsx`.
- Não há checkbox de aceite no signup.

**Artigos LGPD violados:** Art. 8 (consentimento informado) + violação do Código de Defesa do Consumidor (CDC)

**Severidade:** 🟠 **ALTA**

**Recomendação:**
1. Criar `/termos-de-uso` cobrindo: serviço oferecido, responsabilidades do controlador e do médico-cliente, limitações de uso, condições de cancelamento, foro.
2. Checkbox obrigatório no signup: *"Li e aceito os Termos de Uso e a Política de Privacidade"*.

---

### 🟠 Ponto 6 — Usuário consegue exportar e excluir seus dados (Art. 18)?

**Status:** ❌ **NÃO CONFORME**

**Evidência:**
- `grep` por `export.{0,10}data|delete.{0,10}account|account.{0,10}deletion` no `src/` retornou resultados **apenas em arquivos não relacionados** (PDF export, image upload, etc.).
- Tipos em `src/lib/types.ts:54-61` definem `AuditAction` como: `'create_user' | 'update_profile' | 'reset_password' | 'deactivate_user' | 'activate_user' | 'promote_to_admin' | 'demote_from_admin'` — **note que "deactivate" não é "delete"**.
- Não há endpoint/UI para o titular:
  - Exportar seus dados (Art. 18, V — portabilidade)
  - Excluir conta com cascade (Art. 18, VI — eliminação)
  - Solicitar anonimização (Art. 18, IV)
  - Confirmar existência de tratamento (Art. 18, I)
- Existe `ON DELETE CASCADE` em alguns FKs (ex: `recordings → auth.users`), mas **sem UI/endpoint para acionar**.

**Artigos LGPD violados:** Art. 18, I, II, III, IV, V, VI · Art. 19 (prazo de 15 dias)

**Severidade:** 🟠 **ALTA**

**Recomendação:**
1. Criar página `/configuracoes/privacidade` com:
   - **Exportar dados** → endpoint que gera JSON/ZIP com todos dados do titular (profiles, patients, recordings, analyses)
   - **Excluir minha conta** → edge function que faz cascade delete via service_role, com confirmação por senha
2. Documentar prazo de atendimento (Art. 19: até 15 dias).
3. Auditar o cascade delete para garantir que `recordings` no Storage também sejam apagados.

---

### 🟠 Ponto 7 — Canal de contato com DPO (Encarregado) está disponível?

**Status:** ❌ **NÃO CONFORME**

**Evidência:**
- `grep` por `dpo|encarregado|data.protection.officer` retornou **zero matches** em todo o projeto (incluindo HTML, MD, código).
- Não há email institucional, formulário ou referência ao DPO em footer, política de privacidade (ausente) ou em qualquer página.

**Artigos LGPD violados:** Art. 41 (encarregado) · Art. 41, §1 (publicidade)

**Severidade:** 🟠 **ALTA**

**Recomendação:**
1. Designar formalmente um Encarregado (pode ser interno ou DPO terceirizado).
2. Publicar nome e email do DPO na Política de Privacidade e no footer.
3. Sugestão de email padrão: `dpo@medbriefing.com.br` ou `privacidade@medbriefing.com.br`.

---

### 🟡 Ponto 8 — Cookies de longa duração (>30 dias) sem aviso?

**Status:** ⚠️ **PARCIAL — não verificável estaticamente**

**Evidência:**
- `localStorage`/`sessionStorage` usado em 5 arquivos (16 ocorrências):
  - `src/contexts/ThemeContext.tsx` (preferência de tema)
  - `src/hooks/useAnalysisManager.ts`
  - `src/pages/RelacionamentoPage.tsx`
  - `src/lib/relacionamento-service.ts`
  - `src/lib/briefing-spin-service.ts` (cache de JSON com erro de IA)
- **Service Worker registrado** em `index.html:155-216` com escopo `/` — pode armazenar dados em cache indefinidamente.
- **Não há cookies HTTP** sendo definidos pelo código (sem `document.cookie =`).
- Supabase Auth define JWT em `localStorage` com refresh token (longa duração) — comportamento padrão do SDK.

**Artigos LGPD violados:** Art. 9 (transparência) · Art. 8, §4 (informações sobre cookies)

**Severidade:** 🟡 **MÉDIA** (depende do que está no service worker em runtime)

**Recomendação:**
1. Documentar em DevTools (Application → Storage) todos os cookies/localStorage usados em produção e listar na Política de Privacidade.
2. Configurar o service worker para limpar cache antigo periodicamente.
3. Avisar usuário sobre persistência do refresh token Supabase ("Manter conectado").

---

## 4. Cobertura Adicional (LGPD completa)

### 🔴 4.1 Bases legais documentadas (Art. 7) — NÃO CONFORME

Não há documentação de qual base legal sustenta o tratamento de cada categoria de dado. **Tratamento de dados sensíveis sem consentimento específico é ilegal (Art. 11)**.

**Severidade:** 🔴 CRÍTICA

---

### 🔴 4.2 Dados sensíveis (Art. 11) — NÃO CONFORME

Confirmado tratamento de dados sensíveis de saúde:
- `patients.medical_history` (texto livre)
- `recordings.transcription_text` (transcrição da consulta, contendo queixas, sintomas, histórico)
- `recordings.audio_*` (gravação do áudio)
- `saved_analyses`, `performance_analyses` (resultados de IA sobre a consulta)

**Storage com acesso PÚBLICO declarado:**
- `supabase/migrations/20250109_update_recordings_table.sql:66-67`:
  ```
  -- 2. Create bucket named 'recordings' with public access
  -- 3. Create bucket named 'transcriptions' with public access
  ```

⚠️ Se essas instruções foram seguidas em produção, **qualquer pessoa com a URL pode acessar áudios de consulta médica**. Isso é violação CRÍTICA de Art. 11 + Art. 46.

**Severidade:** 🔴 **CRÍTICA**

**Recomendação imediata:**
1. **VERIFICAR EM PRODUÇÃO** se os buckets `recordings` e `transcriptions` estão como `public: true` no Supabase Dashboard → Storage. Se sim, mudar para `public: false` IMEDIATAMENTE.
2. Migrar acesso a áudios para signed URLs com TTL curto (15 min).
3. Aplicar RLS policies no Storage para que cada usuário acesse apenas seus arquivos.

---

### 🟡 4.3 Crianças/adolescentes (Art. 14) — NÃO VERIFICADO

A tabela `patients` tem campo `age INTEGER` sem validação mínima. Se houver pacientes menores de 18 (especialmente menores de 12), é obrigatório consentimento específico de pelo menos um dos pais (Art. 14, §1).

**Severidade:** 🟡 MÉDIA — depende do público real

**Recomendação:** validar age no cadastro de paciente; se < 18, exigir confirmação que há consentimento dos responsáveis.

---

### 🟠 4.4 Transferência internacional (Art. 33) — NÃO CONFORME

Confirmadas transferências para EUA (Google Gemini, Google Speech, possivelmente Render). Sem informar usuário. Sem DPA visível. Sem base do Art. 33.

**Severidade:** 🟠 ALTA

---

### 🟡 4.5 Comunicação de incidente (Art. 48) — NÃO PREPARADO

Não há documentação de procedimento de incidente, contatos de emergência, ou plano de resposta. Em caso de vazamento, o controlador tem que notificar ANPD e titulares em prazo razoável.

**Severidade:** 🟡 MÉDIA

**Recomendação:** criar runbook interno de resposta a incidente (notificar ANPD, notificar titulares, conter vazamento).

---

## 5. Plano de Remediação Priorizado

| # | Prioridade | Ação | Esforço | Severidade |
|---|------------|------|---------|------------|
| 1 | 🔥 IMEDIATA | **Verificar se buckets `recordings` e `transcriptions` estão públicos em produção e fechá-los se sim** | 5min | 🔴 |
| 2 | 🔥 IMEDIATA | Aplicar RLS no Storage de áudios + signed URLs com TTL | 2h | 🔴 |
| 3 | 🔥 IMEDIATA | Hash/anonimização de `ip_address` em `admin_audit_log` | 1h | 🔴 |
| 4 | Alta | Política de Privacidade (página + link no footer + aceite no signup) | 4h | 🔴 |
| 5 | Alta | Termos de Uso (página + checkbox no signup) | 3h | 🟠 |
| 6 | Alta | Banner de cookies com opt-in OU self-host das fontes | 4h | 🔴 |
| 7 | Alta | Designar DPO + email institucional + publicar no rodapé/política | 1h+ admin | 🟠 |
| 8 | Alta | Consentimento específico para dados sensíveis (gravação de áudio, IA) | 6h | 🔴 |
| 9 | Alta | Página `/configuracoes/privacidade` com exportar e excluir conta (cascade) | 8h | 🟠 |
| 10 | Média | Retenção automática de `admin_audit_log` (DELETE > 90 dias) | 1h | 🔴 |
| 11 | Média | Informar transferência internacional na Política de Privacidade | 1h | 🟠 |
| 12 | Média | Validar age em `patients` + tratamento de crianças (Art. 14) | 2h | 🟡 |
| 13 | Média | Runbook de resposta a incidente (Art. 48) | 4h | 🟡 |
| 14 | Baixa | Documentar todos cookies/localStorage em produção | 2h | 🟡 |
| **TOTAL estimado** | | | **~40-50h (~1 semana de dev)** | |

---

## 6. Riscos Financeiros

### 6.1 Multa LGPD potencial (Art. 52)

| Cenário | Sanção aplicável | Valor estimado |
|---------|------------------|----------------|
| Vazamento dos áudios via bucket público | Multa simples Art. 52, II | Até **2% do faturamento** anual, máx **R$ 50 milhões por infração** |
| Denúncia de paciente à ANPD por falta de Política | Advertência (Art. 52, I) + multa se reincidente | R$ 50k–R$ 5M (clínica média) |
| Auditoria espontânea da ANPD | Multa diária Art. 52, III | Até **R$ 50 milhões/dia** até regularização |
| Ação judicial coletiva (vazamento) | Indenização individual + coletiva | R$ 2k–R$ 50k por paciente × N pacientes |

### 6.2 Custo de adequação vs. custo de não adequação

| Item | Custo |
|------|-------|
| Implementar todos os 14 pontos da §5 | ~**R$ 8.000–R$ 25.000** (40-50h de dev + consultoria jurídica LGPD) |
| Multa mínima por vazamento + custo de incidente | ~**R$ 60.000–R$ 500.000** (clínica pequena/média) |
| Pior cenário (multa máxima + ação coletiva) | **R$ 1M+** |

**Custo de adequação é 10–50× menor que o custo de não-adequação.**

---

## 7. Recomendação Final

### 🚨 Ação imediata (próximas 24h)

1. **Acessar Supabase Dashboard** do projeto Med Briefing (`pjbthsrnpytdaivchwqe`) → Storage → verificar se os buckets `recordings` e `transcriptions` estão como `public`. Se sim, mudar para `private` agora.
2. **Habilitar RLS no Storage** para esses dois buckets.
3. **Suspender novos cadastros** até que pelo menos os itens 1-3 da §5 sejam corrigidos.

### Próximas 2 semanas

4. Criar Política de Privacidade + Termos de Uso (1 dia).
5. Implementar banner de cookies opt-in (ou self-host das fontes — mais simples).
6. Implementar exportação + exclusão de conta (Art. 18) — 2-3 dias.
7. Designar DPO interno + publicar contato.

### Próximo mês

8. Self-host das fontes Satoshi/DM Mono.
9. Hash/anonimização de IPs em audit log.
10. Implementar consentimento específico Art. 11 antes de gravar áudio.
11. Assinar DPA com Google Cloud.
12. Documentar transferências internacionais.

### 📊 Score esperado após adequação completa: **8,5 / 10**

(deduções residuais: dependência de Google Cloud para IA é um risco intrínseco mesmo com DPA + consentimento)

---

## Apêndice A — Evidências por arquivo

| Pergunta | Arquivo + linha | Resultado |
|----------|-----------------|-----------|
| Tem política de privacidade? | `src/pages/*` | ❌ Nenhum arquivo encontrado |
| Tem termos de uso? | `src/pages/*`, `src/App.tsx` | ❌ Nenhuma rota |
| Tem DPO? | (busca global) | ❌ Zero menções |
| Tem banner de cookies? | `src/components/*` | ❌ Nenhum componente |
| Sentry instalado? | `package.json` | ✅ Não instalado |
| GA/GTM/Hotjar instalados? | `package.json` | ✅ Não instalados |
| IP armazenado em claro? | `supabase/migrations/20260513000000_admin_panel_schema.sql:51` | ❌ `ip_address INET` |
| User-Agent em claro? | `supabase/migrations/20260513000000_admin_panel_schema.sql:52` | ❌ `user_agent TEXT` |
| Hash de IP aplicado? | `supabase/functions/_shared/admin-guard.ts:85-96` | ❌ IP cru no INSERT (linhas 112-113) |
| Retenção de audit log? | `supabase/migrations/` | ❌ Nenhuma policy de DELETE |
| Storage de áudio público? | `supabase/migrations/20250109_update_recordings_table.sql:66-67` | ❌ Declarado `public access` |
| OAuth Google/FB? | `src/` | ✅ Não há OAuth (só email/senha Supabase) |
| Exportação de dados? | `src/` | ❌ Não implementada |
| Exclusão de conta? | `src/` | ❌ Não implementada |
| Consentimento para áudio? | `src/components/AudioUploadTest.tsx`, `src/pages/RecordingsPage.tsx` | ❌ Não há fluxo de consentimento específico |
| Google Fonts carrega sem consent? | `index.html:114-118` | ❌ Carrega imediatamente |
| Service Worker registrado? | `index.html:155-216` | ⚠️ Sim, com escopo `/` |

---

## Apêndice B — Glossário rápido

- **Controlador (Art. 5, VI):** a clínica/empresa Med Briefing (toma decisões sobre tratamento)
- **Operador (Art. 5, VII):** Google (Gemini, Fonts, Speech), Render, Supabase (executam tratamento em nome do controlador)
- **Titular (Art. 5, V):** o paciente do médico-cliente (e o próprio médico, em parte)
- **Encarregado / DPO (Art. 5, VIII + Art. 41):** pessoa indicada para ser canal entre controlador, titulares e ANPD
- **ANPD:** Autoridade Nacional de Proteção de Dados (regulador)

---

## Apêndice C — Comandos usados na auditoria (reproduzibilidade)

```bash
# 1. Busca de políticas e termos
grep -ri "privacy.?policy|política.de.privacidade|PrivacyPolicy" .
grep -ri "terms.?(of.?service|of.?use)|termos.?de.?uso" .
grep -ri "\bdpo\b|encarregado.de.dados|data.protection.officer" .

# 2. Banner de cookies
grep -ri "cookie.{0,20}(consent|banner|opt)|CookieBanner|CookieConsent" .

# 3. Scripts de terceiros
grep -ri "google-?analytics|gtag|sentry|hotjar|mixpanel|amplitude|posthog" .

# 4. IP e User-Agent
grep -ri "ip_address|user_agent|x-forwarded-for" supabase/

# 5. Direitos do titular
grep -ri "export.{0,10}data|delete.{0,10}account|cascade.delete" src/

# 6. OAuth
grep -ri "signInWithOAuth|provider.*(google|facebook|github)" src/

# 7. Storage público
grep -i "public access\|public bucket" supabase/migrations/*.sql
```

---

*Relatório gerado automaticamente pela skill `lgpd-plus` (`~/.claude/skills/lgpd-plus/`).*
*Nenhum código fonte foi modificado. Nenhum commit foi realizado.*
*Próximo passo: revisar com equipe jurídica antes de implementar mudanças.*
