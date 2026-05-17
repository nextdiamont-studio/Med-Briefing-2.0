# Plano — Painel **Gestão e Onboarding** (Med Briefing)

> Documento de planejamento completo para o novo painel administrativo do Med Briefing.
> Permite que um usuário com role `admin` (ou `super_admin`) crie, ative, desative e altere senhas
> de contas de médicos/usuários — **sem nunca poder excluir registros**.
>
> **Data:** 2026-05-13
> **Autor:** Time Med Briefing
> **Status:** Draft — pronto para validação técnica

---

## 1. Sumário Executivo

### 1.1 Objetivo
Criar um painel **isolado** (`/admin/*`) onde administradores designados gerenciem o ciclo de vida das contas:

| Operação | Admin pode? | Comentário |
|----------|-------------|------------|
| Criar nova conta (e-mail + senha + perfil) | ✅ | Onboarding completo do médico |
| Ativar login de uma conta | ✅ | Reativa conta desativada |
| Desativar login de uma conta | ✅ | "Suspende" sem perder dados |
| Resetar / alterar senha de qualquer conta | ✅ | Forçar nova senha temporária |
| Editar dados do perfil (nome, especialidade, etc.) | ✅ | "Refatorar" cadastro |
| **Excluir conta** | ❌ | **PROIBIDO em todos os fluxos** |
| Promover outro usuário a admin | ✅ (só super_admin) | Hierarquia de roles |
| Ver dashboard de uso (contas ativas/inativas/criadas) | ✅ | Métricas operacionais |

### 1.2 Princípios de Design
- **Isolamento total**: o painel `/admin` **não compartilha** Sidebar/Layout com a aplicação clínica do médico. Quem entra como admin **só vê tela de gestão**.
- **Soft-deactivation, never hard-delete**: nenhuma rota expõe `auth.admin.deleteUser`. Desativar grava `is_active = false` + `banned_until` no `auth.users`, preservando dados clínicos.
- **Defense in depth**: 4 camadas — (1) UI esconde rotas, (2) `AdminRoute` guard, (3) RLS no Postgres, (4) Edge Function valida role via service-role key antes de qualquer mutação privilegiada.
- **Auditoria total**: toda ação admin é registrada em `admin_audit_log` (quem, quando, o quê, sobre quem).
- **Sem service-role no client**: criação/alteração de auth.users **sempre** via Edge Function com `SUPABASE_SERVICE_ROLE_KEY` server-side.

---

## 2. Arquitetura de Roles

### 2.1 Modelo
Adicionar campo `role` em `public.profiles` com enum tipado:

```sql
CREATE TYPE public.user_role AS ENUM ('user', 'admin', 'super_admin');
```

| Role | Capacidades |
|------|-------------|
| `user` | Acesso normal — médico usando Med Briefing. Default em qualquer signup. |
| `admin` | Acesso ao painel `/admin`. Pode criar, ativar/desativar, editar e trocar senha de **usuários comuns**. Não pode mexer em outros admins. |
| `super_admin` | Tudo do admin + promover/rebaixar admins + acessar logs completos. **Apenas 1–2 contas**. |

### 2.2 Bootstrap (primeiro admin)
Como o painel só pode ser usado por quem já é admin, o **primeiro super_admin** é provisionado manualmente:

```sql
-- Executado uma vez no SQL Editor do Supabase pelo dono do projeto
UPDATE public.profiles
SET role = 'super_admin'
WHERE email = 'fundador@medbriefing.com';
```

A partir daí, esse super_admin promove os demais pelo painel.

### 2.3 Status da conta (ativo/inativo)
Em vez de criar tabela paralela, usamos:
- `public.profiles.is_active BOOLEAN DEFAULT true`
- `auth.users.banned_until` (campo nativo do GoTrue) → quando setado para `'infinity'`, o usuário **não consegue logar**.

Desativar = setar `is_active=false` em `profiles` **+** `banned_until='infinity'` em `auth.users` (via Edge Function).
Ativar = setar `is_active=true` + `banned_until=NULL`.

---

## 3. Schema SQL Completo

Arquivo final: `supabase/migrations/20260513000000_admin_panel_schema.sql`

