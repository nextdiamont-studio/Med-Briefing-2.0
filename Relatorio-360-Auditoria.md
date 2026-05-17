# Relatório 360° — Auditoria Med-Briefing 2.0.0

**Data:** 2026-05-15
**Escopo:** Análise completa de segurança, bugs, performance e backend
**Aplicação:** Med-Briefing (React 18 + Vite + Supabase + Gemini AI + Python FastAPI)
**Natureza dos dados tratados:** Áudio de consultas médicas, transcrições, identificação de pacientes (PHI/dados sensíveis sob LGPD)

---

## Sumário Executivo

A aplicação Med-Briefing apresenta **funcionalidade complexa e arquitetura ambiciosa**, mas a auditoria identificou **risco crítico de conformidade LGPD** e **vetores de exposição de dados sensíveis de saúde**. Foram catalogados **62 achados**, sendo:

| Categoria | Críticas | Altas | Médias | Baixas | Total |
|-----------|---------|-------|--------|--------|-------|
| Segurança / LGPD | 4 | 3 | 5 | 2 | 14 |
| Bugs React / Lógica | 3 | 7 | 5 | 2 | 17 |
| Performance | 0 | 4 | 6 | 2 | 12 |
| Backend / Dados / IA | 5 | 6 | 5 | 3 | 19 |
| **TOTAL** | **12** | **20** | **21** | **9** | **62** |

### Top 5 Riscos que exigem ação imediata

1. **Credenciais expostas no `.env` versionado** — chaves Gemini, Supabase anon e URL do backend de transcrição visíveis no repositório.
2. **Storage do Supabase com leitura pública** — áudios e transcrições de consultas médicas baixáveis sem autenticação por quem souber a URL.
3. **Edge Functions de IA sem autenticação** — `generate-briefing`, `analyze-consultation` etc. podem ser invocadas por qualquer pessoa, queimando quota Gemini.
4. **PHI em `localStorage`/`sessionStorage`** — áudios em Base64, transcrições e nomes de pacientes em storage do navegador, violando LGPD e vulneráveis a XSS.
5. **Inexistência de fluxo LGPD** — sem banner de cookies, política de privacidade, termos, mecanismo de exclusão/portabilidade de dados (Art. 18).

---

## 1. Segurança & LGPD

### 1.1 CRÍTICAS

#### S-CRIT-01 · Credenciais expostas no `.env` versionado
- **Arquivo:** `.env` (raiz do projeto)
- **Descrição:** Arquivo `.env` comitado contendo `VITE_SUPABASE_ANON_KEY`, `VITE_GEMINI_API_KEY` (AIzaSyA…) e `VITE_TRANSCRIPTION_BACKEND_URL`. Chaves Gemini com cota cobrada podem ser abusadas; anon key permite operações limitadas a RLS, mas se houver policies fracas, expõe dados.
- **Ação:** **Revogar imediatamente** as chaves no Google Cloud Console e Supabase Dashboard. Adicionar `.env` ao `.gitignore`, manter apenas `.env.example`. Rebase histórico para remover commits passados (`git filter-repo`), pois mesmo apagando agora a chave permanece em commits antigos.

#### S-CRIT-02 · Storage policies permitem leitura pública de áudios/transcrições
- **Arquivo:** `database/SETUP_STORAGE_POLICIES.sql:31` e `:47`
- **Descrição:** Buckets `recordings` e `transcriptions` com policy `USING (bucket_id = 'recordings')` sem condição de ownership. URLs públicas permitem download externo de consultas médicas.
- **Ação:** Trocar para `USING (auth.uid()::text = (storage.foldername(name))[1])`. Auditar buckets existentes para verificar se há registros já indexados.

#### S-CRIT-03 · CORS permissivo no backend Python de produção
- **Arquivo:** `backend-transcription/main.py:45-60`
- **Descrição:** `allow_origins=["*"]` em produção. Habilita CSRF, scraping e replay de requisições do endpoint de transcrição.
- **Ação:** Restringir a `https://med-briefing.vercel.app` (e domínios oficiais). Implementar header `Origin` validation.

