# Plano de Remediação LGPD — Med Briefing 2.0

> **Status:** Planejamento (nenhum código modificado, nenhum commit, nenhuma mudança em produção)
> **Data:** 2026-05-14
> **Origem:** `Relatorio-LGPD-Plus-Med-Briefing.md` (auditoria pela skill `lgpd-plus`)
> **Objetivo:** Endereçar as 14 não-conformidades identificadas elevando o score de **1,5/10 → 8,5/10**, sem quebrar nenhuma funcionalidade existente.

---

## 1. Princípios da estratégia anti-quebra

Antes de cada fase, o plano segue 7 princípios que **garantem zero downtime e zero regressão**:

| # | Princípio | Como é cumprido |
|---|-----------|-----------------|
| 1 | **Mudanças aditivas, não substitutivas** | Toda nova feature é adicionada em **paralelo** ao código existente. Nada é deletado até que o substituto esteja validado em produção. |
| 2 | **Migrations idempotentes** | Toda SQL nova usa `IF NOT EXISTS`, `CREATE OR REPLACE`, `DO $$ BEGIN ... END $$` — pode ser executada múltiplas vezes sem efeito colateral. |
| 3 | **Feature flags por env var** | Componentes opcionais (banner de cookies, modal de consentimento) ficam atrás de `VITE_FEATURE_COOKIE_BANNER=true`. Permite ligar/desligar sem rebuild. |
| 4 | **Rotas públicas isoladas do `PrivateRoute`** | Páginas legais (`/politica-de-privacidade`, `/termos-de-uso`) ficam **fora** do `PrivateRoute` em `App.tsx`. Não afetam o fluxo logado. |
| 5 | **Backward-compatible nos contratos** | Edge functions novas têm campos opcionais. Frontend continua funcionando sem elas durante deploy faseado. |
| 6 | **Testes a cada fase** | Cada fase inclui suite de testes Vitest específicos + smoke manual. CI falha se passou regressão. |
| 7 | **Rollback documentado** | Cada fase tem comando único de rollback (git revert + redeploy). Mudanças no Supabase Dashboard são reversíveis em 1 clique. |

---

## 2. Ordem de execução (mapa de dependências)

```
FASE 0 ── Mitigação emergencial (Supabase Dashboard, 30min)
    ↓
FASE 1 ── Hardening de dados sensíveis (back-end, Semana 1)
    ↓
FASE 2 ── Documentos legais + UI mínima (front-end, Semana 1-2)
    ↓
FASE 3 ── Direitos do titular Art. 18 (full-stack, Semana 2-3)
    ↓
FASE 4 ── Compliance avançado + UX consentimento (Semana 3-4)
```

**Dependências críticas:**
- Fase 2 (Política/Termos) **deve preceder** Fase 4 (checkbox de aceite) — não dá pra aceitar algo que não existe.
- Fase 0 (fechar buckets) **deve preceder** todo o resto — é a falha mais grave.
- DPO designado (Fase 2) **deve preceder** publicação do canal (rodapé) — não publicar email "dpo@" antes de existir caixa real.

---

# FASE 0 — Mitigação Emergencial (0-24h)

**Objetivo:** parar a hemorragia de dados sensíveis antes de qualquer outra coisa.

## Ação 0.1 — Fechar buckets públicos do Storage

**Onde:** Supabase Dashboard → projeto `pjbthsrnpytdaivchwqe` → Storage
**Risco de quebra:** **MÉDIO** — se houver código no front-end que usa URLs públicas, fotos/áudios podem parar de carregar até a Fase 1.2 (signed URLs).

**Procedimento:**
1. Acessar Storage → bucket `recordings`
2. Configurações → `Public bucket: OFF`
3. Repetir para bucket `transcriptions`
4. **NÃO desabilitar** o bucket `avatars` (verificar depois — possivelmente já está privado)

**Mitigação anti-quebra:**
- **Antes de fechar:** rodar `grep -r "supabase.storage.from('recordings').getPublicUrl" src/` para listar todos os pontos que usam URL pública. Anotar.
- Se houver muitos pontos, fazer fix temporário na Fase 1.2 (signed URLs) **antes** de fechar o bucket.
- **Se já houver problemas:** abrir bucket temporariamente até Fase 1.2 estar pronta. Risco controlado.

**Validação:**
- Tentar acessar uma URL pública conhecida → deve dar 403/404
- Testar fluxo de gravação no app — deve continuar funcionando via signed URL (Fase 1.2)

**Rollback:** 1 clique no Dashboard (volta a `Public bucket: ON`).

---

## Ação 0.2 — Auditar buckets restantes