```sql
-- ============================================================================
-- Med Briefing — Painel de Gestão e Onboarding (Admin)
-- Migration idempotente · sem DROPs · RLS endurecido
-- ============================================================================
-- Cria/altera:
--   1. ENUM public.user_role
--   2. Colunas em public.profiles: role, is_active, deactivated_at, deactivated_by
--   3. Tabela public.admin_audit_log
--   4. Funções utilitárias: is_admin(), is_super_admin(), current_user_role()
--   5. RLS em profiles (admin pode ler/atualizar todos os user; super_admin pode tudo menos delete)
--   6. RLS em admin_audit_log (admin lê, super_admin lê tudo, inserção via SECURITY DEFINER)
--   7. Trigger de auditoria em profiles para mudanças de role e is_active
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. ENUM de roles
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE public.user_role AS ENUM ('user', 'admin', 'super_admin');
  END IF;
END$$;

-- ----------------------------------------------------------------------------
-- 2. Colunas em profiles
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role            public.user_role NOT NULL DEFAULT 'user',
  ADD COLUMN IF NOT EXISTS is_active       BOOLEAN          NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS deactivated_at  TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deactivated_by  UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS created_by      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS last_password_reset_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_profiles_role      ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_is_active ON public.profiles(is_active);

-- ----------------------------------------------------------------------------
-- 3. Tabela de auditoria
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email   TEXT NOT NULL,
  action        TEXT NOT NULL CHECK (action IN (
                  'create_user',
                  'update_profile',
                  'reset_password',
                  'deactivate_user',
                  'activate_user',
                  'promote_to_admin',
                  'demote_from_admin'
                )),
  target_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  target_email   TEXT,
  payload        JSONB NOT NULL DEFAULT '{}'::JSONB,
  ip_address     INET,
  user_agent     TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_actor      ON public.admin_audit_log(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_target     ON public.admin_audit_log(target_user_id);
CREATE INDEX IF NOT EXISTS idx_audit_action     ON public.admin_audit_log(action);
CREATE INDEX IF NOT EXISTS idx_audit_created_at ON public.admin_audit_log(created_at DESC);

-- ----------------------------------------------------------------------------
-- 4. Funções utilitárias (SECURITY DEFINER → safe para usar em RLS)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role IN ('admin', 'super_admin')
      AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'super_admin'
      AND is_active = true
  );
$$;

-- ----------------------------------------------------------------------------
-- 5. RLS em public.profiles
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- 5.1 Usuário comum: lê e edita o próprio perfil (já deve existir; recriado idempotente)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='profiles'
                 AND policyname='profiles_self_select') THEN
    CREATE POLICY profiles_self_select
      ON public.profiles
      FOR SELECT
      USING (auth.uid() = id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='profiles'
                 AND policyname='profiles_self_update') THEN
    CREATE POLICY profiles_self_update
      ON public.profiles
      FOR UPDATE
      USING (auth.uid() = id)
      WITH CHECK (
        auth.uid() = id
        -- usuário comum nunca pode alterar o próprio role ou is_active
        AND role = (SELECT role FROM public.profiles WHERE id = auth.uid())
        AND is_active = (SELECT is_active FROM public.profiles WHERE id = auth.uid())
      );
  END IF;
END$$;

-- 5.2 Admin: vê todos os perfis (exceto super_admins, se ele só for admin)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='profiles'
                 AND policyname='profiles_admin_select_all') THEN
    CREATE POLICY profiles_admin_select_all
      ON public.profiles
      FOR SELECT
      USING (
        public.is_admin()
        AND (
          -- super_admin vê tudo
          public.is_super_admin()
          -- admin comum vê apenas users (não vê outros admins/super_admins)
          OR role = 'user'
          -- e vê o próprio registro
          OR id = auth.uid()
        )
      );
  END IF;
END$$;

-- 5.3 Admin: atualiza perfis de USERS comuns (não pode mexer em admins)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='profiles'
                 AND policyname='profiles_admin_update_users') THEN
    CREATE POLICY profiles_admin_update_users
      ON public.profiles
      FOR UPDATE
      USING (
        public.is_admin()
        AND role = 'user'  -- só pode atualizar usuários comuns
      )
      WITH CHECK (
        public.is_admin()
        AND role = 'user'  -- não pode promover via UPDATE direto (apenas super_admin via função)
      );
  END IF;
END$$;

-- 5.4 Super admin: atualiza qualquer perfil (incluindo role)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='profiles'
                 AND policyname='profiles_super_admin_update_all') THEN
    CREATE POLICY profiles_super_admin_update_all
      ON public.profiles
      FOR UPDATE
      USING (public.is_super_admin())
      WITH CHECK (
        public.is_super_admin()
        -- Não pode demitir a si mesmo (evita lockout)
        AND NOT (id = auth.uid() AND role <> 'super_admin')
      );
  END IF;
END$$;

-- 5.5 INSERT: criação de profile é feita exclusivamente via trigger pós-signup
--             ou via Edge Function (service-role). Bloqueamos INSERT direto do client.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='profiles'
                 AND policyname='profiles_block_client_insert') THEN
    CREATE POLICY profiles_block_client_insert
      ON public.profiles
      FOR INSERT
      WITH CHECK (false);  -- sempre nega; service_role bypassa RLS
  END IF;
END$$;

-- 5.6 DELETE: NINGUÉM deleta profile via client. NUNCA.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='profiles'
                 AND policyname='profiles_block_all_delete') THEN
    CREATE POLICY profiles_block_all_delete
      ON public.profiles
      FOR DELETE
      USING (false);  -- bloqueio absoluto
  END IF;
END$$;

-- ----------------------------------------------------------------------------
-- 6. RLS em admin_audit_log
-- ----------------------------------------------------------------------------
ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;

-- 6.1 Admin vê suas próprias ações
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='admin_audit_log'
                 AND policyname='audit_admin_select_own') THEN
    CREATE POLICY audit_admin_select_own
      ON public.admin_audit_log
      FOR SELECT
      USING (public.is_admin() AND actor_id = auth.uid());
  END IF;
END$$;

-- 6.2 Super admin vê tudo
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='admin_audit_log'
                 AND policyname='audit_super_admin_select_all') THEN
    CREATE POLICY audit_super_admin_select_all
      ON public.admin_audit_log
      FOR SELECT
      USING (public.is_super_admin());
  END IF;
END$$;

-- 6.3 Insert apenas via service_role (Edge Function); bloqueia client direto
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='admin_audit_log'
                 AND policyname='audit_block_client_write') THEN
    CREATE POLICY audit_block_client_write
      ON public.admin_audit_log
      FOR INSERT
      WITH CHECK (false);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='admin_audit_log'
                 AND policyname='audit_block_client_update') THEN
    CREATE POLICY audit_block_client_update
      ON public.admin_audit_log
      FOR UPDATE
      USING (false);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='admin_audit_log'
                 AND policyname='audit_block_client_delete') THEN
    CREATE POLICY audit_block_client_delete
      ON public.admin_audit_log
      FOR DELETE
      USING (false);
  END IF;
END$$;

-- ----------------------------------------------------------------------------
-- 7. Trigger de auditoria automática para mudanças sensíveis em profiles
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.log_profile_sensitive_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (OLD.role IS DISTINCT FROM NEW.role) THEN
    INSERT INTO public.admin_audit_log
      (actor_id, actor_email, action, target_user_id, target_email, payload)
    VALUES (
      auth.uid(),
      COALESCE((SELECT email FROM public.profiles WHERE id = auth.uid()), 'system'),
      CASE WHEN NEW.role IN ('admin','super_admin') THEN 'promote_to_admin'
           ELSE 'demote_from_admin' END,
      NEW.id,
      NEW.email,
      jsonb_build_object('old_role', OLD.role, 'new_role', NEW.role)
    );
  END IF;

  IF (OLD.is_active IS DISTINCT FROM NEW.is_active) THEN
    INSERT INTO public.admin_audit_log
      (actor_id, actor_email, action, target_user_id, target_email, payload)
    VALUES (
      auth.uid(),
      COALESCE((SELECT email FROM public.profiles WHERE id = auth.uid()), 'system'),
      CASE WHEN NEW.is_active THEN 'activate_user' ELSE 'deactivate_user' END,
      NEW.id,
      NEW.email,
      jsonb_build_object('old_is_active', OLD.is_active, 'new_is_active', NEW.is_active)
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profile_sensitive_changes ON public.profiles;
CREATE TRIGGER trg_profile_sensitive_changes
  AFTER UPDATE OF role, is_active ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.log_profile_sensitive_changes();

-- ----------------------------------------------------------------------------
-- 8. Garantia: nunca deletar registros via SQL direto (revogar grants)
-- ----------------------------------------------------------------------------
REVOKE DELETE ON public.profiles          FROM anon, authenticated;
REVOKE DELETE ON public.admin_audit_log   FROM anon, authenticated;

-- FIM
```