#### S-CRIT-04 · PHI armazenado em `localStorage`/`sessionStorage`
- **Arquivo:** `src/hooks/useAnalysisManager.ts:94, 747-748`
- **Descrição:** Áudios em Base64 (`med-briefing-recordings-v2`) e transcrições + nomes de pacientes em `sessionStorage` sem criptografia. Viola LGPD (Art. 6 e 46) e fica exposto a qualquer XSS bem-sucedido.
- **Ação:** Mover áudios para IndexedDB (já existe `audio-chunk-storage.ts`), nunca persistir Base64; manter apenas referência (`storage_path`).

### 1.2 ALTAS

#### S-ALTA-01 · Logs com dados sensíveis em produção
- **Arquivo:** `src/lib/storage-service.ts:263-266`
- **Descrição:** `console.log` com `userId`, `recordingName`, `file size/type` em produção. Em caso de coleta por Sentry, logs ficam externalizados.
- **Ação:** Implementar logger condicional `if (import.meta.env.DEV)`. Configurar `terserOptions.compress.drop_console = true` em `vite.config.ts`.

#### S-ALTA-02 · Edge function `transcribe-recording` não valida ownership
- **Arquivo:** `supabase/functions/transcribe-recording/index.ts:75-77`
- **Descrição:** Usa `SUPABASE_SERVICE_ROLE_KEY` sem validar se o `user_id` na gravação corresponde ao JWT do chamador. Um usuário autenticado pode transcrever áudios alheios.
- **Ação:** Decodificar JWT do `Authorization` header; comparar `user.id` com `recording.user_id` antes de prosseguir.

#### S-ALTA-03 · Upload de imagem aceita 100GB sem MIME server-side
- **Arquivo:** `src/components/ProfileImageUpload.tsx:22-23`
- **Descrição:** Limite cliente em 100GB; validação MIME apenas no front-end (trivialmente contornável). Storage do Supabase aceita o arquivo.
- **Ação:** Reduzir para 5-10MB. Implementar edge function intermediária ou trigger SQL que valide MIME via `octet_stream` real e rejeite executáveis disfarçados.

### 1.3 MÉDIAS

#### S-MED-01 · Ausência total de fluxo LGPD
- **Descrição:** Sem página de Política de Privacidade, Termos de Uso, banner de consentimento de cookies (opt-in prévio), canal DPO, mecanismo do Art. 18 (acesso, exportação, eliminação). Aplicação trata dados sensíveis de saúde sem base legal documentada.
- **Ação:** Implementar (já há `Plano-Remediacao-LGPD.md` e `Relatorio-LGPD-Plus-Med-Briefing.md` no repo — executar plano).

#### S-MED-02 · Sem CSP em `vercel.json`
- **Arquivo:** `vercel.json`
- **Descrição:** Headers de segurança ausentes (`Content-Security-Policy`, `X-Frame-Options`, `Strict-Transport-Security`). Facilita XSS, clickjacking.
- **Ação:** Adicionar bloco `headers` com CSP restritiva (`script-src 'self' 'sha256-…'`), `frame-ancestors 'none'`, `HSTS`.

#### S-MED-03 · `normalizeAudioMimeType` faz fallback silencioso
- **Arquivo:** `src/lib/storage-service.ts:48-78` (e :193-195)
- **Descrição:** MIME desconhecido é convertido para `audio/webm` em vez de rejeitado.
- **Ação:** Whitelist estrita; rejeitar com erro claro.

#### S-MED-04 · `AdminRoute` confia em estado client-side
- **Arquivo:** `src/components/admin/AdminRoute.tsx`
- **Descrição:** Verifica `profile.is_active` no cliente. Edge functions admin validam corretamente, mas se algum endpoint protegido faltar `requireAdmin`, a falha de proteção UI dá falsa sensação de segurança.
- **Ação:** Auditar todas funções `admin-*` e garantir `requireAdmin()` server-side. CSP em vercel.json reduz risco de XSS bypassar o gate de UI.

#### S-MED-05 · Validação de env vars ausente em build
- **Descrição:** Build não falha se `VITE_GEMINI_API_KEY` estiver vazia; falha apenas em runtime.
- **Ação:** Adicionar Zod schema em `vite.config.ts` para validar `process.env` antes do build.

### 1.4 BAIXAS

#### S-BAIX-01 · URL do áudio logada parcialmente
- **Arquivo:** `backend-transcription/main.py:101-130`
- **Descrição:** Log de 100 caracteres da URL pode expor tokens query-string.
- **Ação:** Logar apenas hash SHA-256 dos primeiros bytes da URL.