**Onde:** Supabase Dashboard → Storage
**Risco de quebra:** Nenhum (apenas inspeção)

**Procedimento:**
1. Listar todos os buckets
2. Para cada um, anotar se é público
3. Validar quais armazenam PII (avatars, recordings, transcriptions, exports)

**Saída:** documento interno `bucket-audit-2026-05-14.md` (não vai pro repositório, fica no Drive da clínica).

---

# FASE 1 — Hardening de dados sensíveis (Semana 1)

**Objetivo:** corrigir os 3 problemas críticos de armazenamento sem mudar comportamento visível ao usuário.

## Ação 1.1 — Hash de IP no `admin_audit_log`

**Arquivos afetados:**
- `supabase/functions/_shared/admin-guard.ts` (modificar `logAudit`)
- `supabase/migrations/<nova>_hash_ip_audit_log.sql` (novo)

**Mudança proposta:**
- Coluna `ip_address` permanece `INET` (compatibilidade), mas **passa a receber hash SHA-256 truncado** em vez do IP cru.
- Alternativa preferida: criar coluna `ip_hash TEXT` (64 chars) ao lado, popular ela, e marcar `ip_address` como deprecado (não preencher mais). Em 90 dias, dropar `ip_address`.

**Por que NÃO quebra:**
- Coluna `ip_address` continua existindo (apenas vazia em registros novos)
- `AdminAuditPage.tsx` que renderiza `ip_address` continua funcionando — mostrará `null` para registros novos, IP antigo para registros antigos. Pode ser ajustado para mostrar `ip_hash` (primeiros 8 chars) com uma única edição de UI.
- INSERT no `logAudit` é o único caller — mudança centralizada.

**Migration proposta (esboço):**
```sql
-- 20260515000000_hash_ip_audit_log.sql (NOVO, idempotente)
ALTER TABLE admin_audit_log
  ADD COLUMN IF NOT EXISTS ip_hash TEXT;

CREATE INDEX IF NOT EXISTS idx_audit_ip_hash ON admin_audit_log(ip_hash);

COMMENT ON COLUMN admin_audit_log.ip_hash IS
  'SHA-256 do IP (hex). Substitui ip_address por conformidade LGPD Art. 46.';
COMMENT ON COLUMN admin_audit_log.ip_address IS
  'DEPRECATED 2026-05-15: passa a ser NULL em registros novos. Dropar em 90 dias.';
```

**Mudança no código (esboço):**
```ts
// admin-guard.ts: logAudit
async function hashIp(ip: string | null): Promise<string | null> {
  if (!ip) return null;
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip));
  return Array.from(new Uint8Array(buf))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

// dentro de logAudit:
ip_address: null,           // deprecated
ip_hash: await hashIp(ctx.ip),
```

**Testes necessários:**
- Unit: `hashIp('192.168.1.1')` retorna string de 64 chars
- Unit: `hashIp(null)` retorna null
- Integração: chamar uma admin edge function (ex: `admin-set-active`) → verificar que `admin_audit_log` recebe `ip_hash` preenchido e `ip_address` null
- Manual: `AdminAuditPage.tsx` carrega sem erro

**Rollback:** reverter migration e arquivo. Registros novos ficam com `ip_hash` populado e `ip_address` null — não impactam funcionalidade.

**Esforço:** 2h

---

## Ação 1.2 — Retenção automática do `admin_audit_log`

**Arquivos afetados:**
- `supabase/migrations/<nova>_audit_log_retention.sql` (novo)

**Mudança proposta:**
- Função pg_cron (ou pg_net + cron job externo) que executa diariamente: `DELETE FROM admin_audit_log WHERE created_at < NOW() - INTERVAL '90 days'`.
- Alternativa simples: Edge function `cron-cleanup-audit` agendada via Supabase Cron.

**Por que NÃO quebra:**
- DELETE de logs antigos não afeta funcionalidade — auditoria só precisa de logs recentes.
- Período de 90 dias é configurável; começar com 180 dias se houver receio.

**Validação:**
- Inserir 5 registros com `created_at = NOW() - INTERVAL '100 days'` (teste)
- Executar a função manualmente: `SELECT cleanup_audit_log()`
- Verificar que os 5 registros foram deletados, e registros novos permaneceram

**Rollback:** dropar a função/job. Registros antigos não voltam (mas isso é o efeito desejado).

**Esforço:** 1h

---

## Ação 1.3 — Signed URLs para áudios e transcrições

**Arquivos afetados:**
- `src/lib/storage-service.ts` (modificar funções que retornam URL de áudio)
- Possivelmente `src/pages/RecordingsPage.tsx` se chamar `getPublicUrl` diretamente