### 3.1 Tabelas existentes que precisam de policy adicional
Tabelas como `recordings`, `relacionamento_patients`, `patients`, `saved_analyses` hoje têm RLS
`auth.uid() = user_id`. Para o admin **visualizar** dados de outro user (somente leitura, opcional),
adicione policies de leitura admin:

```sql
-- Exemplo para recordings (replicar para demais tabelas se desejado)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='recordings'
                 AND policyname='recordings_admin_select') THEN
    CREATE POLICY recordings_admin_select
      ON public.recordings
      FOR SELECT
      USING (public.is_admin());
  END IF;
END$$;
```

> **Decisão pendente:** o admin **deve** ver dados clínicos dos médicos? Por LGPD, recomenda-se **NÃO** —
> o admin só gerencia contas, nunca acessa briefings/transcrições. Se confirmado, **não adicionar** essas policies.

---

## 4. Edge Functions (Server-Side, Service Role)

Toda operação privilegiada **passa por uma Edge Function** que valida o JWT do admin antes de chamar a Supabase Admin API.

### 4.1 Estrutura
```
supabase/functions/
├── admin-create-user/       # POST { email, password, full_name, specialty }
├── admin-update-user/       # PATCH { user_id, full_name?, specialty?, ... }
├── admin-reset-password/    # POST { user_id, new_password }
├── admin-set-active/        # POST { user_id, is_active }
└── admin-set-role/          # POST { user_id, new_role }  ← super_admin only
```