#### S-BAIX-02 · `localStorage` sem namespacing forte
- **Arquivo:** `src/contexts/ThemeContext.tsx:25`
- **Descrição:** Chaves curtas podem colidir com outras apps no mesmo domínio.
- **Ação:** Prefixar com `medbriefing:` consistentemente.

---

## 2. Bugs React / Lógica

### 2.1 CRÍTICOS

#### B-CRIT-01 · `useEffect` com closure stale em `useAnalysisManager`
- **Arquivo:** `src/hooks/useAnalysisManager.ts:143-145`
- **Descrição:** `loadAllRecordings` lê `state.savedRecordings` mas o effect tem deps `[user]` — alterações de estado não disparam reload, gerando inconsistência entre UI e fonte de dados.
- **Ação:** Refatorar `loadAllRecordings` para receber estado por parâmetro ou usar `useRef`. Habilitar `react-hooks/exhaustive-deps` no ESLint.

#### B-CRIT-02 · Race condition no timer de gravação
- **Arquivo:** `src/hooks/useScalableRecorder.ts:459-464`
- **Descrição:** `setInterval` lê `isPaused` via closure stale; ao pausar, o timer pode continuar incrementando.
- **Ação:** Mover `isPaused` para `useRef` e ler ref dentro do callback do interval.

#### B-CRIT-03 · `stopRecording` disparado em paralelo (manual + auto)
- **Arquivo:** `src/components/AudioRecorder.tsx:75`
- **Descrição:** `useEffect` que monitora `recordingTime >= MAX_DURATION` pode disparar `stopRecording()` simultaneamente com clique do usuário, causando double-stop e estado corrompido.
- **Ação:** Guard com `isStoppingRef` para garantir execução única.

### 2.2 ALTAS

#### B-ALTA-01 · Memory leak de event listener em background recording
- **Arquivo:** `src/hooks/useBackgroundRecording.ts:318, 367, 384-387`
- **Descrição:** Listener `visibilitychange` pode ficar órfão se a aba mudar de visibilidade entre `stopBackgroundProtection()` e a desmontagem.
- **Ação:** Usar `AbortController` único cuja `signal` é passada para todo `addEventListener` e abortado no cleanup.

#### B-ALTA-02 · Falhas de sync silenciadas
- **Arquivo:** `src/hooks/useAnalysisManager.ts:705-716`
- **Descrição:** `.catch(err => console.error(...))` sem propagação para UI; usuário pensa que salvou.
- **Ação:** Propagar erro para `state.error` e mostrar toast com retry.

#### B-ALTA-03 · `loadRecordings` sem AbortController
- **Arquivo:** `src/pages/RecordingsPage.tsx:76-80, 124-141`
- **Descrição:** Troca rápida de página causa `setState` em componente desmontado e warning React. `fetch(audio_url)` sem timeout.
- **Ação:** `AbortController` no `useEffect`, timeout de 30s no fetch.

#### B-ALTA-04 · Sync em paralelo sem limite
- **Arquivo:** `src/hooks/useAnalysisManager.ts:233-241`
- **Descrição:** N uploads simultâneos esgotam banda e quota Supabase.
- **Ação:** Implementar fila com `p-limit(3)` ou worker pool.

#### B-ALTA-05 · `useAuth` sem deps corretas
- **Arquivo:** `src/hooks/useAuth.ts:31`
- **Descrição:** Deps vazias com `loadProfile` interno; potencial stale closure se o hook for usado em contextos longos.
- **Ação:** Mover `loadProfile` para fora do hook ou usar `useCallback`.

#### B-ALTA-06 · `AdminRoute` sem null-safety em `profile`
- **Arquivo:** `src/components/admin/AdminRoute.tsx:24`
- **Descrição:** Acessa `profile.is_active` sem checar `profile == null`. Em corrida (logado mas perfil ainda carregando), pode crashar.
- **Ação:** `profile?.is_active === false`.

#### B-ALTA-07 · Flush de chunks sem lock
- **Arquivo:** `src/hooks/useScalableRecorder.ts:467-471, 336`
- **Descrição:** Flush concorrente pode perder chunks ou zerar `chunksRef.current` antes do IndexedDB confirmar gravação.
- **Ação:** Implementar lock simples (`isFlushingRef`) ou usar fila com `serialize-promises`.