**Mudança proposta:**
- Substituir todas as chamadas `supabase.storage.from('recordings').getPublicUrl(path)` por `supabase.storage.from('recordings').createSignedUrl(path, 900)` (TTL 15 min).
- Para reprodução contínua, regenerar a URL a cada 14 min via `setInterval` no componente de player.

**Por que NÃO quebra:**
- Signed URL retorna `string` no mesmo formato que public URL — drop-in replacement.
- TTL de 15 min é suficiente para uma consulta inteira (média 10-20 min). Se ultrapassar, player chama `refresh()`.
- Buckets já privados (Fase 0) — signed URL é o único acesso possível.

**Pontos a verificar antes:**
```bash
grep -rn "getPublicUrl" src/
grep -rn "storage.from" src/
```
Anotar cada caller e refatorar em PR único.

**Testes necessários:**
- E2E manual: gravar áudio → fazer upload → ver na lista → reproduzir → confirmar que toca
- E2E manual: aguardar 16 min com player aberto → verificar que regenera signed URL
- Validar que URLs externas (compartilhamento de link) **expiram** — comportamento desejado por LGPD

**Rollback:** reverter PR. Mas para isso o bucket precisa voltar a ser público — perde a Fase 0.1. **Não é rollback trivial.**

**Esforço:** 4h

---

## Ação 1.4 — RLS policies no Storage

**Arquivos afetados:**
- `supabase/migrations/<nova>_storage_rls.sql` (novo)

**Mudança proposta:**
- Aplicar RLS policies nos buckets `recordings` e `transcriptions`:
  - SELECT: usuário só vê arquivos cujo path começa com seu `user_id`
  - INSERT: usuário só consegue gravar em path próprio
  - DELETE: cascade ao deletar conta

**Por que NÃO quebra:**
- Convencionalmente o path dos áudios já tem o `user_id` como prefixo (verificar antes!). Se sim, RLS é transparente.
- Se não, primeiro migrar paths (Ação 1.5 — opcional).

**Pré-requisito a verificar:**
```bash
grep -rn "user.id.*audio\|user_id.*audio" src/lib/storage-service.ts
```

**Validação:**
- Logar como user A, fazer upload de áudio
- Tentar acessar (via signed URL forjada) áudio do user B → deve falhar com 403

**Rollback:** `DROP POLICY` na migration.

**Esforço:** 3h

---

## Ação 1.5 — Padronizar paths do Storage por `user_id` (se necessário)

**Condicional:** só executar se a Ação 1.4 mostrar que paths atuais não têm `user_id` como prefixo.
**Esforço:** 6h se necessário (migração de arquivos)

---

# FASE 2 — Documentos legais + UI mínima (Semana 1-2)

**Objetivo:** publicar Política de Privacidade, Termos de Uso, banner de cookies e canal DPO.

## Ação 2.1 — Página `/politica-de-privacidade`

**Arquivos novos:**
- `src/pages/legal/PrivacyPolicyPage.tsx` (NOVA)
- `src/pages/legal/__tests__/PrivacyPolicyPage.test.tsx` (NOVA — smoke test render)

**Arquivos modificados:**
- `src/App.tsx`: adicionar `<Route path="/politica-de-privacidade" element={<PrivacyPolicyPage />} />` **FORA do `PrivateRoute`** (acessível sem login)

**Mudança em `App.tsx`:**
```tsx
<Routes>
  <Route path="/login" element={<LoginPage />} />
  <Route path="/politica-de-privacidade" element={<PrivacyPolicyPage />} />  {/* NOVA, pública */}
  <Route path="/termos-de-uso" element={<TermsPage />} />                     {/* NOVA, pública */}
  {/* admin e clínica continuam atrás de PrivateRoute */}
  ...
</Routes>
```

**Por que NÃO quebra:**
- Rotas novas são públicas e isoladas. Não tocam `PrivateRoute`, `AdminRoute`, `Layout` ou nenhum fluxo existente.
- Página estática (texto da política). Zero dependência de Supabase, auth, hooks externos.

**Conteúdo obrigatório da página (validado pela skill `lgpd-plus`):**
1. Identificação do controlador (CNPJ, razão social, endereço)
2. Identificação do DPO (definido na Ação 2.4)
3. Dados coletados (lista por categoria)
4. Finalidade (por categoria)
5. Base legal (Art. 7) por finalidade
6. Prazo de retenção
7. Direitos do titular (Art. 18) com link para painel de privacidade
8. Transferências internacionais (Google Gemini, Render — Art. 33)
9. Operadores (Supabase, Google, Render — Art. 39)
10. Como solicitar (canal do DPO + tempo Art. 19)
11. Histórico de alterações + data da última versão