### 4.2 Padrão de implementação (esqueleto)
Cada função segue o template:

```ts
// supabase/functions/admin-create-user/index.ts
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

Deno.serve(async (req) => {
  // 1. Pegar JWT do admin
  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return new Response('Unauthorized', { status: 401 })

  const supabaseAdmin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!  // bypassa RLS
  )

  // 2. Identificar caller pelo JWT
  const { data: { user: caller }, error: e1 } =
    await supabaseAdmin.auth.getUser(authHeader.replace('Bearer ', ''))
  if (e1 || !caller) return new Response('Invalid token', { status: 401 })

  // 3. Confirmar role no banco
  const { data: callerProfile } = await supabaseAdmin
    .from('profiles')
    .select('role, is_active, email')
    .eq('id', caller.id)
    .single()

  if (!callerProfile || !['admin', 'super_admin'].includes(callerProfile.role)
      || !callerProfile.is_active) {
    return new Response('Forbidden', { status: 403 })
  }

  // 4. Executar ação (criar usuário via Admin API)
  const body = await req.json()
  const { data: newUser, error: e2 } = await supabaseAdmin.auth.admin.createUser({
    email: body.email,
    password: body.password,
    email_confirm: true,  // já confirma
    user_metadata: { full_name: body.full_name },
  })
  if (e2) return new Response(e2.message, { status: 400 })

  // 5. Inserir profile (com role='user', created_by=caller)
  await supabaseAdmin.from('profiles').insert({
    id: newUser.user.id,
    full_name: body.full_name,
    email: body.email,
    specialty: body.specialty,
    role: 'user',
    is_active: true,
    created_by: caller.id,
  })

  // 6. Auditar
  await supabaseAdmin.from('admin_audit_log').insert({
    actor_id: caller.id,
    actor_email: callerProfile.email,
    action: 'create_user',
    target_user_id: newUser.user.id,
    target_email: body.email,
    payload: { full_name: body.full_name, specialty: body.specialty },
    ip_address: req.headers.get('x-forwarded-for'),
    user_agent: req.headers.get('user-agent'),
  })

  return Response.json({ ok: true, user_id: newUser.user.id })
})
```

### 4.3 `admin-set-active`
Quando `is_active=false`, além de atualizar a coluna em `profiles`, define `banned_until='infinity'`
em `auth.users` para impedir login:

```ts
await supabaseAdmin.auth.admin.updateUserById(targetId, {
  ban_duration: '876000h'  // ~100 anos = banido
})
// e on activate: ban_duration: 'none'
```

### 4.4 **NÃO existe** `admin-delete-user`
A função simplesmente **não é implementada**. Mesmo o super_admin não tem rota de exclusão.
Para "remover" um médico, ele é desativado — todos os dados ficam preservados.

---

## 5. Frontend — Estrutura de Rotas

### 5.1 Decisão de isolamento
- **`Layout.tsx`** (atual) → renderiza `Sidebar` clínica → apenas para `role='user'`
- **`AdminLayout.tsx`** (novo) → renderiza `AdminSidebar` separada → apenas para `role IN ('admin','super_admin')`
- Login único (`/login`) — após signin, `App.tsx` **redireciona por role**:
  - `user` → `/dashboard`
  - `admin` / `super_admin` → `/admin`

### 5.2 Árvore de rotas atualizada

```tsx
// src/App.tsx (esqueleto após mudança)
<Routes>
  <Route path="/login" element={<LoginPage />} />

  {/* Área clínica — somente role=user */}
  <Route path="/" element={<PrivateRoute requireRole="user"><Layout/></PrivateRoute>}>
    <Route index element={<Navigate to="/dashboard" replace />} />
    <Route path="dashboard" element={<DashboardPage />} />
    {/* ...demais rotas clínicas existentes... */}
  </Route>

  {/* Área admin — totalmente isolada */}
  <Route path="/admin" element={<AdminRoute><AdminLayout/></AdminRoute>}>
    <Route index element={<Navigate to="/admin/usuarios" replace />} />
    <Route path="usuarios"     element={<AdminUsersPage />} />
    <Route path="usuarios/novo" element={<AdminCreateUserPage />} />
    <Route path="usuarios/:id" element={<AdminUserDetailPage />} />
    <Route path="auditoria"    element={<AdminAuditPage />} />
    <Route path="configuracoes" element={<AdminSettingsPage />} />
  </Route>

  <Route path="*" element={<Navigate to="/login" />} />
</Routes>
```

