-- ============================================================================
-- Google Calendar integration + WhatsApp templates
-- ----------------------------------------------------------------------------
-- NÃO aplicar automaticamente — revisar antes de rodar (supabase db push / SQL editor).
-- Padrão idempotente (IF NOT EXISTS) seguindo as demais migrations do projeto.
--
-- Tabelas:
--   • user_integrations  → tokens OAuth do Google por usuário (lidos só por Edge Functions)
--   • whatsapp_templates → mensagens pré-montadas do fast link, por usuário
-- View:
--   • my_integration_status → expõe ao frontend o status SEM tokens
-- ============================================================================

-- ── user_integrations ─────────────────────────────────────────────────────────
create table if not exists public.user_integrations (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  provider         text not null default 'google',
  account_email    text,
  access_token     text,
  refresh_token    text,
  scope            text,
  token_expires_at timestamptz,
  status           text not null default 'connected', -- connected | expired | disconnected
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- 1 integração por usuário/provider (necessário para o upsert do callback OAuth)
create unique index if not exists user_integrations_user_provider_uidx
  on public.user_integrations (user_id, provider);

alter table public.user_integrations enable row level security;

-- IMPORTANTE: os tokens NUNCA são expostos ao cliente.
-- O frontend lê apenas a view my_integration_status (abaixo).
-- As Edge Functions acessam a tabela com a service role (ignora RLS).
-- A única policy de cliente permitida é DELETE do próprio registro (desconectar).
drop policy if exists "owner_can_delete_integration" on public.user_integrations;
create policy "owner_can_delete_integration"
  on public.user_integrations
  for delete
  using (auth.uid() = user_id);

-- View segura: status sem tokens, já filtrada pelo usuário logado.
create or replace view public.my_integration_status as
  select
    user_id,
    provider,
    account_email,
    status,
    token_expires_at,
    updated_at
  from public.user_integrations
  where user_id = auth.uid();

-- ── whatsapp_templates ─────────────────────────────────────────────────────────
create table if not exists public.whatsapp_templates (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  name       text not null,
  body       text not null, -- suporta variáveis {{nome}} {{data}} {{hora}}
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.whatsapp_templates enable row level security;

drop policy if exists "owner_rw_templates" on public.whatsapp_templates;
create policy "owner_rw_templates"
  on public.whatsapp_templates
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ── (Fase 2, opcional) vínculo manual evento ↔ paciente ───────────────────────
-- Descomente quando precisar memorizar vínculos que o match automático não cobre.
-- create table if not exists public.calendar_event_links (
--   id              uuid primary key default gen_random_uuid(),
--   user_id         uuid not null references auth.users(id) on delete cascade,
--   google_event_id text not null,
--   patient_id      uuid,
--   created_at      timestamptz not null default now(),
--   unique (user_id, google_event_id)
-- );
-- alter table public.calendar_event_links enable row level security;
-- create policy "owner_rw_event_links" on public.calendar_event_links
--   for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