**Testes:**
- Render simples (smoke test Vitest com `@testing-library/react`)
- Acesso pelo browser sem login → renderiza
- Lint + typecheck

**Rollback:** reverter PR. Página desaparece, app continua funcionando 100%.

**Esforço:** 4h (incluindo redação da política — pode ser feita com consultoria jurídica)

---

## Ação 2.2 — Página `/termos-de-uso`

Espelho da 2.1. Mesma estrutura, conteúdo diferente.
**Esforço:** 3h

---

## Ação 2.3 — Componente `<Footer />` global com links

**Arquivos novos:**
- `src/components/Footer.tsx` (NOVO)

**Arquivos modificados:**
- `src/components/Layout.tsx` (adicionar `<Footer />` no final do layout)
- Possivelmente `src/components/admin/AdminLayout.tsx` (mesma adição)

**Mudança proposta:**
```tsx
// Footer.tsx (esboço)
export function Footer() {
  return (
    <footer className="text-xs text-[#6B7A7D] py-4 text-center border-t">
      <Link to="/politica-de-privacidade">Política de Privacidade</Link>
      {' · '}
      <Link to="/termos-de-uso">Termos de Uso</Link>
      {' · '}
      Contato DPO: <a href="mailto:dpo@medbriefing.com.br">dpo@medbriefing.com.br</a>
    </footer>
  );
}
```

**Por que NÃO quebra:**
- Componente é puramente apresentacional, sem state, sem effect.
- Layout já tem estrutura de containers — adicionar `<Footer />` no final não muda o `<Outlet />` nem os filhos.
- Se quebrar visualmente (sobrepor algo), basta remover do Layout e voltar ao estado anterior.

**Testes:**
- Smoke test Vitest (renderiza com links corretos)
- Visual manual em todas as páginas principais

**Rollback:** remover import e uso em `Layout.tsx`. Footer some, nada mais é afetado.

**Esforço:** 2h

---

## Ação 2.4 — Designar DPO + caixa de email

**Onde:** organização da empresa + provedor de email
**Risco de quebra:** Nenhum no código

**Procedimento:**
1. Designar formalmente uma pessoa (sócia, advogado terceirizado, ou DPO-as-a-Service)
2. Criar caixa `dpo@medbriefing.com.br` (ou variante)
3. Definir SLA interno: responder titular em até 15 dias (Art. 19)
4. Documentar processo em runbook interno (não vai pro repo)
5. Atualizar Política de Privacidade (Ação 2.1) com nome e email

**Por que é uma ação não-código:** depende de decisão de negócio e jurídica, não de software.

**Esforço:** 1h dev + variável administrativa

---

## Ação 2.5 — Self-host das fontes (resolve Google Fonts em 1 passo)

**Decisão estratégica:** **escolher Self-host em vez de banner de cookies para Google Fonts.**

**Por quê:**
- Banner de cookies para fontes é complexo (carregar fontes só após consent quebra UX por 2-3s)
- Self-host elimina o problema na origem — IPs não saem mais para o Google
- Reduz superfície de transferência internacional (Art. 33)

**Arquivos afetados:**
- `index.html` linhas 113-118 (remover preconnects e stylesheet do Google Fonts / Fontshare)
- `public/fonts/` (nova pasta com .woff2)
- `src/index.css` (adicionar `@font-face` apontando para `/fonts/satoshi-*.woff2`)

**Como executar:**
1. Baixar Satoshi (Fontshare) e DM Mono (Google Fonts) com licença comercial OK
2. Hospedar em `public/fonts/`
3. Atualizar `index.html` e `index.css`
4. Build + teste visual

**Por que NÃO quebra:**
- Mesmo nome de fonte CSS (`Satoshi`, `DM Mono`) — qualquer `font-family: 'Satoshi'` continua funcionando
- Self-host elimina latência de DNS para Google → carrega mais rápido

**Validação:**
- Network tab do DevTools → confirmar zero requisições a `fonts.googleapis.com`, `fonts.gstatic.com`, `api.fontshare.com`
- Visual em todas as páginas — fontes idênticas

**Rollback:** reverter `index.html` + `index.css`. Fontes voltam a vir do Google. **Trivial.**

**Esforço:** 3h

---

## Ação 2.6 — Banner de cookies (apenas para localStorage de funcionalidade)

**Condicional:** após Ação 2.5 (self-host de fontes), o único "cookie/storage" remanescente é `localStorage` do Supabase Auth (JWT) e theme preference. Esses são **cookies essenciais** e legalmente dispensam consentimento (Art. 8 §3 + Resolução CD/ANPD nº 1/2021 — cookies essenciais).