### 5.3 Guards

```tsx
// src/components/admin/AdminRoute.tsx
function AdminRoute({ children }: { children: React.ReactNode }) {
  const { profile, isLoading } = useAuth()
  if (isLoading) return <LoadingScreen/>
  if (!profile) return <Navigate to="/login" />
  if (!['admin', 'super_admin'].includes(profile.role)) {
    return <Navigate to="/dashboard" replace />
  }
  if (!profile.is_active) return <Navigate to="/login" />
  return <>{children}</>
}
```

E inverter o `PrivateRoute` clínico para **bloquear admin** entrando na área de médico:
```tsx
if (profile.role !== 'user') return <Navigate to="/admin" replace />
```

### 5.4 Estrutura de pastas nova

```
src/
├── pages/
│   └── admin/
│       ├── AdminUsersPage.tsx          # lista + filtros
│       ├── AdminCreateUserPage.tsx     # form de criação
│       ├── AdminUserDetailPage.tsx     # editar / resetar senha / ativar
│       ├── AdminAuditPage.tsx          # tabela de auditoria
│       └── AdminSettingsPage.tsx       # preferências do admin logado
├── components/
│   └── admin/
│       ├── AdminLayout.tsx
│       ├── AdminSidebar.tsx
│       ├── AdminRoute.tsx
│       ├── UserTable.tsx
│       ├── UserRow.tsx
│       ├── StatusBadge.tsx
│       ├── ResetPasswordModal.tsx
│       ├── DeactivateModal.tsx
│       └── RoleBadge.tsx
└── lib/
    └── admin-service.ts                # wrapper das chamadas às Edge Functions
```

---

## 6. Plano de Design (UX/UI)

### 6.1 Identidade visual
Mantém o mesmo design system do Med Briefing (tokens já existentes):
- **Primary:** `#1AB4D7` (ciano Med Briefing)
- **Background:** `#F0F8FA`
- **Card:** `#FFFFFF` com `rounded-[24px]` e `shadow-sm`
- **Border:** `#E0F7FB`
- **Text:** `#414749` (forte) / `#6B7A7D` (suave)
- **Status:** `#22C55E` (ativo) / `#EF4444` (desativado) / `#F59E0B` (pendente)

**Diferenciação visual** para deixar claro que é área admin:
- Faixa superior `bg-[#414749]` (cinza chumbo) com badge "ADMIN" em mono uppercase.
- Sidebar admin com ícones distintos (Shield, Users, FileText, Settings).
- Sem cores "fofas" — paleta mais sóbria, técnica.

### 6.2 AdminSidebar — itens
```
┌──────────────────────────┐
│  [logo] Med Briefing     │
│  ─ ADMIN PANEL ─         │
├──────────────────────────┤
│  👥 Usuários             │
│  ➕ Criar usuário        │
│  📋 Auditoria            │
│  ⚙️  Configurações       │
├──────────────────────────┤
│  [avatar] Admin Nome     │
│         super_admin · 🚪 │
└──────────────────────────┘
```

### 6.3 Tela 1 — `/admin/usuarios` (Lista)

**Header**
- Título: "Gestão de Usuários"
- Subtítulo: "Gerencie médicos cadastrados na plataforma"
- Botão primário: `+ Novo Usuário` (canto direito)

**Filtros (chips horizontais)**
- Todos · Ativos · Desativados · Admins (só super_admin vê)
- Busca por nome/e-mail (debounce 300ms)
- Ordenar: Mais recentes / A→Z / Última atividade

**Stats Cards (3 colunas no topo)**
- Total de usuários
- Ativos hoje (login nas últimas 24h — se houver telemetria)
- Desativados

**Tabela (`<UserTable />`)**

| Avatar | Nome | E-mail | Especialidade | Status | Criado em | Última senha | Ações |
|--------|------|--------|---------------|--------|-----------|--------------|-------|
| 🟢 | Dra. Ana Silva | ana@... | Dermatologia | ✅ Ativo | 12/05/2026 | 3 dias atrás | ⋯ |
| 🔴 | Dr. João Lima | joao@... | Cardiologia | ⛔ Desativado | 01/03/2026 | 60 dias atrás | ⋯ |

**Menu de ações (⋯) — popover**
- 👁  Ver detalhes
- ✏️  Editar perfil
- 🔑 Resetar senha
- ⛔ Desativar / ✅ Ativar
- (super_admin) ⬆ Promover a admin / ⬇ Rebaixar para user
- **NÃO existe opção "Excluir"**

**Paginação:** 20 por página · sticky no rodapé · contagem total.

### 6.4 Tela 2 — `/admin/usuarios/novo` (Onboarding de conta)

**Layout em 1 coluna · max-width 640px · centralizado**