### 2.3 MÉDIAS

#### B-MED-01 · Progresso de upload simulado
- **Arquivo:** `src/components/AudioRecorder.tsx:132-135`
- **Descrição:** `Math.min(prev + 10, 90)` finge progresso.
- **Ação:** Usar `XMLHttpRequest.upload.onprogress` ou removerz a barra (preferível esconder do que mentir).

#### B-MED-02 · Audio silencioso iOS sem retry/notificação
- **Arquivo:** `src/hooks/useBackgroundRecording.ts:95-99`
- **Descrição:** `.catch(() => {})` silencia falha de wake lock por áudio silencioso; proteção de background falha sem usuário saber.
- **Ação:** Contador de falhas; toast após 3 tentativas.

#### B-MED-03 · Zustand sem persistência cross-tab
- **Arquivo:** `src/lib/store.ts`
- **Descrição:** Duas abas têm estados isolados; UX confusa em uploads/análises longas.
- **Ação:** Usar middleware `persist` do Zustand (com cuidado: sem dados sensíveis em localStorage).

#### B-MED-04 · IndexedDB quota não tratado
- **Arquivo:** `src/hooks/useScalableRecorder.ts:312-317, 343`
- **Descrição:** `QuotaExceededError` apenas logado; chunks ficam em RAM indefinidamente.
- **Ação:** Catch específico → liberar chunks antigos ou pausar gravação com aviso.

#### B-MED-05 · Conditional rendering com falsy ambíguo
- **Descrição:** Padrão `{count && <Component/>}` espalhado renderiza `0` quando count é `0`.
- **Ação:** Padronizar `{count > 0 && …}` ou `{!!count && …}`.

### 2.4 BAIXAS

#### B-BAIX-01 · `deleteFileFromGemini` silenciado
- **Arquivo:** `src/hooks/useAnalysisManager.ts:673`
- **Descrição:** `.catch(() => {})` deixa arquivos órfãos no Gemini.
- **Ação:** Logar e implementar job de limpeza assíncrona.

#### B-BAIX-02 · Comentário WAV vs WebM desatualizado
- **Arquivo:** `src/components/AudioRecorder.tsx:433`
- **Ação:** Atualizar para "WebM/Opus".

---

## 3. Performance & Otimização

### 3.1 ALTAS

#### P-ALTA-01 · Sem code-splitting de rotas
- **Arquivo:** `src/App.tsx`
- **Descrição:** 10+ páginas importadas síncronas; bundle inicial inflado.
- **Ganho:** ~200–300 KB no bundle inicial.
- **Ação:** `const DashboardPage = lazy(() => import('./pages/DashboardPage'))` + `<Suspense>`.

#### P-ALTA-02 · Queries `select('*')`
- **Arquivos:** `src/lib/recordings-service.ts:26-27`, `admin-service.ts:49`, `dashboard-service.ts`
- **Descrição:** Trazem `transcription_text` e JSON `analysis_data` em listagens onde só metadata é exibida.
- **Ganho:** 40–60% no payload de listas.
- **Ação:** `select('id, name, duration_seconds, status, created_at')` por contexto.

#### P-ALTA-03 · `AnalysesPage` sem paginação nem memoização
- **Arquivo:** `src/pages/AnalysesPage.tsx:28-75`
- **Descrição:** 20+ `useState`, sem `useMemo` para `filteredAnalyses`. `getAllTicketValues` carrega tudo.
- **Ganho:** Evita 5-10 re-renders por filtro; renderização viável >100 itens.
- **Ação:** `useMemo` em derivados; paginar via `range()`; `react-window` se >500.

#### P-ALTA-04 · DashboardPage refaz 10+ queries por filtro
- **Arquivo:** `src/pages/DashboardPage.tsx:38-56`
- **Descrição:** Sem React Query / cache. Filtros disparam cascata.
- **Ganho:** 3-5s economizados em filtros rápidos.
- **Ação:** Wrappar em `useQuery` com `queryKey: ['dashboard', filters]`, `staleTime: 5*60_000`, `refetchOnWindowFocus: false`.

### 3.2 MÉDIAS