**Conclusão:** **banner de cookies pode ser DISPENSADO** se Self-host das fontes for feito (Ação 2.5).

**Alternativa segura:** publicar uma página `/politica-de-cookies` (ou seção dentro da Política de Privacidade) listando os cookies/storage essenciais. Sem banner pop-up. Esforço: 1h.

**Se decidir manter banner:** componente `<CookieBanner />` com feature flag `VITE_FEATURE_COOKIE_BANNER`. Esforço: 4h.

---

# FASE 3 — Direitos do titular (Art. 18) (Semana 2-3)

**Objetivo:** permitir que o usuário exporte e exclua sua conta sem suporte humano.

## Ação 3.1 — Endpoint de exportação de dados

**Arquivos novos:**
- `supabase/functions/user-export-data/index.ts` (NOVO — edge function)

**Mudança proposta:**
- Edge function que recebe JWT do usuário, valida, e retorna JSON com **todos os dados** do titular:
  - `profiles` (próprio perfil)
  - `patients` (seus pacientes)
  - `recordings` (metadados, sem áudio binário — incluir signed URLs com TTL 7 dias)
  - `saved_analyses`, `performance_analyses`, `briefing_spin`
  - `user_settings`
  - `admin_audit_log` se a pessoa for admin (filtrado por `actor_id` ou `target_user_id`)

**Response sugerido:**
```json
{
  "exported_at": "2026-05-14T10:00:00Z",
  "user": { ... profile ... },
  "patients": [...],
  "recordings": [...],
  "analyses": [...],
  "_signed_urls_expire_in": "7 days"
}
```

**Por que NÃO quebra:**
- Edge function é nova, isolada. Não toca nada existente.
- Endpoint só lê dados. Zero risco de corromper.
- Se a função der erro, usuário continua usando o app normalmente.

**UI:**
- Botão "Exportar meus dados" em `SettingsPage.tsx` (nova seção "Privacidade")
- Cliente chama a edge function, recebe JSON, força download como `meus-dados-medbriefing-YYYY-MM-DD.json`

**Testes:**
- Unit edge function: receber JWT, retornar JSON
- Integração: chamar com usuário real (de teste), validar estrutura JSON
- E2E manual: clicar botão → baixar arquivo → abrir → ver dados

**Rollback:** reverter edge function. Botão na UI fica quebrado — mas como é seção nova, esconder com feature flag.

**Esforço:** 6h

---

## Ação 3.2 — Endpoint de exclusão de conta (cascade delete)

**Arquivos novos:**
- `supabase/functions/user-delete-account/index.ts` (NOVO)

**Mudança proposta:**
- Edge function que:
  1. Valida JWT do solicitante
  2. Exige re-autenticação por senha (segurança Art. 46)
  3. Executa cascade delete via service_role:
     - Deleta arquivos do Storage (recordings, transcriptions, avatars) do user
     - DELETE em `patients`, `recordings`, `saved_analyses`, `performance_analyses`, `briefing_spin`, `user_settings`, `briefings`
     - DELETE em `profiles`
     - Por último, `auth.admin.deleteUser(userId)` (Supabase Auth)
  4. Loga a ação em `admin_audit_log` com `action='self_delete_user'` (novo valor permitido no CHECK constraint)

**Migration auxiliar:**
```sql
-- 20260516000000_add_self_delete_action.sql
ALTER TABLE admin_audit_log
  DROP CONSTRAINT admin_audit_log_action_check;
ALTER TABLE admin_audit_log
  ADD CONSTRAINT admin_audit_log_action_check
  CHECK (action IN (
    'create_user', 'update_profile', 'reset_password',
    'deactivate_user', 'activate_user',
    'promote_to_admin', 'demote_from_admin',
    'self_delete_user'  -- NOVO
  ));
```

**Por que NÃO quebra:**
- Edge function nova, isolada.
- Cascade delete é **declarado nas FKs existentes** (já vimos `ON DELETE CASCADE` em `recordings → auth.users`, `patients → auth.users`). Validar cada tabela antes.
- Se faltar `ON DELETE CASCADE` em alguma FK, **adicionar via migration aditiva** (não dropa nada).

**Pré-requisito a verificar antes:**
```bash
grep -rn "REFERENCES auth.users" supabase/migrations/ | grep -v "ON DELETE"
# Para cada match: adicionar ON DELETE CASCADE via ALTER TABLE
```

**UI:**
- Botão "Excluir minha conta" em `SettingsPage.tsx` → modal de confirmação tripla:
  1. Aviso de irreversibilidade
  2. Re-autenticação por senha
  3. Confirmação por texto: digitar "EXCLUIR" para habilitar botão final