```
╔══════════════════════════════════════════╗
║  ← Voltar para Usuários                  ║
║                                          ║
║  Cadastrar Novo Médico                  ║
║  Crie uma conta e defina a senha inicial║
║  ──────────────────────────────────────  ║
║                                          ║
║  ┌─ Dados pessoais ──────────────────┐   ║
║  │ Nome completo *                   │   ║
║  │ [_____________________________]   │   ║
║  │ E-mail *                          │   ║
║  │ [_____________________________]   │   ║
║  │ Especialidade *                   │   ║
║  │ [ Dermatologia          ▼]        │   ║
║  │ Clínica (opcional)                │   ║
║  │ [_____________________________]   │   ║
║  │ Telefone (opcional)               │   ║
║  │ [_____________________________]   │   ║
║  └───────────────────────────────────┘   ║
║                                          ║
║  ┌─ Acesso ──────────────────────────┐   ║
║  │ Senha temporária *                │   ║
║  │ [_____________________________] 🎲│   ║
║  │ ☑ Forçar troca no primeiro login  │   ║
║  │ ☑ Enviar credenciais por e-mail   │   ║
║  └───────────────────────────────────┘   ║
║                                          ║
║  [Cancelar]            [Criar Conta →]   ║
╚══════════════════════════════════════════╝
```

**Comportamentos**
- Botão 🎲 → gera senha forte aleatória (12 caracteres, mix).
- Validação inline (Zod): e-mail válido, senha ≥ 8 com pelo menos 1 número e 1 símbolo.
- Após criar → modal de sucesso com **botão de copiar credenciais** (e-mail + senha temporária).
- Redirect para `/admin/usuarios/:novoId`.

### 6.5 Tela 3 — `/admin/usuarios/:id` (Detalhe / Edição)

**Header com avatar grande, nome, e-mail, badge de status e role.**

**3 cards horizontais (desktop) / acordeão (mobile):**

1. **Perfil**
   - Editar: nome, especialidade, clínica, telefone, avatar.
   - Botão `Salvar alterações` (chama `admin-update-user`).

2. **Segurança**
   - "Última troca de senha: 3 dias atrás"
   - Botão `🔑 Resetar Senha` → abre `ResetPasswordModal`:
     - Campo nova senha + gerador.
     - Checkbox "Forçar troca no próximo login".
     - Após salvar → modal mostra senha gerada com botão copiar.

3. **Status da conta**
   - Toggle grande: **Ativo / Desativado**.
   - Texto explicativo: *"Desativar impede o login mas preserva todos os dados clínicos. A conta pode ser reativada a qualquer momento."*
   - Sem botão de "Excluir conta" — em substituição, texto: *"Por política de retenção, contas não podem ser excluídas. Use **Desativar** para suspender o acesso."*

4. **(super_admin only)** Card de **Permissões**:
   - Dropdown role: `user` / `admin` / `super_admin` (não pode rebaixar a si mesmo).

5. **Histórico** (timeline simples, últimos 10 eventos do `admin_audit_log` para este target).

### 6.6 Tela 4 — `/admin/auditoria`

Tabela cronológica reversa com filtros (ator, ação, target, data range). Cada linha:
```
2026-05-13 14:32 · super_admin@medbriefing.com · DESATIVOU · dr.joao@... · IP 187.x.x.x
```
Botão "Exportar CSV" (super_admin).

### 6.7 Tela 5 — `/admin/configuracoes`
Configurações pessoais do admin logado (mesma estrutura da SettingsPage atual, mas isolada).

### 6.8 Estados de UI obrigatórios
Cada tela precisa cobrir:
- **Loading** (skeleton da tabela, não spinner cheio)
- **Empty** ("Nenhum usuário cadastrado ainda. [+ Criar primeiro usuário]")
- **Error** (banner vermelho com retry)
- **Permission denied** (redirect + toast)

### 6.9 Componentes reutilizáveis a criar

| Componente | Props essenciais |
|-----------|------------------|
| `<StatusBadge status="active"\|"inactive" />` | mostra pílula colorida |
| `<RoleBadge role="user"\|"admin"\|"super_admin" />` | pílula com ícone |
| `<UserAvatar url? name />` | reutilizar lógica do Sidebar |
| `<PasswordInput showStrength />` | medidor visual de força |
| `<ConfirmDialog title body danger? onConfirm />` | para todas ações destrutivas |
| `<CopyableField value label />` | para credenciais geradas |

---

## 7. Fluxos Críticos (sequence diagrams)

### 7.1 Login com redirect por role
```
LoginPage → supabase.auth.signInWithPassword
        ← session
useAuth.loadProfile() → SELECT profiles WHERE id=auth.uid()
        ← { role, is_active }
App routing:
   if !is_active → signOut + toast "Conta desativada"
   else if role='user'       → /dashboard
   else if role IN admin set → /admin
```

