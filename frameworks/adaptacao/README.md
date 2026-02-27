# Adaptacao de Briefing Med Briefing

## Documentacao Estruturada

Este diretorio contem o planejamento estruturado para adaptar o sistema de "Clonagem de Briefing" (contexto de vendas) para o contexto medico da aplicacao Med-Briefing.

---

## Documentos

| Arquivo | Descricao | Conteudo Principal |
|---------|-----------|-------------------|
| [00-VISAO-GERAL.md](./00-VISAO-GERAL.md) | Visao macro do projeto | Objetivos, escopo, comparacao sistemas |
| [01-ESTRUTURA-DADOS.md](./01-ESTRUTURA-DADOS.md) | Tipos e interfaces | TypeScript, JSON schemas, validacao |
| [02-FLUXO-SISTEMA.md](./02-FLUXO-SISTEMA.md) | Diagramas de fluxo | Upload -> IA -> Banco -> UI |
| [03-PROMPT-IA.md](./03-PROMPT-IA.md) | Prompt do Gemini | Prompt completo, configuracoes, pos-processamento |
| [04-COMPONENTES-UI.md](./04-COMPONENTES-UI.md) | React Components | Modal upload, Viewer, Secoes, Cards |
| [05-INTEGRACAO-SUPABASE.md](./05-INTEGRACAO-SUPABASE.md) | Banco de dados | SQL, Service Layer, Queries |
| [06-IMPLEMENTACAO.md](./06-IMPLEMENTACAO.md) | Plano de execucao | Fases, checklist, ordem de tarefas |

---

## Resumo do Projeto

### Objetivo
Permitir que medicos/secretarias facam upload de arquivos (TXT/PDF) com dados do paciente, e a IA gere um mapeamento completo do perfil para preparacao de consulta.

### O que sera adaptado do sistema original

| Componente | Adaptacao |
|------------|-----------|
| Perfil DISC | Mantido (contexto medico) |
| Metodologia SPIN | Mantido (foco em queixas medicas) |
| Perguntas Estrategicas | Mantido (perguntas de consulta) |
| Cases de Sucesso | Mantido (casos de pacientes) |
| Modulos DW | **REMOVIDO** (nao aplicavel) |
| Predicao de Objecoes | **NOVO** |
| Sugestao de Tratamentos | **NOVO** |

### Arquivos a Criar (Backend)
```
supabase/migrations/20251214000000_create_patient_profile_mappings.sql
src/lib/patient-profile-mapping-types.ts
src/lib/file-extraction-service.ts
src/lib/patient-profile-mapping-service.ts
src/lib/patient-profile-mapping-db-service.ts
```

### Arquivos a Criar (Frontend)
```
src/components/patient-profile-mapping/
  |-- index.ts
  |-- PatientProfileUploadModal.tsx
  |-- PatientProfileViewer.tsx
  |-- sections/ (8 arquivos)
  |-- cards/ (8 arquivos)
```

---

## Como Usar Esta Documentacao

1. **Comecar por**: `00-VISAO-GERAL.md` para entender o projeto
2. **Para desenvolver tipos**: `01-ESTRUTURA-DADOS.md`
3. **Para entender o fluxo**: `02-FLUXO-SISTEMA.md`
4. **Para configurar a IA**: `03-PROMPT-IA.md`
5. **Para criar UI**: `04-COMPONENTES-UI.md`
6. **Para configurar banco**: `05-INTEGRACAO-SUPABASE.md`
7. **Para implementar**: `06-IMPLEMENTACAO.md` (checklist completo)

---

## Quick Start

```bash
# 1. Criar migracao do banco
# Copiar SQL de 05-INTEGRACAO-SUPABASE.md para:
# supabase/migrations/20251214000000_create_patient_profile_mappings.sql

# 2. Rodar migracao
npx supabase db push

# 3. Instalar dependencia de PDF (se ainda nao tiver)
npm install pdfjs-dist

# 4. Criar arquivos TypeScript conforme 01-ESTRUTURA-DADOS.md

# 5. Seguir checklist em 06-IMPLEMENTACAO.md
```

---

## Referencia Cruzada

Este planejamento complementa o arquivo:
- `Portabilidade de Sistema Briefing.md` (documento principal na raiz)

E referencia o sistema original:
- `clonagem-de-briefing.md` (documento de referencia)

---

*Documentacao criada em Dezembro 2025*
*Med Briefing - Sistema de Analise de Consultas Medicas*
