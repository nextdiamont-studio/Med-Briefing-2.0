# Plano — Nova Função "Relacionamento"

> **Modo:** Prévia visual (mock data, sem persistência) para você aprovar antes de integrar com Supabase
> **Posição na sidebar:** Entre Protocolo e Scripts
> **Identidade visual:** Pabau cyan (`#1AB4D7`) com toques de rosa/coral para datas afetivas

---

## 1. Conceito da feature

**"Relacionamento"** é um CRM leve focado em manter conexão pós-consulta com pacientes. Não é prontuário médico — é o lembrete humano: aniversários, retornos, follow-ups, datas afetivas (1 ano de procedimento, etc).

**Por que faz sentido:**
- Pacientes que sentem cuidado pessoal têm 3× mais chance de retorno
- Aniversário com mensagem da clínica gera percepção de relacionamento, não de transação
- Lembrete automático de retornos evita sumiço silencioso (paciente esquece, clínica esquece, vínculo morre)

---

## 2. Modelo de dados (estrutura mock para a prévia)

```ts
interface Patient {
  id: string
  name: string
  avatar?: string         // opcional, fallback iniciais
  phone?: string
  email?: string
  birthday?: string       // ISO 'YYYY-MM-DD' — recorrente anual
  notes?: string          // observações livres
  createdAt: string
  importantDates: ImportantDate[]
  status: 'active' | 'archived'
}

interface ImportantDate {
  id: string
  patientId: string
  type: 'birthday' | 'return' | 'procedure_anniversary' | 'custom'
  label: string           // "Próximo retorno", "Aniversário Botox", etc.
  date: string            // ISO date
  recurring: boolean      // true para anuais (aniversário, etc.)
  alertDaysBefore: number // 1, 3, 7, 14, 30
  notes?: string
  procedureRelated?: string  // "Rinoplastia", "Botox" — opcional
}
```

**Computed (derivado):**
- `daysUntil`: dias até a próxima ocorrência (considera recorrência)
- `urgency`: `overdue` | `today` | `soon` (≤alertDaysBefore) | `upcoming` | `far`
- `nextOccurrence`: próxima data Date object

---

## 3. Estrutura da página `/relacionamento`

### 3.1 Header

```
[Título 30px bold] Relacionamento
[Subtítulo 15px muted] Mantenha conexão com seus pacientes

[Botão direita] + Novo Paciente   (bg #1AB4D7)
```

### 3.2 Stats cards (4 colunas)

| Card | Métrica | Ícone | Cor |
|------|---------|-------|-----|
| Total de Pacientes | quantidade | `Users` | brand `#1AB4D7` |
| Aniversários este mês | count | `Cake` | rosa `#EC4899` |
| Retornos próximos (7d) | count | `Calendar` | warn `#F59E0B` |
| Datas vencidas | count | `AlertTriangle` | error `#EF4444` |

### 3.3 Painel de alertas (acima da lista)

Lista compacta de **próximas datas** (próximos 30 dias) ordenadas por urgência:

```
┌──────────────────────────────────────────────────┐
│ 🎂 Amanda Pereira — Aniversário                  │
│    em 2 dias · 06/05/2026          [Ligar] [ ✓ ] │
├──────────────────────────────────────────────────┤
│ 🔄 Bruno Machado — Retorno Botox                 │
│    em 5 dias · 11/05/2026          [Ligar] [ ✓ ] │
├──────────────────────────────────────────────────┤
│ ⚠ Carla Souza — Retorno Rinoplastia              │
│    VENCIDO há 2 dias                [Ligar] [ ✓ ] │
└──────────────────────────────────────────────────┘
```

- Cada linha = `border-left` semântico (verde/âmbar/vermelho conforme urgência)
- Botão `[Ligar]` abre `tel:` com o telefone
- Botão `[✓]` marca como cumprido (remove do alerta, sem deletar a data)
- Limit de 5 visíveis + "Ver todas" se houver mais

### 3.4 Lista de pacientes

**Filtros (linha):**
- Search input com ícone `Search` — "Buscar paciente..."
- Select status: Todos / Ativos / Arquivados
- Select ordenação: Próxima data / Nome / Recente

**Grid 3 colunas (cards Pabau Elevated):**

```
┌─────────────────────────────┐
│ [Avatar]  Amanda Pereira    │
│           34 anos           │
│                             │
│ 🎂 Aniversário · em 2 dias  │
│ 🔄 Retorno · em 30 dias     │
│                             │
│ 📞 (11) 98765-4321          │
│ ✉  amanda@email.com         │
│                             │
│ [Ver detalhes] [⋮]          │
└─────────────────────────────┘
```

**Indicador visual no card:**
- Se há data nos próximos 7 dias: borda esquerda colorida (rosa/âmbar/vermelho)
- Se há data vencida: badge vermelha pulsante no topo

### 3.5 Empty state

```
[Ícone Heart 48px brand]
Nenhum paciente cadastrado
Comece adicionando seu primeiro paciente para
manter o relacionamento ativo após a consulta.

[+ Adicionar Primeiro Paciente]
```

---

## 4. Modal — Novo / Editar Paciente

**Padrão Pabau Modal** (overlay backdrop-blur, modal radius-24 shadow-xl, max-w 600px)

### Seções do form

**Bloco 1 — Informações pessoais:**
- Nome completo *
- Telefone (formato BR `(00) 00000-0000`)
- E-mail
- Aniversário (date picker)

**Bloco 2 — Datas importantes (lista dinâmica):**