#### P-MED-01 · Blob de áudio gigante em `useState`
- **Arquivo:** `src/components/RecordingInterface.tsx:34`
- **Descrição:** Blobs de até 100MB em RAM React; trava UI.
- **Ação:** Manter apenas `URL.createObjectURL(...)`; blob no IndexedDB.

#### P-MED-02 · `console.log` em produção
- **Descrição:** ~30+ logs em `lib/`; terser não está dropando.
- **Ação:** `vite.config.ts → build.terserOptions = { compress: { drop_console: true } }` (manter `console.error` se desejar).

#### P-MED-03 · Recharts sem memoização
- **Arquivos:** `src/components/dashboard/*Chart.tsx`
- **Descrição:** Charts caros re-renderizados a cada filtro.
- **Ganho:** ~500ms por interação.
- **Ação:** `React.memo` no componente; `useMemo` nos dados.

#### P-MED-04 · `UserTable` sem `memo` nem virtualização
- **Arquivo:** `src/components/admin/UserTable.tsx:66`
- **Ação:** `UserTableRow` memo; paginar 25/página.

#### P-MED-05 · Sem paginação em `getAllTicketValues`
- **Arquivo:** `src/lib/dashboard-service.ts:97-108`
- **Ação:** `limit/offset` + lazy loading.

#### P-MED-06 · `@react-pdf/renderer` e `jspdf` carregados upfront
- **Descrição:** Bibliotecas pesadas (~400KB combinadas) entram no bundle mesmo quando o usuário nunca exporta PDF.
- **Ação:** `await import('@react-pdf/renderer')` dentro do handler do botão Exportar.

### 3.3 BAIXAS

#### P-BAIX-01 · SW caching sem cache-busting de chunks Vite
- **Arquivo:** `public/sw.js`
- **Ação:** `stale-while-revalidate` para `/assets/*` com hash; `networkFirst` para `index.html`.

#### P-BAIX-02 · `AnalysesPage` com 620 linhas
- **Descrição:** Difícil otimizar parcialmente.
- **Ação:** Quebrar em `AnalysisList`, `AnalysisFilters`, `AnalysisViewers`.

---

## 4. Backend / Dados / IA

### 4.1 CRÍTICAS

#### BK-CRIT-01 · Edge Functions de IA sem autenticação
- **Arquivos:** `supabase/functions/generate-briefing/index.ts:15`, `analyze-consultation/`, `generate-briefing-spin/`, `analyze-performance/`, `analyze-performance-lost-sale/`
- **Descrição:** Não validam JWT do chamador. Qualquer pessoa com a URL pública chama e queima cota Gemini ($).
- **Ação:** Implementar middleware `requireAuth()` em `_shared/`; aplicar em todas funções. Adicionar rate limit por user_id.

#### BK-CRIT-02 · CORS `*` em todas edge functions
- **Arquivo:** `supabase/functions/*/index.ts`
- **Ação:** Refletir `Origin` com whitelist; `_shared/cors.ts` centralizando.

#### BK-CRIT-03 · `JSON.parse` sem schema validation
- **Arquivo:** `supabase/functions/analyze-performance/index.ts:219`
- **Descrição:** Resposta Gemini sem schema; `jsonrepair` é fallback frágil; análise inválida pode persistir no banco.
- **Ação:** Validar com Zod após parse; se falhar, retornar 422 com mensagem clara, **não** persistir.

#### BK-CRIT-04 · Backend Python: jobs em memória
- **Arquivo:** `backend-transcription/main.py:62-63`
- **Descrição:** `jobs: Dict[str, dict] = {}` perdido em restart; sem persistência → transcrições em curso somem.
- **Ação:** Persistir em Redis ou tabela `transcription_jobs` no Supabase. TTL 24h.

#### BK-CRIT-05 · Resposta truncada (MAX_TOKENS) retornada como sucesso
- **Arquivo:** `backend-transcription/transcription.py:450-465`
- **Descrição:** Detecta truncamento mas marca `success=True`; usuário não sabe que falta conteúdo.
- **Ação:** Adicionar `truncated: true` na resposta; UI alerta e oferece reprocessar com modelo maior.

### 4.2 ALTAS

#### BK-ALTA-01 · Sem timeout em `fetch` Gemini (edge functions)
- **Arquivos:** `supabase/functions/generate-briefing/index.ts:139-162` (e outras)
- **Ação:** `AbortController` com timeout 60s; retry exponencial 3 tentativas via `retry-utils.ts`.

