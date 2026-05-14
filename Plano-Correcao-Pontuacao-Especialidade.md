# Plano de Correção — Pontuação Mais Rígida em Especialidades Não-Estéticas

> **Status:** Planejamento (não implementado, sem commit)
> **Data:** 2026-05-14
> **Tipo:** Hotfix de qualidade da IA
> **Origem:** Feedback do cliente após deploy do commit `dd0d2df`

---

## 1. Resumo do problema

Após o deploy da feature de adaptação por especialidade, **médicos de especialidades não-estéticas** (nutrologistas, ginecologistas, etc.) e médicos com `profile.specialty` que **não casa exatamente com sinônimos de `estetica`** estão recebendo **notas sistematicamente mais baixas** nas análises de Venda Perdida e Venda Realizada.

O sintoma é o oposto do desejado: a IA não está apenas adaptando o **vocabulário** da análise à especialidade — ela está **penalizando** o médico por ter usado **táticas de venda consultiva** (que são justamente o que está sendo avaliado).

---

## 2. Causa raiz exata

O bloco de contexto da especialidade injetado pela função `buildSpecialtyContextBlock` (em `src/lib/specialty-context.ts:350-367`) contém instruções **proibitivas** que entram em conflito direto com a metodologia de avaliação do prompt principal.

### 2.1 Trecho problemático (citação literal)

`src/lib/specialty-context.ts:361-365`:

```
IMPORTANTE — REGRA DE ADAPTAÇÃO:
- NÃO assuma que a consulta é estética, dermatológica ou cosmética.
- Adapte TODAS as recomendações, scripts, dores, desejos e análises ao contexto de ${entry.label}.
- Se a especialidade do médico não for estética, NUNCA recomende protocolo estético facial,
  antes/depois de procedimentos estéticos, ou linguagem de "harmonização" — a menos que o paciente
  tenha trazido essa demanda específica na transcrição.
- Use a terminologia clínica adequada à especialidade ao escrever scripts e análises.
```

### 2.2 Por que isso causa pontuação punitiva

O prompt principal (`PERFORMANCE_ANALYSIS_PROMPT` em `src/lib/performance-analysis-service.ts`) avalia a consulta em 15 etapas que **incluem** táticas como:

| Etapa | Tática avaliada |
|-------|----------------|
| 10 | Comprovação com Casos e Resultados (mostrar **antes/depois**) |
| 11 | Apresentação do **Protocolo Personalizado** |
| 12 | **Ancoragem de Valor** (recapitulação de dores/desejos pré-preço) |
| 13 | **Técnica de Condição Especial + Abatimento** |
| 14 | Perguntas de **Fechamento** e Silêncio Estratégico |

Quando o bloco diz `NUNCA recomende protocolo estético facial`, a IA interpreta de duas formas, ambas erradas:

- **Leitura A (mais frequente):** "Se o médico fez apresentação de protocolo, ancoragem ou fechamento, está fazendo o que o contexto proibiu — logo, nota baixa."
- **Leitura B:** "A metodologia avaliada é estética; a especialidade não é estética; logo, a metodologia não se aplica e a execução é incorreta por princípio."

O **conflito semântico** é: o bloco fala da **execução** ("não recomende"), e a IA aplica isso à **avaliação** ("não premie quem recomendou"). Mesmo que o paciente tenha trazido demanda estética genuína, o "a menos que" no final do parágrafo é fácil de a IA ignorar quando há centenas de outras instruções no prompt.

### 2.3 Erro conceitual de design

A metodologia de avaliação das 15 etapas (Conexão, Investigação de Dores, Apresentação da Solução, Ancoragem, Fechamento) é **universal** — se aplica a **qualquer especialidade médica** que pratique venda consultiva. O que muda entre especialidades é:

- ✅ **Vocabulário** (protocolo nutrológico vs. estético, plano terapêutico vs. harmonização)
- ✅ **Tipos de prova social** (resultados laboratoriais vs. antes/depois fotográfico)
- ✅ **Linguagem do "valor"** (transformação metabólica vs. estética)

E **NÃO muda**:
- ❌ Os critérios de qualidade da execução de cada etapa
- ❌ A escala de pontuação (regras "Seja GENEROSO", mínimo 4 pontos, média ≥ 5.0 para Venda Perdida)
- ❌ A estrutura de feedback construtivo

O bloco atual conflate "vocabulário" com "metodologia" — é a raiz do problema.

---

## 3. Solução proposta

Refatorar o `buildSpecialtyContextBlock` para ser **descritivo, não prescritivo**:

- 🚫 Sai: instruções com `NÃO`, `NUNCA`, `PROIBIDO` que parecem regras de avaliação
- ✅ Entra: descrição contextual + afirmação explícita de que a metodologia é universal + instrução clara de adaptação só de **vocabulário**

### 3.1 Novo bloco proposto

```
## CONTEXTO DA ESPECIALIDADE MÉDICA

Você está analisando uma consulta de **{label}**.

Contexto desta especialidade (use APENAS para adaptar VOCABULÁRIO dos scripts e
exemplos — NÃO para alterar critérios de pontuação):

- Procedimentos/intervenções típicos: {typicalProcedures}
- Queixas comuns: {typicalPainPoints}
- Foco da consulta: {consultationFocus}

═══════════════════════════════════════════════════════════════════════════════
REGRA UNIVERSAL — A METODOLOGIA DE AVALIAÇÃO É A MESMA PARA TODAS AS ESPECIALIDADES
═══════════════════════════════════════════════════════════════════════════════

As 15 etapas da metodologia (Conexão, Investigação de Dores, Apresentação da
Solução, Ancoragem de Valor, Fechamento etc.) se aplicam a TODAS as especialidades
médicas que praticam consulta consultiva. A QUALIDADE da execução de cada etapa
é o que está sendo avaliado — NÃO a especialidade do médico.

✅ O QUE MUDA entre especialidades:
   - O vocabulário usado nos scripts e exemplos
   - Os tipos de prova social apropriados (laboratoriais, fotográficos, depoimentos)
   - A linguagem usada para descrever resultados ("plano terapêutico" vs "protocolo")

❌ O QUE NÃO MUDA:
   - Os critérios de pontuação (regra "Seja GENEROSO" abaixo continua valendo)
   - A estrutura das 15 etapas
   - A escala de notas 0-10
   - A regra de média mínima 5.0 para Venda Perdida

⚠️ INSTRUÇÃO CRÍTICA SOBRE PONTUAÇÃO:
NÃO baixe a nota de uma etapa porque o médico usou táticas comerciais (apresentação
de protocolo, ancoragem de valor, técnica de fechamento, antes/depois). Estas são
táticas LEGÍTIMAS de venda consultiva em qualquer especialidade médica — incluindo
{label}. Avalie a QUALIDADE da execução, NÃO a presença da tática em si.

Se o médico de {label} apresentou um protocolo, fez ancoragem ou usou técnica de
fechamento de forma BEM EXECUTADA, dê nota ALTA. Se executou MAL, dê nota baixa —
mas pelo motivo correto (má execução), não pela aderência ou não a um "viés
estético".

═══════════════════════════════════════════════════════════════════════════════
ADAPTAÇÃO DE VOCABULÁRIO NOS SCRIPTS DE CORREÇÃO
═══════════════════════════════════════════════════════════════════════════════

Quando você escrever scripts de correção ("o que deveria ter sido dito"):
- Use a terminologia adequada a {label}
- Substitua referências estéticas genéricas pela terminologia correta da especialidade
- Adapte os exemplos de prova social ao tipo apropriado para {label}

Mas mantenha a ESTRUTURA das técnicas (rapport, SPIN, ancoragem, fechamento)
intacta — elas são universais.
```

### 3.2 Variantes por especialidade

Manter o mesmo padrão acima para **TODAS** as especialidades, incluindo `estetica`. A única diferença entre elas continua sendo o conteúdo de `typicalProcedures`, `typicalPainPoints` e `consultationFocus` no catálogo.

Isso garante:
- Comportamento **uniforme** entre especialidades
- Para `estetica` → instrução é a mesma (não há regressão para médicos estéticos)
- Para `outra` → mesmo padrão, sem instruções proibitivas

### 3.3 Casos especiais a preservar

Atualmente, o catálogo tem instruções de tom em `consultationFocus` para psiquiatria/pediatria:

- Psiquiatria: *"NUNCA sugerir táticas de 'venda agressiva' — a relação terapêutica é o produto."*
- Pediatria: *"NÃO usar linguagem de venda agressiva — pais buscam confiança, não pressão."*

**Decisão:** estas duas devem permanecer porque são genuinamente relevantes ao contexto clínico dessas especialidades. Porém, devem ser reformuladas como **orientação de TOM dos scripts de correção**, não como regra de avaliação:

```
Foco da consulta (psiquiatria): "diagnóstico psiquiátrico + plano terapêutico.
Tom dos scripts de correção: extremamente acolhedor. Para ESTA especialidade,
táticas de pressão de venda devem ser substituídas por construção de vínculo
terapêutico nos scripts. Mas a METODOLOGIA de avaliação (Conexão, Investigação,
Apresentação da Solução, Fechamento) permanece a mesma — adaptada ao contexto."
```