### 7.2 Criar usuário (admin)
```
AdminCreateUserPage.submit()
   → fetch('/functions/v1/admin-create-user', { headers: Authorization: Bearer <jwt> })
        Edge Function:
          1. verify JWT → caller
          2. SELECT role FROM profiles WHERE id=caller → confirma admin
          3. supabaseAdmin.auth.admin.createUser({ email, password, email_confirm: true })
          4. INSERT INTO profiles { ..., role:'user', created_by:caller.id }
          5. INSERT INTO admin_audit_log
          6. (opcional) enviar e-mail de boas-vindas
   ← { ok: true, user_id }
UI → toast "Conta criada" + redirect /admin/usuarios/:novoId
```

### 7.3 Desativar usuário
```
Toggle ON → OFF
   → ConfirmDialog "Desativar Dr. João?"
   → fetch('/functions/v1/admin-set-active', { user_id, is_active: false })
        Edge Function:
          1-2. validate caller
          3. UPDATE profiles SET is_active=false, deactivated_at=NOW(), deactivated_by=caller.id
              (trigger registra audit automaticamente)
          4. supabaseAdmin.auth.admin.updateUserById(target, { ban_duration: '876000h' })
   ← ok
UI → badge muda, toast "Conta desativada"
```

### 7.4 Reset de senha
```
ResetPasswordModal.submit({ new_password })
   → fetch('/functions/v1/admin-reset-password', { user_id, new_password })
        Edge Function:
          1-2. validate
          3. supabaseAdmin.auth.admin.updateUserById(target, { password: new_password })
          4. UPDATE profiles SET last_password_reset_at = NOW()
          5. INSERT INTO admin_audit_log (action='reset_password')
   ← ok
UI → mostra senha em <CopyableField /> + instrução de comunicar manualmente
```

---

## 8. Segurança — Checklist OWASP

| Risco | Mitigação |
|-------|-----------|
| **Broken Access Control** | RLS + AdminRoute guard + Edge Function double-check |
| **Privilege Escalation** | `WITH CHECK` impede user alterar próprio role · super_admin não pode demitir a si mesmo |
| **Service-role leak** | Service-role **nunca** sai do server (Edge Function) — frontend só recebe anon key |
| **Audit tampering** | `admin_audit_log` bloqueia UPDATE/DELETE para qualquer role · INSERT só via service_role |
| **Account enumeration** | RLS bloqueia user comum de listar profiles · admin comum não vê super_admins |
| **Hard delete** | Policy `FOR DELETE USING(false)` + `REVOKE DELETE` + ausência de edge function |
| **Weak passwords** | Validação Zod client + Supabase password policy server-side (mínimo 8, força forte) |
| **CSRF** | Edge Functions exigem `Authorization: Bearer <JWT>` (não cookie) |
| **Brute force** | Supabase já aplica rate-limit no `signInWithPassword`; adicional: rate-limit nas Edge Functions por IP |
| **LGPD** | Auditoria registra IP + UA · campo `deactivated_by` permite rastreio · não armazena dados clínicos no painel admin |

---

## 9. Roadmap de Implementação (fases)

### Fase 1 — Backend (1.5 dias)
- [ ] Criar migration `20260513000000_admin_panel_schema.sql`.
- [ ] Rodar `supabase db push` em ambiente dev.
- [ ] Provisionar primeiro `super_admin` via UPDATE manual.
- [ ] Implementar 5 Edge Functions (`admin-create-user`, `admin-update-user`, `admin-reset-password`, `admin-set-active`, `admin-set-role`).
- [ ] Configurar env vars `SUPABASE_SERVICE_ROLE_KEY` no Supabase Functions.
- [ ] Testes manuais via cURL/Postman (criar, listar, desativar, resetar, promover).

### Fase 2 — Roteamento e guards (0.5 dia)
- [ ] Atualizar `useAuth` para expor `role` e `is_active`.
- [ ] Criar `AdminRoute.tsx` e ajustar `PrivateRoute` para barrar admin.
- [ ] Redirect por role após signin.
- [ ] Bloquear acesso de `is_active=false` (signOut imediato + toast).

### Fase 3 — Layout e Sidebar admin (0.5 dia)
- [ ] `AdminLayout.tsx` (com faixa "ADMIN" no topo).
- [ ] `AdminSidebar.tsx` (4 itens + perfil + sair).

### Fase 4 — Páginas (2 dias)
- [ ] `AdminUsersPage` (tabela + filtros + stats).
- [ ] `AdminCreateUserPage` (form + gerador de senha + modal sucesso).
- [ ] `AdminUserDetailPage` (3 cards + modais).
- [ ] `AdminAuditPage` (tabela + filtros + export CSV).
- [ ] `AdminSettingsPage`.