**Testes:**
- Criar usuário de teste, fazer upload de áudio, exportar dados, excluir conta
- Verificar que todas as tabelas estão vazias para esse `user_id`
- Verificar que Storage está sem arquivos desse user
- Verificar que `auth.users` não tem mais o ID

**Rollback:**
- Reverter edge function.
- **NÃO há rollback para dados deletados.** Por isso o triplo confirm + auditoria detalhada.

**Esforço:** 10h (cuidado adicional + testes destrutivos)

---

## Ação 3.3 — Seção "Privacidade" em `SettingsPage`

**Arquivos modificados:**
- `src/pages/SettingsPage.tsx` (adicionar nova aba/seção)

**Mudança proposta:**
Adicionar uma seção "Privacidade" ao lado das seções existentes (User, Bell, Palette do `lucide-react`). Conteúdo:
- Link para `/politica-de-privacidade`
- Botão "Exportar meus dados" → chama Ação 3.1
- Botão "Excluir minha conta" → modal triplo → chama Ação 3.2
- Texto: "Suas solicitações são atendidas em até 15 dias (Art. 19 LGPD)"

**Por que NÃO quebra:**
- `SettingsPage` já tem state isolado por aba. Adicionar mais uma é aditivo.
- Se a edge function não estiver pronta, esconder botões com feature flag `VITE_FEATURE_PRIVACY_PORTAL`.

**Testes:**
- Smoke test: render da página com nova seção
- E2E manual completo

**Esforço:** 3h (UI) + integração

---

## Ação 3.4 — Validação de idade (Art. 14 — crianças)

**Arquivos modificados:**
- `src/pages/PatientsPage.tsx` ou onde houver formulário de paciente (verificar)

**Mudança proposta:**
- Se `age < 18` no formulário de paciente, mostrar alerta:
  > *"Pacientes menores de 18 anos requerem consentimento expresso de pelo menos um dos responsáveis legais (LGPD Art. 14, §1). Confirme que você tem esse consentimento por escrito."*
- Checkbox obrigatório: "Confirmo que tenho consentimento dos responsáveis"
- Adicionar coluna `minor_consent_obtained BOOLEAN` em `patients`

**Migration:**
```sql
ALTER TABLE patients
  ADD COLUMN IF NOT EXISTS minor_consent_obtained BOOLEAN DEFAULT NULL;
```

**Por que NÃO quebra:**
- Coluna `DEFAULT NULL` — pacientes antigos ficam com `null` (não obrigatório retroativo)
- Validação só dispara para `age < 18` — adultos não veem nada novo

**Testes:**
- Unit: criar paciente adulto → sem checkbox → ok
- Unit: criar paciente menor sem checkbox → erro
- Unit: criar paciente menor com checkbox → ok com `minor_consent_obtained: true`

**Rollback:** dropar coluna (sem impacto, era NULL).

**Esforço:** 3h

---

# FASE 4 — Compliance avançado (Semana 3-4)

## Ação 4.1 — Consentimento específico Art. 11 antes de gravar áudio

**Arquivos modificados:**
- `src/pages/RecordingsPage.tsx` ou componente de start de gravação
- `src/components/recordings/ConsentModal.tsx` (NOVO)

**Mudança proposta:**
- Antes de iniciar gravação, exibir modal:
  > *"Esta gravação contém dados sensíveis de saúde (LGPD Art. 11). Antes de continuar, confirme que:*
  > *☐ Tenho consentimento explícito do(a) paciente para gravar*
  > *☐ Informei que a transcrição será processada por IA (Google Gemini, EUA)*
  > *☐ Compromisso de excluir a gravação após 12 meses se solicitado pelo paciente"*
- Botão "Iniciar gravação" só habilita com 3 checks

**Storage do consentimento:**
- Tabela nova `consent_logs(id, user_id, patient_id, recording_id, consented_at, ip_hash, version)` — log auditável

**Por que NÃO quebra:**
- Modal aparece **antes** do fluxo de gravação existente. Se o usuário sair do modal, comportamento idêntico ao "cancelar gravação" de hoje.
- Pode ser oculto inicialmente com feature flag `VITE_FEATURE_CONSENT_MODAL` para deploy faseado.

**Testes:**
- E2E: tentar gravar sem aceitar → bloqueado
- E2E: aceitar e gravar → fluxo normal

**Esforço:** 6h

---

## Ação 4.2 — Checkbox de aceite no signup

**Arquivos modificados:**
- `src/pages/LoginPage.tsx` (formulário de signup)

