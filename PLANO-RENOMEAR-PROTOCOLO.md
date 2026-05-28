# Plano — Renomear "Protocolo" → "Plano de Acompanhamento"

**Escopo aprovado:** UI + rotas + categoria do briefing-adherence
**Fora do escopo:** nomes de arquivo, identificadores internos (variáveis/types), schema DB

---

## 1. Diagnóstico

### O termo "Protocolo" aparece em 5 camadas distintas:

| # | Camada | Quantidade | Trata aqui? |
|---|--------|-----------|-------------|
| 1 | UI visível (labels, títulos, mensagens) | ~30 strings | ✅ SIM |
| 2 | Rotas (`/protocolo`) | 2 ocorrências | ✅ SIM |
| 3 | Categoria taxonômica do briefing-adherence (`'protocolo'`) | ~6 ocorrências | ✅ SIM |
| 4 | Identificadores internos (`ProtocolPage`, `protocoloRecomendado`, `ProtocoloLead`, `analysis_type='protocolo'`) | ~250 ocorrências | ❌ NÃO |
| 5 | Documentação (`*.md`, planos antigos) | 30+ arquivos | ❌ NÃO |

### Por que não mexer em 4 e 5:
- **Identificadores internos:** alto risco, retrabalho enorme, sem benefício para o usuário final
- **DB (`analysis_type='protocolo'`):** está armazenado em rows de produção; mudar exigiria migration + backup
- **Docs antigos:** registros históricos das fases do projeto, não afetam UX

---

## 2. Mudanças por arquivo

### 2.1 UI visível (textos para o usuário)

| Arquivo | Linhas | Mudança |
|---------|--------|---------|
| `src/components/Sidebar.tsx` | 45 | label `'Protocolo'` → `'Plano de Acompanhamento'` |
| `src/pages/ProtocolPage.tsx` | 162, 256, 267, 355 | "Novo Protocolo" / "Protocolo" / "Criar Protocolo" → "Plano de Acompanhamento" / "Novo Plano de Acompanhamento" / "Criar Plano de Acompanhamento" |
| `src/components/protocol/ProtocolViewer.tsx` | 66, 150, 199, 204, 209 | títulos e labels |
| `src/components/protocol/ProtocolEditor.tsx` | 69, 144, 397, 400, 405, 501, 530 | mensagens, títulos, botões |
| `src/components/protocol/ProtocolControlEditor.tsx` | 69, 107, 189, 200, 243 | mensagens, títulos, placeholders, botão |
| `src/components/painel-paciente/PreparePanelModal.tsx` | 39 | label `'Protocolos'` → `'Planos de Acompanhamento'` |
| `src/pages/PacientesPage.tsx` | 692, 821, 823 | label da tab, badge "Protocolo ativo"/"Sem protocolo" |
| `src/pages/painel-paciente/PainelSubPages.tsx` | 486 | label da tab |
| `src/components/briefing-adherence/BriefingAdherenceViewer.tsx` | 692 | label da categoria |

### 2.2 Rotas (URLs)

| Arquivo | Mudança |
|---------|---------|
| `src/App.tsx` (linha 108) | rota `protocolo` → `plano-acompanhamento` + Navigate redirect de `/protocolo` para `/plano-acompanhamento` |
| `src/App.tsx` (linha 115) | rota interna `protocolo` no painel paciente → `plano-acompanhamento` |
| `src/components/Sidebar.tsx` (linha 45) | `href: '/protocolo'` → `href: '/plano-acompanhamento'` |
| `src/pages/painel-paciente/PainelSubPages.tsx` (linhas 42, 155) | path map `protocol: 'protocolo'` → `protocol: 'plano-acompanhamento'` |
| `src/pages/PainelPacientePage.tsx` (linha 485) | `isVisible('protocolo')` permanece (chave interna, não rota) |

### 2.3 Categoria do briefing-adherence

| Arquivo | Mudança |
|---------|---------|
| `src/lib/briefing-adherence-types.ts` (linha 86) | union `'protocolo'` → `'plano_acompanhamento'` |
| `src/lib/briefing-adherence-service.ts` (linhas 106, 108) | comentários e prompt IA: descrição da categoria |
| `src/components/briefing-adherence/BriefingAdherenceViewer.tsx` (linhas 692, 704) | switch case `'protocolo'` → `'plano_acompanhamento'`; label de exibição "Protocolo" → "Plano de Acompanhamento" |

