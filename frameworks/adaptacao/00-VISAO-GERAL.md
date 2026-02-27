# Visao Geral - Portabilidade de Sistema Briefing

## 1. Objetivo do Projeto

Adaptar o sistema de **Briefing Pre-Call** (voltado para closers de vendas high ticket) para o contexto medico da plataforma **Med Briefing**, criando uma ferramenta de **Mapeamento de Perfil do Paciente** baseada em upload de arquivos.

---

## 2. Sistema Original vs Sistema Adaptado

### Sistema Original (Clonagem de Briefing)
| Aspecto | Descricao |
|---------|-----------|
| **Input** | Transcricao de call de vendas (texto, PDF ou audio) |
| **Usuario** | Closer de vendas high ticket |
| **Output** | Briefing com DISC, SPIN, cases estrategicos, modulos DW |
| **Objetivo** | Preparar closer para proxima call com lead |
| **Analise** | Focada em fechamento de vendas |

### Sistema Adaptado (Med Briefing)
| Aspecto | Descricao |
|---------|-----------|
| **Input** | Arquivo com dados do paciente (TXT ou PDF) |
| **Usuario** | Medico ou Secretaria |
| **Output** | Mapeamento completo do perfil do paciente |
| **Objetivo** | Preparar medico para consulta com visao estrategica |
| **Analise** | Focada em venda consultiva de protocolos medicos |

---

## 3. O Que Sera Adaptado

### Sera Mantido (com adaptacoes de contexto):
1. **Perfil Comportamental DISC** - Identificacao do perfil do paciente
2. **Metodologia SPIN** - Situacao, Problemas, Implicacoes, Necessidades
3. **Perguntas Estrategicas** - Adaptadas para contexto de consulta medica
4. **Cases Estrategicos** - Cases de sucesso de pacientes (nao de vendas)
5. **Sistema de Aderencia** - Verificar se medico seguiu o briefing

### Sera Removido:
1. **Secao "Como a DW Vai Ajudar"** - Especifica do produto original
2. **Modulos de Conhecimento** - Nao aplicavel ao contexto medico

### Sera Adicionado:
1. **Processamento de PDF/TXT** - Extracao de texto de arquivos
2. **Mapeamento de Saude** - Historico medico, queixas, procedimentos
3. **Analise de Oportunidades** - Sugestoes de protocolos/procedimentos
4. **Predicao de Objecoes** - Baseada no perfil comportamental
5. **Integracao com Briefing SPIN existente** - Compatibilidade com fluxo atual

---

## 4. Fluxo Geral da Nova Funcionalidade

```
+------------------+     +-------------------+     +--------------------+
|   UPLOAD         |     |   PROCESSAMENTO   |     |   OUTPUT           |
|   - PDF ou TXT   | --> |   - Extracao IA   | --> |   - Perfil DISC    |
|   - Dados do     |     |   - Gemini API    |     |   - SPIN Completo  |
|     paciente     |     |   - Validacao     |     |   - Estrategias    |
+------------------+     +-------------------+     +--------------------+
                                                            |
                                                            v
                                               +--------------------+
                                               |   ARMAZENAMENTO    |
                                               |   - Supabase       |
                                               |   - Vinculo com    |
                                               |     paciente       |
                                               +--------------------+
```

---

## 5. Beneficios da Adaptacao

1. **Padronizacao**: Mesmo framework de analise comportamental ja usado
2. **Integracao Nativa**: Utiliza infraestrutura existente (Gemini, Supabase)
3. **Economia de Tempo**: Medico recebe perfil completo antes da consulta
4. **Venda Consultiva**: Identificacao de oportunidades de protocolos
5. **Historico**: Todos os perfis ficam salvos no banco

---

## 6. Arquivos deste Planejamento

| Arquivo | Descricao |
|---------|-----------|
| `00-VISAO-GERAL.md` | Este arquivo - visao macro do projeto |
| `01-ESTRUTURA-DADOS.md` | Tipos TypeScript e estrutura JSON |
| `02-FLUXO-SISTEMA.md` | Diagrama de fluxo detalhado |
| `03-PROMPT-IA.md` | Prompt completo para o Gemini |
| `04-COMPONENTES-UI.md` | Componentes React necessarios |
| `05-INTEGRACAO-SUPABASE.md` | Tabelas e queries do banco |
| `06-IMPLEMENTACAO.md` | Plano de implementacao passo a passo |

---

## 7. Estimativa de Complexidade

| Componente | Complexidade | Prioridade |
|------------|--------------|------------|
| Extracao de PDF/TXT | Media | Alta |
| Prompt de IA | Alta | Alta |
| Tipos TypeScript | Baixa | Alta |
| Componentes UI | Media | Media |
| Integracao Supabase | Media | Media |
| Testes e Validacao | Media | Baixa |

---

*Documento de Planejamento - Med Briefing*
*Versao: 1.0 - Dezembro 2025*