Cada item é um row com:
- Tipo (select): Retorno / Aniversário de procedimento / Personalizada
- Label (input — auto-preenche conforme tipo)
- Data (date picker)
- Recorrente anual (toggle)
- Alertar (select): 1 dia antes / 3 dias antes / 7 dias antes / 14 dias antes / 30 dias antes
- Procedimento relacionado (input, opcional)
- Botão [🗑 remover linha]

Botão `[+ Adicionar data]` abaixo da lista

**Bloco 3 — Observações:**
- Textarea livre

**Footer:**
- Botão "Cancelar" (outlined)
- Botão "Salvar" (bg `#1AB4D7`)

---

## 5. Drawer/Modal — Ver Detalhes do Paciente

Ao clicar em "Ver detalhes" no card:

**Header do drawer:**
- Avatar grande (64px)
- Nome + idade
- Badge status (Ativo/Arquivado)
- Botões: Editar, Arquivar, Excluir

**Tabs:**
1. **Informações** — todos os dados cadastrados
2. **Datas** — timeline visual com todas as datas (passadas + futuras)
3. **Histórico de alertas** — log do que foi disparado e marcado como cumprido

**Footer:**
- Próxima data destacada com countdown ao vivo

---

## 6. Lógica de cálculo de urgência

```ts
function getUrgency(date: ImportantDate): Urgency {
  const next = computeNextOccurrence(date)  // considera recurring
  const days = differenceInDays(next, today)

  if (days < 0) return 'overdue'
  if (days === 0) return 'today'
  if (days <= date.alertDaysBefore) return 'soon'
  if (days <= 30) return 'upcoming'
  return 'far'
}
```

**Cores por urgência:**
| Urgência | Cor | Bg |
|----------|-----|-----|
| `overdue` | `#EF4444` | `#FEE2E2` |
| `today` | `#EC4899` | `#FCE7F3` |
| `soon` | `#F59E0B` | `#FEF3C7` |
| `upcoming` | `#1AB4D7` | `#E0F7FB` |
| `far` | `#6B7A7D` | `#F0F8FA` |

---

## 7. Integração com a aplicação

### 7.1 Sidebar
- Adicionar item entre Protocolo e Scripts
- Ícone: `Heart` ou `HandHeart` (Lucide)
- Label: "Relacionamento"
- Rota: `/relacionamento`

### 7.2 App.tsx
- Adicionar rota `<Route path="/relacionamento" element={<RelacionamentoPage />} />` dentro do PrivateRoute

### 7.3 Dashboard (futuro, não nessa prévia)
- Adicionar card "Próximas datas" puxando dos pacientes cadastrados

---

## 8. Mock data para a prévia

6 pacientes fictícios com datas variadas para demonstrar todas as urgências:

```ts
const MOCK_PATIENTS = [
  // 1 com aniversário hoje
  // 1 com retorno vencido (overdue)
  // 1 com retorno em 2 dias (soon)
  // 1 com aniversário em 15 dias (upcoming)
  // 1 com aniversário de procedimento em 60 dias (far)
  // 1 sem datas próximas
]
```

Os dados ficam em `useState` no nível da page — **nada vai pro Supabase nessa prévia**. Quando você aprovar o visual, fazemos a integração com tabelas no banco.

---

## 9. Arquivos a criar/modificar

| Arquivo | Tipo | Ação |
|---------|------|------|
| `src/pages/RelacionamentoPage.tsx` | Novo | Página principal completa |
| `src/components/relacionamento/PatientCard.tsx` | Novo | Card de paciente |
| `src/components/relacionamento/PatientFormModal.tsx` | Novo | Modal de criar/editar |
| `src/components/relacionamento/PatientDetailDrawer.tsx` | Novo | Drawer de detalhes |
| `src/components/relacionamento/AlertsPanel.tsx` | Novo | Painel de próximas datas |
| `src/components/relacionamento/types.ts` | Novo | Tipos TS |
| `src/components/relacionamento/mock-data.ts` | Novo | Dados fake para prévia |
| `src/components/relacionamento/utils.ts` | Novo | computeNextOccurrence, getUrgency |
| `src/components/Sidebar.tsx` | Modificar | Adicionar item Relacionamento |
| `src/App.tsx` | Modificar | Adicionar rota |

**Nenhum arquivo de lógica de negócio existente é tocado.** A prévia é um módulo isolado.

---

## 10. O que fica de fora desta prévia (próxima fase)

Itens que ficam para depois da sua aprovação visual:

- ❌ Tabelas Supabase (`patients`, `important_dates`, `relationship_alerts_log`)
- ❌ Service de persistência (`relacionamento-service.ts`)
- ❌ Notificações push/email reais (apenas visual no app)
- ❌ Integração com WhatsApp para envio automático de mensagens
- ❌ Vínculo com Briefings/Análises existentes
- ❌ Importação em massa via CSV

Tudo isso vira backlog quando você aprovar o conceito visual.

---

## 11. Estimativa

- Prévia (esse plano): ~3-4h
- Integração com Supabase + tipos finais: ~3h
- Notificações reais (push browser API): ~2h

---

## 12. Antes de começar

**Confirmar com você:**

1. **Posição na sidebar:** entre **Protocolo e Scripts** ✓ (alinhado com sua mensagem)
2. **Ícone preferido:** `Heart` (coração) ou `HandHeart` (mão com coração)? Tendo `Heart` como default
3. **Cor temática:** brand `#1AB4D7` com acentos rosa para aniversários, ou cor diferente?
4. **Formato da página:** página standalone como descrita, ou abrir como drawer dentro de outra?
5. **Multi-doctor:** cada usuário vê só os pacientes dele (assim será)

**Se aprovar como está, sigo direto para a implementação da prévia.**

---

*Plano criado em 2026-05-06 · Prévia mock-only · Sem backend · ~10 arquivos novos*