> ⚠️ **Atenção:** o valor da categoria pode estar persistido em registros antigos do DB (`briefing_adherence` storage). Após o rename, dados antigos ainda virão como `'protocolo'` e cairão no `default` do switch. Mitigação: adicionar fallback no switch que aceite tanto `'protocolo'` quanto `'plano_acompanhamento'`.

---

## 3. O que NÃO muda

- ✅ Nomes de arquivo (`ProtocolPage.tsx`, `protocol-types.ts`, pasta `components/protocol/`)
- ✅ Nomes de componentes (`ProtocolPage`, `ProtocolViewer`, `ProtocolEditor`, `ProtocoloPage`)
- ✅ Variáveis internas (`protocoloRecomendado`, `ProtocoloLead`, `useProtocoloLeadsStorage`, `importProtocolo`)
- ✅ `analysis_type = 'protocolo'` no banco (literal armazenado)
- ✅ Coluna `recommended_protocol` no DB
- ✅ Tabela `patient_imports_log.source = 'protocol'`
- ✅ Edge Functions Supabase (prompts IA que mencionam "protocolo de tratamento" — termo médico legítimo)
- ✅ Specialty-context.ts (termo "protocolo estético/personalizado" é vocabulário médico)
- ✅ scriptsData.ts e ScriptViewer (scripts de venda com "Apresentação do Protocolo" — etapa de framework de venda)
- ✅ Documentos `.md` históricos (planos antigos)

---

## 4. Riscos e mitigações

| Risco | Mitigação |
|-------|-----------|
| Link antigo `/protocolo` quebra para usuários com URL salva | Adicionar `<Route path="protocolo" element={<Navigate to="/plano-acompanhamento" replace />} />` |
| Dados antigos com `category: 'protocolo'` no briefing-adherence param de renderizar label | Switch case aceita ambos os valores (compat) |
| Inconsistência visual: usuário vê "Plano de Acompanhamento" na UI mas vê "Protocolo" em PDFs exportados | PDFs exportados (`pdf-export-service.tsx`, `BriefingSpinPDF.tsx`) ficam fora do escopo desta fase — termo "Protocolo Recomendado" é etapa do framework SPIN, mantém |
| Confusão com termo médico legítimo "protocolo de tratamento" usado pela IA | Mantido nos prompts — é vocabulário clínico, não rótulo de feature |

---

## 5. Ordem de execução

1. ✅ Mudar `Sidebar.tsx` (entrada do menu + rota)
2. ✅ Mudar `App.tsx` (rotas + redirect de compatibilidade)
3. ✅ Mudar `ProtocolPage.tsx` (página principal — títulos e botões)
4. ✅ Mudar `components/protocol/*.tsx` (Viewer + Editor + ControlEditor)
5. ✅ Mudar `PreparePanelModal.tsx`
6. ✅ Mudar `PacientesPage.tsx` (tab e badges)
7. ✅ Mudar `PainelSubPages.tsx` (tab e path)
8. ✅ Mudar briefing-adherence (types + service + viewer com fallback)
9. ✅ Rodar `npm run typecheck` para validar
10. ⏸️ Sem commit — usuário valida visualmente antes

---

## 6. Validação pós-mudança

- [ ] Sidebar mostra "Plano de Acompanhamento" com ícone ClipboardList
- [ ] Clicar no item navega para `/plano-acompanhamento`
- [ ] URL antiga `/protocolo` redireciona automaticamente
- [ ] Página principal mostra "Novo Plano de Acompanhamento", "Criar Plano de Acompanhamento"
- [ ] Editor exibe "Editar/Novo Plano de Acompanhamento", "Finalizar Plano de Acompanhamento"
- [ ] Tab "Plano de Acompanhamento" aparece no drawer do paciente
- [ ] Badge "Plano ativo"/"Sem plano de acompanhamento" no cabeçalho do paciente
- [ ] `npm run typecheck` passa sem erros