#### BK-ALTA-02 · Safety Settings Gemini totalmente desabilitadas
- **Arquivo:** `backend-transcription/transcription.py:166-171`
- **Descrição:** `BLOCK_NONE` em todas as categorias. Permite conteúdo prejudicial passar para a transcrição.
- **Ação:** `BLOCK_MEDIUM_AND_ABOVE` para harassment/hate/sexual/dangerous; logar bloqueios para revisão clínica manual.

#### BK-ALTA-03 · Rate limiter implementado mas não aplicado
- **Arquivo:** `src/lib/rate-limiter.ts` vs uso parcial em `ai-service.ts`
- **Ação:** Wrappear todas chamadas Gemini com `executeWithGeminiRateLimit()`. Replicar lógica em edge functions (Deno KV).

#### BK-ALTA-04 · Circuit breaker integrado parcialmente
- **Arquivo:** `src/lib/circuit-breaker.ts` vs `src/lib/ai-service.ts:65-68`
- **Ação:** Aplicar em todos pontos de IA; definir fallback (mensagem amigável "Serviço temporariamente indisponível").

#### BK-ALTA-05 · Migrações inconsistentes
- **Arquivos:** `supabase/migrations/20250107_create_analysis_tables.sql` vs `supabase/migrations/remove_analyses_system.sql`
- **Descrição:** Tabelas criadas e removidas em migrations distintas. Schema atual ambíguo.
- **Ação:** Auditar `supabase migration list`; consolidar em migrations limpas; documentar ordem.

#### BK-ALTA-06 · RLS frágil em tabelas aninhadas
- **Arquivo:** `supabase/migrations/20250107_create_analysis_tables.sql:337-358`
- **Descrição:** `analysis_phases`, `analysis_steps` herdam via `EXISTS` sem JOIN explícito de ownership.
- **Ação:** Reescrever policies validando `auth.uid()` contra `parent.user_id` por JOIN; **testar com 2 usuários distintos**.

### 4.3 MÉDIAS

#### BK-MED-01 · Prompts Gemini com dados sensíveis em logs
- **Arquivo:** `supabase/functions/transcribe-recording/index.ts:108-112`
- **Ação:** Logar apenas hash + tamanho do prompt; nome do paciente nunca em log.

#### BK-MED-02 · Backend Python sem validação de Content-Length
- **Arquivo:** `backend-transcription/main.py:106-129`
- **Descrição:** Download de áudio sem checar tamanho → risco de OOM.
- **Ação:** Reject se `Content-Length > 500MB`; stream para disco em vez de RAM.

#### BK-MED-03 · Validação fraca de senha em `admin-create-user`
- **Arquivo:** `supabase/functions/admin-create-user/index.ts:28`
- **Ação:** Regex de complexidade; ou usar `auth.signUp` que aplica policies do Supabase.

#### BK-MED-04 · Foreign keys sem `ON DELETE` padronizado
- **Arquivo:** `supabase/migrations/20251211000001_create_patients_table.sql:93,105,117`
- **Ação:** Padronizar `CASCADE` para dependentes, `SET NULL` para opcionais.

#### BK-MED-05 · Gravações órfãs no Storage
- **Arquivo:** `src/lib/recordings-service.ts` (falta `deleteRecording`)
- **Descrição:** Deletar registro não remove blob → custo de storage cresce indefinidamente.
- **Ação:** Implementar `deleteRecording(id)` transacional: deletar BD + `storage.remove([path])` + `transcriptions/` correspondente. Cron de cleanup de órfãos semanal.

### 4.4 BAIXAS

#### BK-BAIX-01 · Logs verbosos com PII no Python
- **Arquivo:** `backend-transcription/transcription.py:273`
- **Ação:** Níveis de log; `DEBUG` apenas localmente.

#### BK-BAIX-02 · Tipos TS possivelmente desalinhados com schema
- **Arquivo:** `src/lib/supabase-types.ts`
- **Ação:** `supabase gen types typescript --linked > src/lib/supabase-types.ts` pós-migration. Adicionar ao CI.

#### BK-BAIX-03 · Health check vazando versão
- **Arquivo:** `backend-transcription/main.py:196`
- **Ação:** Retornar apenas `{"status":"ok"}`.