---

## 4. Mudanças por arquivo

| Arquivo | Mudança | Risco |
|---------|---------|-------|
| `src/lib/specialty-context.ts` | Reescrever função `buildSpecialtyContextBlock` (linhas 350-367). Reescrever campos `consultationFocus` de `psiquiatria` e `pediatria` para serem descritivos, não prescritivos. | Baixo |
| `supabase/functions/_shared/specialty-context.ts` | Cópia idêntica (manter os dois em sync — comentário `AUTO-SYNC` já existe no header). | Baixo |
| `src/lib/__tests__/specialty-context.test.ts` | Atualizar testes T1.9, T1.bonus3, T1.bonus4 que esperavam strings antigas (`NÃO assuma que a consulta é estética`, `relação terapêutica`, `NÃO assuma viés estético`). | Baixo |
| `src/lib/__tests__/briefing-spin-service.vitest.test.ts` | Atualizar B2.1, B2.3, B2.4, B2.5 que verificam strings antigas. | Baixo |
| `src/lib/__tests__/performance-analysis-service.vitest.test.ts` | Atualizar P3.1, P3.4 que verificam strings antigas. | Baixo |
| `src/lib/__tests__/integration.vitest.test.ts` | Atualizar I3.B que verifica string antiga. | Baixo |

**Nenhuma mudança** em:
- `briefing-spin-service.ts` (caller do bloco, contrato inalterado)
- `performance-analysis-service.ts` (caller do bloco, contrato inalterado)
- `supabase/functions/generate-briefing/index.ts` (caller do bloco, contrato inalterado)
- Qualquer componente React (`AnalysisUploadModal`, `RecordingsPage`, etc.)
- Banco de dados (zero migrations, zero tabelas)
- Edge functions além de `generate-briefing` (legadas continuam intocadas)

---

## 5. Estratégia anti-quebra (CRÍTICO)

| Garantia | Como é cumprida |
|----------|-----------------|
| Médicos sem `specialty` preenchida → fallback `estetica` | Continua igual. Função `resolveSpecialty` não muda. |
| Médico estético com cadastro correto → mesmo prompt anterior à correção atual | **Não** será idêntico ao prompt original (commit `90d29e5`), mas será idêntico à versão pós-`dd0d2df` para `estetica` — que é o estado em produção desde o último deploy. |
| Médico não-estético → **agora não penaliza táticas comerciais** | Bloco proibitivo removido; substituído por afirmação explícita "metodologia é universal" |
| Schema JSON da resposta da IA | Inalterado. Nenhum testes de schema (B3.1, P4.1) precisará mudar. |
| 15 etapas | Inalteradas, todas continuam mencionadas. |
| Catálogo de 13 especialidades | Inalterado em IDs, sinônimos e estrutura. Só os campos `consultationFocus` de psiquiatria e pediatria mudam de tom. |
| Comportamento de fallback (`outra`) | Bloco fica neutro, não punitivo. Antes, "outra" tinha `NÃO assuma viés estético`. Agora, terá apenas o padrão universal sem regra negativa. |

### 5.1 Comparativo de comportamento por cenário

| Cenário | Antes do dd0d2df (legado) | Pós dd0d2df (atual) | Após esta correção |
|---------|---------------------------|---------------------|-------------------|
| Médico estético, `specialty` vazio | Notas normais | Notas normais (fallback `estetica`) | Notas normais |
| Médico estético, `specialty="Medicina Estética"` | Notas normais | Notas normais | Notas normais |
| Médico estético, `specialty="Médica esteta facial avançada"` | Notas normais | **Notas baixas (cai em `outra`)** ❌ | **Notas normais** ✅ |
| Médico nutrologista, `specialty="Nutrologia"` | Notas normais (mas vocabulário estético inadequado) | **Notas baixas** ❌ | **Notas normais + vocabulário adequado** ✅ |
| Médico de especialidade rara | Notas normais (vocabulário inadequado) | **Notas baixas** ❌ | **Notas normais + vocabulário neutro** ✅ |

A correção **resolve** os ❌ sem quebrar nenhum dos ✅ que já funcionavam.

---

## 6. Plano de testes

### 6.1 Testes unitários — atualizar 7 casos existentes

Os testes que verificam strings literais do bloco antigo precisam ser atualizados. A lógica de teste continua a mesma (verificar que o bloco contém o esperado), só muda o que se espera encontrar:

| Teste | Antes (esperava) | Depois (espera) |
|-------|------------------|-----------------|
| T1.9 | `/NÃO assuma que a consulta é estética/i` | `/METODOLOGIA.*UNIVERSAL/i` + `Nutrologia` |
| T1.bonus3 | `/relação terapêutica/i` | `/vínculo terapêutico/i` ou `/acolhedor/i` |
| T1.bonus4 | `/NÃO assuma viés estético/i` | `/METODOLOGIA.*UNIVERSAL/i` |
| B2.1 / B2.3 / B2.4 | Mesma família de strings | Strings novas equivalentes |
| P3.1 / P3.4 | Mesma família de strings | Strings novas equivalentes |
| I3.B | `/NÃO assuma que a consulta é estética/i` | `/METODOLOGIA.*UNIVERSAL/i` |

### 6.2 Testes unitários — adicionar 5 novos casos

Para garantir que a regressão não volte:

| # | Caso | Verificação |
|---|------|-------------|
| F1.1 | Bloco NÃO contém instruções proibitivas globais sobre táticas comerciais | `expect(block).not.toMatch(/NUNCA recomende protocolo/i)` |
| F1.2 | Bloco NÃO contém `NÃO assuma que a consulta é estética` | `expect(block).not.toMatch(/NÃO assuma que a consulta é estética/i)` |
| F1.3 | Bloco AFIRMA que metodologia é universal | `expect(block).toMatch(/METODOLOGIA.*UNIVERSAL/i)` |
| F1.4 | Bloco AFIRMA que adaptação é só de vocabulário | `expect(block).toMatch(/vocabul[áa]rio/i)` |
| F1.5 | Bloco AFIRMA explicitamente não penalizar táticas comerciais | `expect(block).toMatch(/NÃO baixe a nota.*táticas/i)` |

### 6.3 Testes de comparação A/B (semi-automático, manual)

Como vitest unitário **não** consegue testar o comportamento real da IA do Gemini (custaria tokens reais, é não-determinístico), proponho um script de validação manual:

**Script `scripts/test-scoring-ab.ts`** (a criar manualmente após a correção):
1. Pegar 3 transcrições já analisadas em produção (uma estética bem-executada, uma com erros médios, uma com falhas graves)
2. Para cada transcrição, rodar `buildPerformancePrompt` com 6 valores de `doctorSpecialty`:
   - `null` (fallback estética)
   - `"Medicina Estética"`
   - `"Nutrologia"`
   - `"Ginecologia"`
   - `"Cardiologia"`
   - `"Especialidade Inventada XYZ"` (cai em `outra`)
3. Para cada combinação, chamar Gemini real, extrair a pontuação média final
4. Imprimir tabela 3×6 com as médias

**Critério de sucesso A/B:**
- Variação entre especialidades para a **mesma transcrição** deve ser ≤ 0.5 ponto na média final
- A média para "Nutrologia" não deve ser sistematicamente mais baixa que para "Medicina Estética"

Esse script **não** deve ser commitado — é ferramenta de validação local, idealmente em `.gitignore`. Custo estimado: ~$0.50 USD por execução completa (18 chamadas ao Gemini 2.5 Flash).

### 6.4 Cenários de teste manual em produção (smoke test)

| # | Cenário | Resultado esperado |
|---|---------|-------------------|
| M1 | Logar com `specialty="Nutrologia"`. Analisar consulta de Venda Perdida com transcrição estética típica. | Média final entre 5.5 e 6.5 (igual a um médico estético analisando a mesma transcrição) |
| M2 | Logar com `specialty="Médica esteta facial avançada"` (texto não-canônico). Analisar consulta estética bem executada. | Média final normal (≥ 7.0). Não cair sistematicamente. |
| M3 | Logar com `specialty="Ginecologia"`. Analisar consulta de Venda Realizada. | Notas refletem qualidade da execução, NÃO punição por terminologia. Scripts de correção usam terminologia ginecológica. |
| M4 | Especialidades preservadas: psiquiatra analisa consulta. | Tom dos scripts continua acolhedor (preservar essa qualidade). |

### 6.5 Validação automática completa

```bash
pnpm test               # vitest — todos os 161+ testes devem passar
pnpm typecheck          # zero novos erros (baseline: ~85 erros legados pré-existentes)
pnpm lint               # zero novos problems (baseline: 56)
```

---

## 7. Plano de rollback

Se algo der errado após o deploy desta correção:

1. **Rollback rápido (preferencial):** `git revert <commit-id>` + redeploy do frontend + redeploy da edge function `generate-briefing`. A função reverterá ao estado atual (commit `dd0d2df`).
2. **Cenário "pior dos mundos" — voltar ao estado pré-feature:** `git revert dd0d2df` + redeploy. Volta ao comportamento original (sempre "medicina estética"), mas perde a feature inteira. **Não recomendado** — perde o ganho para nutrologistas, etc.
3. **Dados gerados durante incidente:** zero corrupção possível. Mudança é só conteúdo textual da resposta da IA. Análises continuam abrindo normalmente.

---

## 8. Esforço estimado

| Tarefa | Esforço |
|--------|---------|
| Reescrever `buildSpecialtyContextBlock` em `specialty-context.ts` | 30min |
| Sincronizar com `supabase/functions/_shared/specialty-context.ts` | 5min |
| Atualizar campos `consultationFocus` de psiquiatria/pediatria | 10min |
| Atualizar 7 testes existentes que esperam strings antigas | 30min |
| Adicionar 5 testes anti-regressão (§6.2) | 30min |
| Rodar `pnpm test`, `pnpm typecheck`, `pnpm lint` e ajustar | 15min |
| Deploy edge function `generate-briefing` (já está com sync) | 10min |
| Build + deploy frontend | depende da infra |
| Smoke test manual em staging (§6.4) | 30min |
| (Opcional) Script A/B com Gemini real (§6.3) | 1–2h |
| **Total** | **2h30 a 4h30** |

---

## 9. Riscos & mitigações

| Risco | Probabilidade | Impacto | Mitigação |
|-------|---------------|---------|-----------|
| IA continua punindo mesmo com bloco neutro | Baixa | Alto | Adicionar afirmação **redundante e explícita** ("NÃO baixe a nota... estas são táticas legítimas..."). Reforço duplo. |
| Médico estético percebe diferença sutil no tom dos scripts de correção | Baixa | Baixo | A correção mantém o campo `consultationFocus` de `estetica` praticamente igual; mudança principal é estrutural, não de tom estético específico. |
| Remoção das proibições para psiquiatria/pediatria gera scripts com pressão de venda inadequada | Média | Médio | Manter no `consultationFocus` dessas especialidades a orientação de **TOM**, mas reformulada como "use tom acolhedor", em vez de "NÃO faça X". |
| Algum teste antigo escapar e quebrar o CI | Baixa | Baixo | Rodar `pnpm test` antes do commit. Testes são 161+ — alta cobertura. |
| Sync entre `src/lib/specialty-context.ts` e `_shared/specialty-context.ts` ficar dessincronizado | Baixa | Médio | Manter cópia idêntica; considerar futuramente um pre-commit hook que valide igualdade dos dois arquivos. |

---

## 10. Itens explicitamente fora de escopo

- ❌ Mudar a estrutura das 15 etapas
- ❌ Mudar a escala de pontuação 0-10
- ❌ Mudar o catálogo de especialidades (ids, sinônimos)
- ❌ Mudar o fallback `estetica` para vazio/null
- ❌ Tocar em edge functions legadas (analyze-consultation, generate-spin-briefing, etc.)
- ❌ Tocar no banco de dados ou em migrations
- ❌ Adicionar novo enum, nova coluna, nova tabela
- ❌ Mudar o comportamento para médico estético com cadastro correto

---

## 11. Critérios de aceite

A correção é considerada aplicada com sucesso quando:

1. **Smoke test M1** (nutrologista analisando) entrega média ≥ 5.0 para Venda Perdida, em linha com a regra de pontuação mínima
2. **Smoke test M2** (estética com texto não-canônico) entrega notas normais
3. **Smoke test M3** (ginecologista) traz scripts com terminologia ginecológica + notas refletindo qualidade real
4. Todos os testes unitários verdes (≥161 + 5 novos)
5. Zero regressão em typecheck/lint
6. Cliente que reportou o problema original valida que análises de nutrologia agora são equivalentes em rigor às de estética
7. Médicos estéticos não percebem mudança negativa no rigor de suas próprias análises

---

## 12. Observação final

Esta correção **não invalida** a feature de adaptação por especialidade — ela **corrige um efeito colateral** de uma implementação que foi excessivamente prescritiva. O ganho principal da feature (vocabulário e contexto adaptados à especialidade) é preservado e até **melhorado**, já que a separação clara entre "vocabulário (muda)" e "metodologia (não muda)" deixa as instruções da IA mais coerentes.

A lição: para promptes da IA, **descrever o contexto** é mais eficaz do que **proibir comportamentos**. Modelos LLM tendem a aplicar proibições além do escopo intencionado.

---

*Fim do plano.*