**Mudança proposta:**
- Adicionar checkbox obrigatório (não pré-marcado):
  > *"☐ Li e aceito a [Política de Privacidade] e os [Termos de Uso]"*
- Coluna `terms_accepted_at TIMESTAMPTZ` em `profiles`
- Versão dos termos aceita: `terms_version TEXT`

**Migration:**
```sql
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS terms_version TEXT;
```

**Por que NÃO quebra:**
- Usuários existentes ficam com `terms_accepted_at = NULL`. Não bloqueia login.
- Pode-se exigir aceite retroativo via modal "Atualizamos nossos termos" no próximo login (Fase 4.5).

**Esforço:** 2h

---

## Ação 4.3 — Documentar transferência internacional na Política

**Arquivos modificados:**
- `src/pages/legal/PrivacyPolicyPage.tsx` (seção "Transferência Internacional")

**Conteúdo a adicionar:**
- Lista das transferências (Google Gemini, Google Speech, Render, Google Fonts se ainda usar)
- País de destino (EUA)
- Base legal usada (Art. 33, VI — consentimento específico)
- Salvaguardas (DPA, criptografia em trânsito)

**Por que NÃO quebra:** apenas texto.
**Esforço:** 1h

---

## Ação 4.4 — Assinar DPA com Google Cloud

**Onde:** Google Cloud Console → Billing → Data Processing Amendment
**Esforço:** 30min administrativos
**Documentar:** salvar PDF do DPA em `docs/legal/` (não no repo, ou se sim, sem credenciais)

---

## Ação 4.5 — Aceite retroativo de termos (usuários antigos)

**Arquivos novos:**
- `src/components/legal/AcceptTermsModal.tsx` (NOVO)
- Hook `useTermsAcceptance` (NOVO)

**Mudança proposta:**
- Após login, se `profile.terms_accepted_at === null`, mostrar modal **obrigatório** com Política + Termos + checkbox
- Modal não dispensável até aceitar
- Se recusar → logout

**Por que NÃO quebra:**
- Modal aparece **após** login, sobre o app. Aplicativo continua funcionando 100%.
- Usuários novos (Ação 4.2) já têm aceite no signup — não veem o modal.

**Esforço:** 4h

---

## Ação 4.6 — Runbook de resposta a incidente (Art. 48)

**Onde:** documentação interna
**Conteúdo:**
- Passo 1: Identificar e conter (técnico)
- Passo 2: Avaliar gravidade (incidente comunicável?)
- Passo 3: Notificar ANPD em até 2 dias úteis
- Passo 4: Notificar titulares afetados
- Passo 5: Mitigação
- Passo 6: Pós-mortem

**Esforço:** 4h administrativos

---

# 3. Cronograma consolidado

| Semana | Fase | Ações | Esforço |
|--------|------|-------|---------|
| Dia 0 | Fase 0 | 0.1 (fechar buckets), 0.2 (auditar) | 30min + 1h |
| Semana 1 | Fase 1 | 1.1 (hash IP), 1.2 (retenção), 1.3 (signed URLs), 1.4 (RLS Storage) | ~10h |
| Semana 1-2 | Fase 2 | 2.1 (PP), 2.2 (Termos), 2.3 (Footer), 2.4 (DPO), 2.5 (self-host fontes) | ~13h |
| Semana 2-3 | Fase 3 | 3.1 (export), 3.2 (delete), 3.3 (Settings), 3.4 (Art. 14) | ~22h |
| Semana 3-4 | Fase 4 | 4.1 (consent áudio), 4.2 (signup checkbox), 4.3-4.5 (docs/aceite), 4.6 (runbook) | ~17h |
| **TOTAL** | | **20 ações** | **~63h dev (~2 semanas de pessoa)** |

---

# 4. Estratégia de testes por fase

| Fase | Testes que devem rodar verdes |
|------|-------------------------------|
| 0 | Manual: acessar URL pública de áudio → 403; player de áudio in-app → funciona |
| 1 | Vitest: testes existentes (166) **+ novos** para hashIp, cleanup, signed URLs; integração: criar audit log → ip_hash presente |
| 2 | Vitest: smoke test render de cada página legal; lint + typecheck; build de produção; visual manual |
| 3 | Vitest: edge functions de export/delete; E2E manual: criar usuário fake → exportar → deletar → confirmar limpeza |
| 4 | Vitest: modal de consent; E2E: signup com/sem checkbox; usuário antigo → modal de aceite |

**Critério único de "fase pronta para deploy":**
- ✅ Todos os 166+ testes existentes passam
- ✅ Novos testes da fase passam
- ✅ `pnpm typecheck` sem novos erros
- ✅ `pnpm lint` sem novos warnings
- ✅ `pnpm build` compila
- ✅ Smoke test manual da fase OK