---

## 5. Plano de Remediação Priorizado

### Fase 1 — Emergência (24-48h)

1. **Rotacionar todas as credenciais** expostas no `.env` (Supabase + Gemini).
2. Adicionar `.env` ao `.gitignore`, criar `.env.example`, fazer **rewrite do histórico** (`git filter-repo --path .env --invert-paths`).
3. Corrigir **Storage policies** (S-CRIT-02) — bucket privado por usuário.
4. Restringir **CORS** (S-CRIT-03, BK-CRIT-02) ao domínio oficial.
5. Adicionar `requireAuth()` em **todas** edge functions de IA (BK-CRIT-01).

### Fase 2 — Estabilização (1-2 semanas)

6. Remover PHI de `localStorage`/`sessionStorage` (S-CRIT-04) → migrar para IndexedDB.
7. Implementar validação Zod em respostas Gemini (BK-CRIT-03) e flag `truncated` (BK-CRIT-05).
8. Persistir jobs do backend Python (BK-CRIT-04).
9. Corrigir 3 bugs críticos React (B-CRIT-01/02/03) — closure stale, race em timer, double-stop.
10. Implementar `AbortController` em fetches e `p-limit` em sync (B-ALTA-03/04).
11. `drop_console: true` no terser (P-MED-02 + S-ALTA-01).

### Fase 3 — Conformidade LGPD (2-4 semanas)

12. Página de Política de Privacidade + Termos.
13. Banner de cookies com opt-in prévio.
14. Mecanismo Art. 18: exportação + eliminação de dados.
15. Canal DPO (e-mail dedicado).
16. Anonimização de IPs nos logs.
17. Executar `Plano-Remediacao-LGPD.md` já existente.

### Fase 4 — Performance & Otimização (paralelo, 2-3 semanas)

18. `React.lazy` em rotas (P-ALTA-01) — bundle inicial cai ~30%.
19. `select` específico em queries (P-ALTA-02).
20. React Query no Dashboard (P-ALTA-04) com staleTime.
21. Lazy import de `@react-pdf/renderer`/`jspdf` (P-MED-06).
22. `React.memo` em charts e tabelas (P-MED-03/04).

### Fase 5 — Robustez (1-2 semanas)

23. Aplicar rate limiter e circuit breaker em **todos** pontos de IA.
24. Auditoria de RLS com testes E2E entre usuários (BK-ALTA-06).
25. Consolidar migrations (BK-ALTA-05) e regenerar types.
26. Implementar `deleteRecording` transacional + cron de órfãos.
27. CSP em `vercel.json`.

---

## 6. Métricas de Acompanhamento

| Métrica | Linha de Base | Meta pós-remediação |
|---------|--------------|--------------------|
| Achados Críticos | 12 | 0 |
| Achados Altos | 20 | < 5 |
| Bundle inicial | ~1.2-1.5MB | < 800KB |
| Tempo de Dashboard com filtro | 3-5s | < 1s |
| Cobertura RLS (tabelas com policy testada) | ~60% | 100% |
| Conformidade LGPD (checklist 24 itens) | ~20% | 100% |
| Edge functions com `requireAuth` | ~40% | 100% |

---

## 7. Observações Finais

- **Pontos fortes** já presentes no projeto: `circuit-breaker.ts`, `rate-limiter.ts`, `retry-utils.ts`, `ErrorBoundary.tsx`, infraestrutura de chunks (`audio-chunk-storage.ts`), arquitetura modular de services. Falta apenas **aplicar consistentemente** o que já está implementado.
- **Documentação interna abundante**: o repositório já contém `Plano-Remediacao-LGPD.md`, `Relatorio-LGPD-Plus-Med-Briefing.md`, `PLANO-CORRECOES.md`, `Refatoracao-Final-Plano.md`. Recomenda-se consolidar em um único roadmap rastreável.
- **Recomendação estratégica**: antes de novas features, dedicar 1 sprint a "saneamento" (Fases 1-2 deste plano). O custo de remediação cresce exponencialmente com volume de dados de pacientes em produção.

---

*Relatório gerado em 2026-05-15. Análise baseada em leitura estática do código; recomenda-se complementar com pentest dinâmico e testes E2E de RLS multi-tenant antes de produção.*
