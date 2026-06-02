# Unificação de CRM — Relacionamento → Pacientes (CRM)

> Documento de planejamento. **Não commitado.** Consolida a análise de
> viabilidade, os dados reais lidos do banco e o plano faseado para unificar a
> funcionalidade de **Relacionamento** dentro do **CRM do Paciente**, eliminando
> o cadastro duplicado.
>
> Projeto Supabase: **Med Briefing** (`pjbthsrnpytdaivchwqe`).
> Data da análise: 30/05/2026.

---

## 1. Problema

Hoje o mesmo paciente da vida real pode existir **duas vezes**, em sistemas
paralelos que não se conversam:

| | **Relacionamento** | **Pacientes (CRM)** |
|---|---|---|
| Página | `RelacionamentoPage.tsx` | `PacientesPage` + `PainelPacientePage` |
| Serviço | `relacionamento-service.ts` | `gestao-service.ts` |
| Tabelas | `relacionamento_patients`, `relacionamento_important_dates`, `relacionamento_dismissed_alerts` | `patients`, `finance_transactions`, `crm_procedures`, `patient_report_links` |
| Tipo TS | `Patient` (próprio) | `MockPatient` (próprio) |
| Foco | datas importantes, aniversários, alertas de retorno | LTV, financeiro, procedimentos, relatórios DISC/SPIN/Plano |

**Consequência:** o doutor faz **dois cadastros** para o mesmo paciente, e os
dados (telefone, e-mail) podem divergir entre as bases.

---

## 2. Descoberta-chave: a "ponte" já existe no banco

Investigando a migration `20260518000000_crm_gestao_panel.sql`, metade do
trabalho de integração **já foi feito**:

- A tabela `patients` (CRM) **já tem** as colunas: `birthday`, `first_visit_at`,
  `imported_from`, `imported_from_id`.
- Existe a função RPC **`import_lead_to_patient`** (idempotente) que importa um
  paciente do Relacionamento para o CRM.
- Existe a tabela **`patient_imports_log`** que registra o vínculo
  `relacionamento_patient ↔ patient` e evita duplicação em reimportações.
