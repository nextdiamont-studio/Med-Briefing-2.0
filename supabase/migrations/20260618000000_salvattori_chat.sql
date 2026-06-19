-- ============================================================================
-- Salvattori IA — histórico de conversas (persistência server-side, opcional)
-- ----------------------------------------------------------------------------
-- NÃO aplicada por padrão. Hoje o chat persiste em localStorage (100% local).
-- Aplique esta migration quando quiser sincronizar o histórico entre dispositivos
-- e então trocar a persistência de src/lib/salvattori-service.ts para o Supabase.
-- Espelha o padrão de chat_conversas/chat_mensagens, adaptado ao multitenant
-- (RLS por user_id, como nas demais tabelas do projeto).
-- ============================================================================

-- Conversas ------------------------------------------------------------------
create table if not exists public.salvattori_conversas (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  titulo      text not null default 'Nova conversa',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_salvattori_conversas_user
  on public.salvattori_conversas (user_id, updated_at desc);

-- Mensagens ------------------------------------------------------------------
create table if not exists public.salvattori_mensagens (
  id           uuid primary key default gen_random_uuid(),
  conversa_id  uuid not null references public.salvattori_conversas(id) on delete cascade,
  role         text not null check (role in ('user', 'assistant')),
  content      text not null,
  created_at   timestamptz not null default now()
);

create index if not exists idx_salvattori_mensagens_conversa
  on public.salvattori_mensagens (conversa_id, created_at);

-- RLS ------------------------------------------------------------------------
alter table public.salvattori_conversas enable row level security;
alter table public.salvattori_mensagens enable row level security;

-- Conversas: dono total.
create policy "salvattori_conversas_owner_select" on public.salvattori_conversas
  for select using (auth.uid() = user_id);
create policy "salvattori_conversas_owner_insert" on public.salvattori_conversas
  for insert with check (auth.uid() = user_id);
create policy "salvattori_conversas_owner_update" on public.salvattori_conversas
  for update using (auth.uid() = user_id);
create policy "salvattori_conversas_owner_delete" on public.salvattori_conversas
  for delete using (auth.uid() = user_id);

-- Mensagens: seguem a conversa-pai (acesso via FK ao dono).
create policy "salvattori_mensagens_owner_select" on public.salvattori_mensagens
  for select using (
    exists (
      select 1 from public.salvattori_conversas c
      where c.id = conversa_id and c.user_id = auth.uid()
    )
  );
create policy "salvattori_mensagens_owner_insert" on public.salvattori_mensagens
  for insert with check (
    exists (
      select 1 from public.salvattori_conversas c
      where c.id = conversa_id and c.user_id = auth.uid()
    )
  );
create policy "salvattori_mensagens_owner_delete" on public.salvattori_mensagens
  for delete using (
    exists (
      select 1 from public.salvattori_conversas c
      where c.id = conversa_id and c.user_id = auth.uid()
    )
  );