---

# 5. Plano de comunicação aos usuários

| Quando | Canal | Conteúdo |
|--------|-------|----------|
| Antes Fase 0 | Email (lista de médicos cadastrados) | "Estamos fazendo melhorias de segurança e privacidade. Pode haver instabilidade breve em reprodução de áudios em [data]." |
| Após Fase 2 | Banner no app + email | "Nova Política de Privacidade e Termos de Uso publicados. Acesse o rodapé para ler." |
| Após Fase 3 | Email | "Agora você pode exportar e excluir seus dados na seção Privacidade das Configurações." |
| Após Fase 4 | Modal in-app + email | "Por adequação à LGPD, pediremos que você confirme aceite dos novos Termos e da Política de Privacidade no próximo login." |

---

# 6. Riscos residuais & mitigações

| Risco | Probabilidade | Impacto | Mitigação |
|-------|---------------|---------|-----------|
| Fase 0 quebrar acesso a áudios antigos antes da Fase 1.3 | Alta | Médio | Reabrir bucket temporariamente se necessário; priorizar Fase 1.3 |
| Cascade delete (3.2) deletar mais que devia | Baixa | Alto | Testes destrutivos em ambiente de staging; triplo confirm + auditoria |
| Modal de aceite retroativo (4.5) gerar churn | Média | Baixo | Mensagem cuidadosa explicando que é obrigatório por lei |
| Migrar fontes (2.5) quebrar visual em algum lugar | Baixa | Baixo | Visual review em todas as páginas antes do deploy |
| Edge function de exportação ficar lenta (>10s) | Média | Baixo | Implementar paginação por tabela; usar streaming JSON; mostrar progress |
| Custo Supabase aumentar (signed URLs geram tráfego) | Baixa | Baixo | Monitorar Storage egress; ajustar TTL se necessário |

---

# 7. Critérios de aceite

A remediação está completa quando:

- [ ] Score LGPD+ recalculado = 8,5/10 ou superior
- [ ] Todos os 14 pontos do `Relatorio-LGPD-Plus-Med-Briefing.md` marcados como ✅
- [ ] Buckets de Storage privados com RLS
- [ ] Política de Privacidade e Termos publicados, com link no footer
- [ ] DPO designado com email funcionando
- [ ] Usuário consegue exportar e excluir conta sem suporte humano
- [ ] Consentimento explícito antes de gravar áudio
- [ ] IP hasheado, retenção de 90 dias ativa
- [ ] Fontes self-hosted (zero requisições a Google Fonts)
- [ ] DPA Google Cloud assinado
- [ ] Runbook de incidente documentado internamente
- [ ] Comunicação enviada aos médicos cadastrados

---

# 8. Rollback geral (worst case)

Se TUDO der errado após uma fase, reverter para o estado anterior é trivial:

```bash
# Cada fase é um (ou poucos) commits → revert simples
git revert <commit-hash-da-fase>
git push origin master

# Frontend: rebuild + redeploy
pnpm build
# deploy

# Edge functions: redeploy versão anterior
SUPABASE_ACCESS_TOKEN=... pnpm supabase functions deploy <fn-name> --project-ref pjbthsrnpytdaivchwqe

# Migrations: as migrations são idempotentes e aditivas (ADD COLUMN, CREATE INDEX),
# então revert NÃO precisa rodar migration de "undo" — basta parar de usar as colunas.
# Para limpeza opcional: criar migration de drop DEPOIS de N dias.
```

---

# 9. O que NÃO está neste plano (fora de escopo desta entrega)

- ❌ Implementação de qualquer ação (apenas plano)
- ❌ Commits no repositório (zero commits)
- ❌ Mudanças no banco de dados de produção
- ❌ Designação real do DPO (decisão de negócio)
- ❌ Redação jurídica da Política/Termos (precisa de advogado LGPD)
- ❌ Compra de domínio do email DPO
- ❌ Assinatura efetiva do DPA Google
- ❌ Tradução para outros idiomas

---

# 10. Próximos passos sugeridos

1. **Hoje:** revisar este plano com sócios/jurídico
2. **Esta semana:** executar **Fase 0** (30 min no Supabase Dashboard)
3. **Próxima semana:** iniciar Fase 1 (back-end, sem impacto visual)
4. **Em paralelo:** redigir conteúdo da Política e Termos com advogado LGPD
5. **Daqui 2-4 semanas:** sistema 100% adequado à LGPD

---

*Fim do plano.*
*Nenhum código foi modificado nesta entrega. Nenhum commit foi feito. Esta é apenas a estratégia de execução.*