- O front **já consome** isso: `fetchRelacionamentoLeads()` +
  `importLeadFromRelacionamento()` no `gestao-service.ts` (botão "Importar do
  Relacionamento").

**Tradução:** o sistema já reconhece os dois mundos e já tem o mecanismo de
juntá-los. Falta **fluir o cadastro** e **trazer as datas/alertas para dentro do
painel** — não construir a fundação.

### O que a RPC `import_lead_to_patient` faz
- Copia `name`, `phone`, `birthday`, `notes` do Relacionamento para `patients`.
- Marca `imported_from = 'relacionamento'` e guarda `imported_from_id`.
- Grava em `patient_imports_log` (idempotente — não duplica se rodar de novo).
- **NÃO copia** as `relacionamento_important_dates` (datas recorrentes de
  retorno/aniversário-custom). Isso fica como tratamento à parte.

---

## 3. Dados reais lidos do banco (somente leitura — 30/05/2026)

### 3.1 Panorama geral
| Métrica | Valor |
|---|---|
| Perfis (contas) totais | 42 |
| Contas ativas | 27 |
| Pacientes no CRM (total) | 40 |
| Pacientes no CRM (ativos) | 29 |
| Pacientes no Relacionamento | **2** |

### 3.2 Médicos que usaram o Relacionamento
| Médico | E-mail | Plano | Pac. Rel | Datas | Pac. CRM | Já importados |
|---|---|---|---|---|---|---|
| Dr. Felipe Alcântara | lemescoprodutor@gmail.com | full | 1 | 1 | 7 | 0 |
| Dr. Luiz Júnior | luizjrpkk@gmail.com | full | 1 | 0 | 1 | 0 |

### 3.3 Leitura dos números
1. **Uso baixíssimo do Relacionamento** — apenas 2 registros no sistema todo.
2. **A ponte nunca foi usada** (`importados = 0`) — ninguém migrou ainda.
3. **O CRM é a base principal** (Dr. Felipe tem 7 no CRM vs 1 no Relacionamento).
4. **Confirmada a duplicação**: bases vivem separadas, casadas só por nome.

### 3.4 Integridade (relatório de quebra de dados)
Verificações **sem nenhum problema** (0 ocorrências):
- Paciente Relacionamento órfão de perfil
- Paciente (CRM/Rel) ligado a conta inativa
- Datas importantes sem paciente
- Paciente sem nome / sem `user_id`
- Perfil sem `plan` ou com `plan` inválido (migration do Start íntegra ✅)
- Transações / procedimentos / vínculos de relatório / log de import órfãos

**Único achado:** `crm_patient_sem_profile = 2` — 2 pacientes no CRM cujo
`user_id` não corresponde a perfil existente (provável resquício de usuário de
teste deletado / dado de seed antigo). **Não afeta contas ativas** nem o plano
Start, e **não afeta** os 2 pacientes de Relacionamento (que têm perfil válido).

### 3.5 Conclusão de viabilidade
Como há **só 2 pacientes** de Relacionamento e **zero importações**, o risco de
migração é **mínimo**. A Fase 3 (consolidação), antes vista como "risco maior",
na prática mexeria em ~2 linhas — é trivial. O baixo uso da tela separada
**reforça** a decisão de unificar.

---

## 4. Ganho esperado

- **1 cadastro só** por paciente (fim da duplicação).
- Aniversário/retorno/alertas aparecem **na ficha do paciente**, junto de LTV,
  procedimentos e relatórios → visão 360º real.
- Menos divergência de dados entre as bases.
- Produto mais coeso, especialmente para o **plano Start** (gestão + perfil).
- Descontinuação de uma tela que quase ninguém usa, sem dor de migração.

---

## 5. Plano de implementação (faseado)

Cada fase entrega valor sozinha e pode parar ali.

### Fase 1 — Aba "Relacionamento" no painel do paciente *(baixo risco, alto valor)*
- Nova aba em `PainelPacientePage` (junto de Mapeamento, Plano, Procedimentos,
  Financeiro).
- Mostra **datas importantes e alertas** do paciente, lendo de
  `relacionamento_*`, casando pelo vínculo (`patient_imports_log`) ou por nome
  (como o resto do painel já faz com `namesMatch`).
- **Somente leitura** — sem escrita, sem migration. Risco quase nulo.
- ✅ Entrega: o doutor vê o relacionamento dentro da ficha.

### Fase 2 — Cadastro unificado *(risco médio)*
- Ao criar paciente no CRM, oferecer os campos de relacionamento (aniversário,
  datas) e gravar via a RPC já existente — ou criar tudo em `patients` e
  espelhar.
- "Importar do Relacionamento" vira sugestão proativa
  (`fetchRelacionamentoLeads` já lista quem ainda não foi importado).
- ✅ Entrega: fim do cadastro duplicado para pacientes novos.

### Fase 3 — Consolidação / depreciação *(opcional, hoje trivial)*
- Migrar os `relacionamento_patients` históricos (apenas 2) para `patients`.
- A página Relacionamento standalone vira visão filtrada do CRM (ou é
  aposentada); o sininho de alertas passa a ler da base unificada.
- ✅ Entrega: uma única fonte da verdade.

**Recomendação:** começar pela **Fase 1** — ~80% do benefício percebido com
risco mínimo.

---

## 6. Como migrar os pacientes existentes (Relacionamento → CRM)

Três formas, da mais segura à mais automática:

| Forma | Como | Risco |
|---|---|---|
| **1. Pela tela** | Botão "Importar do Relacionamento" no CRM (fluxo oficial já testado) | Mínimo |
| **2. Chamar a RPC** | `SELECT import_lead_to_patient(...)` para os 2 pacientes | Baixo (idempotente) |
| **3. Script em massa** | `INSERT ... SELECT` de `relacionamento_patients` → `patients` | Maior (replica lógica manualmente) |

### ⚠️ Atenção: o que NÃO migra automaticamente
A RPC migra os **dados do paciente**, mas **não** as `important_dates`:
- Dr. Felipe tem **1 data importante** → não iria junto pela RPC atual.
- Dr. Luiz tem **0 datas** → nada a perder.

Para preservar as datas, é preciso um passo extra. A tabela `patients` tem
`birthday`, mas as demais datas recorrentes do Relacionamento ainda **não têm
campo equivalente** no CRM — o que conecta de volta à **Fase 1** (aba
Relacionamento) como o lar natural dessas datas.

---

## 7. Decisões em aberto (a resolver antes de implementar)

1. **Casamento paciente↔paciente:** hoje há dois caminhos no código — o formal
   (`patient_imports_log`, por UUID) e o informal (`namesMatch`, por nome). Para
   a Fase 1 dá para usar por nome (zero migration); para Fases 2-3 o correto é
   consolidar no por-UUID.
2. **Destino das `important_dates`:** criar tabela/coluna equivalente no CRM ou
   manter leitura de `relacionamento_*` via a nova aba.
3. **Futuro da tela standalone de Relacionamento:** manter como visão filtrada
   ou depreciar.
4. **Limpeza dos 2 pacientes CRM órfãos de perfil:** decidir se removê-los
   (fora do escopo desta unificação, mas anotado).

---

## 8. Arquivos relevantes (mapa para implementação)

| Camada | Arquivo |
|---|---|
| Página Relacionamento | `src/pages/RelacionamentoPage.tsx` |
| Serviço Relacionamento | `src/lib/relacionamento-service.ts` |
| Tipos Relacionamento | `src/components/relacionamento/types.ts` |
| Painel do paciente (abas) | `src/pages/PainelPacientePage.tsx` |
| Sub-páginas do painel | `src/pages/painel-paciente/PainelSubPages.tsx` |
| Serviço CRM + RPC import | `src/lib/supabase/gestao-service.ts` |
| Hooks de storage CRM | `src/lib/supabase/gestao-storage.ts` |
| Schema CRM + `import_lead_to_patient` | `supabase/migrations/20260518000000_crm_gestao_panel.sql` |
| Schema Relacionamento | `supabase/migrations/relacionamento_schema.sql` |

---

*Documento de planejamento — nenhuma alteração foi feita no banco ou no código
durante esta análise. Todas as consultas ao banco foram exclusivamente de
leitura (SELECT).*