### Fase 5 — Polimento (0.5 dia)
- [ ] Loading skeletons, empty states, error banners.
- [ ] Toasts de confirmação em todas as ações.
- [ ] Validações Zod nos formulários.
- [ ] Acessibilidade (labels, ARIA, foco visível).
- [ ] Responsive (mobile-first; tabela vira lista em <md).

### Fase 6 — QA e Deploy (0.5 dia)
- [ ] Smoke test do fluxo completo (criar → editar → desativar → reativar → resetar senha).
- [ ] Validar que admin **não** consegue deletar (tentar via SQL Editor com JWT do admin).
- [ ] Validar que user comum não acessa `/admin`.
- [ ] Validar que admin desativado é deslogado.
- [ ] Conferir audit log preenchido em cada ação.
- [ ] Deploy edge functions: `supabase functions deploy admin-create-user` (e demais).
- [ ] Deploy frontend (Vercel).

**Estimativa total:** ~5 dias úteis de um dev pleno.

---

## 10. Decisões em aberto (precisam confirmação)

1. **Admin vê dados clínicos dos médicos?**
   Recomendação: **NÃO** (LGPD). Confirmar antes de criar policies de leitura cross-user em `recordings`/`patients`/etc.

2. **E-mail de boas-vindas automático?**
   Ao criar conta, disparar e-mail com link mágico + senha temporária? Requer SMTP configurado no Supabase ou edge function chamando Resend/SendGrid.

3. **2FA para admins?**
   Não está no escopo agora, mas Supabase já suporta MFA TOTP — pode ser exigido apenas para roles `admin`/`super_admin` em versão futura.

4. **Quantos super_admins?**
   Sugestão: máximo 2 (fundador + backup). Resto fica como `admin`.

5. **Política de senha**
   Mínimo 8 caracteres já é o padrão Supabase. Subir para 12 + complexidade obrigatória?

6. **Soft-delete vs deactivate**
   Confirmado: **deactivate apenas** — sem soft-delete (nem coluna `deleted_at` em profiles). Dados permanecem para sempre, status apenas alterna `is_active`.

---

## 11. Anexos

### 11.1 Variáveis de ambiente necessárias

**Frontend (`.env`)**
```
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
```

**Supabase Functions (definido no painel Supabase)**
```
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...   # NUNCA expor no client
```

### 11.2 Comandos de operação

```bash
# Aplicar schema
supabase db push

# Deploy edge functions
supabase functions deploy admin-create-user
supabase functions deploy admin-update-user
supabase functions deploy admin-reset-password
supabase functions deploy admin-set-active
supabase functions deploy admin-set-role

# Bootstrap primeiro super_admin (uma vez, no SQL Editor)
UPDATE public.profiles
SET role = 'super_admin'
WHERE email = 'fundador@medbriefing.com';
```

### 11.3 Mapa de arquivos a criar/alterar

| Arquivo | Ação |
|---------|------|
| `supabase/migrations/20260513000000_admin_panel_schema.sql` | **criar** |
| `supabase/functions/admin-create-user/index.ts` | **criar** |
| `supabase/functions/admin-update-user/index.ts` | **criar** |
| `supabase/functions/admin-reset-password/index.ts` | **criar** |
| `supabase/functions/admin-set-active/index.ts` | **criar** |
| `supabase/functions/admin-set-role/index.ts` | **criar** |
| `src/App.tsx` | **alterar** (rotas) |
| `src/hooks/useAuth.ts` | **alterar** (expor role/is_active) |
| `src/lib/supabase-types.ts` | **alterar** (novos campos em profiles + tabela audit) |
| `src/lib/admin-service.ts` | **criar** |
| `src/components/admin/AdminLayout.tsx` | **criar** |
| `src/components/admin/AdminSidebar.tsx` | **criar** |
| `src/components/admin/AdminRoute.tsx` | **criar** |
| `src/components/admin/UserTable.tsx` | **criar** |
| `src/components/admin/ResetPasswordModal.tsx` | **criar** |
| `src/components/admin/DeactivateModal.tsx` | **criar** |
| `src/components/admin/StatusBadge.tsx` | **criar** |
| `src/components/admin/RoleBadge.tsx` | **criar** |
| `src/pages/admin/AdminUsersPage.tsx` | **criar** |
| `src/pages/admin/AdminCreateUserPage.tsx` | **criar** |
| `src/pages/admin/AdminUserDetailPage.tsx` | **criar** |
| `src/pages/admin/AdminAuditPage.tsx` | **criar** |
| `src/pages/admin/AdminSettingsPage.tsx` | **criar** |

---

**FIM DO PLANO** — pronto para revisão e início da Fase 1.
