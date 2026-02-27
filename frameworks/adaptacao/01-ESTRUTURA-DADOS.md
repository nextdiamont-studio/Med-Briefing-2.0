# Estrutura de Dados - Mapeamento de Perfil do Paciente

## 1. Interface Principal: PatientProfileMapping

Esta e a estrutura JSON que a IA deve retornar apos analisar o arquivo do paciente.

```typescript
interface PatientProfileMapping {
  // ==================================
  // DADOS BASICOS
  // ==================================
  patientName: string;              // Nome completo do paciente
  patientAge: number;               // Idade
  dataAnalise: string;              // Data da analise (DD/MM/YYYY)
  sourceFile: {
    name: string;                   // Nome do arquivo
    type: 'pdf' | 'txt';            // Tipo do arquivo
  };

  // ==================================
  // 1. PERFIL COMPORTAMENTAL DISC
  // ==================================
  perfilComportamental: {
    perfilIdentificado: 'DOMINANTE' | 'INFLUENTE' | 'ESTAVEL' | 'ANALITICO';
    perfilSecundario?: 'DOMINANTE' | 'INFLUENTE' | 'ESTAVEL' | 'ANALITICO';

    // Descricao detalhada do perfil (minimo 150 palavras)
    descricao: string;

    // Como se comunicar com este perfil (minimo 120 palavras)
    comoSeComunicar: string;

    // Scores por dimensao (0-100)
    scores: {
      dominancia: number;
      influencia: number;
      estabilidade: number;
      conformidade: number;
    };

    // Caracteristicas observadas no texto
    caracteristicasObservadas: string[];

    // Evidencias do texto que justificam o perfil
    evidenciasTexto: string[];
  };

  // ==================================
  // 2. SPIN DO PACIENTE (Adaptado para Contexto Medico)
  // ==================================
  spinDoPaciente: {
    // S - SITUACAO ATUAL (minimo 100 palavras)
    situacao: {
      descricao: string;
      // Dados extraidos do arquivo:
      profissao?: string;
      estiloVida?: string;
      contextoSocial?: string;
      rotina?: string;
      fatoresAmbientais?: string;
    };

    // P - PROBLEMAS/QUEIXAS (minimo 4 itens)
    problemasApresentados: Array<{
      problema: string;
      severidade: 'alta' | 'media' | 'baixa';
      duracao?: string;
      areaAfetada: string;
      impactoNaVida: string;
    }>;

    // I - IMPLICACOES EMOCIONAIS (minimo 3 itens)
    implicacoesEmocionais: Array<{
      implicacao: string;
      intensidade: 'alta' | 'media' | 'baixa';
      evidencia?: string;
    }>;

    // N - NECESSIDADE DE SOLUCAO (minimo 80 palavras)
    necessidadeDeSolucao: {
      descricao: string;
      resultadoDesejado: string;
      prazoEsperado?: string;
      motivacaoPrincipal: string;
    };
  };

  // ==================================
  // 3. PERGUNTAS ESTRATEGICAS PARA CONSULTA
  // ==================================
  perguntasEstrategicas: Array<{
    pergunta: string;
    objetivo: string;
    tipoSPIN: 'situacao' | 'problema' | 'implicacao' | 'necessidade' | 'compromisso';
    momento: string; // Quando usar na consulta
  }>;  // Minimo 5 perguntas

  // ==================================
  // 4. CASOS DE SUCESSO RELACIONADOS
  // ==================================
  casosRelacionados: Array<{
    titulo: string;              // Ex: "Maria, 42 anos - Rejuvenescimento Facial Completo"
    situacaoInicial: string;     // Descricao da situacao inicial (minimo 60 palavras)
    protocoloRealizado: string;  // O que foi feito
    resultadoAlcancado: string;  // Resultado
    porqueRelevante: string;     // Por que e relevante para ESTE paciente (minimo 40 palavras)
    investimento?: string;       // Valor do investimento (opcional)
  }>;  // Minimo 3 casos

  // ==================================
  // 5. ANALISE DE MEDOS E OBJECOES
  // ==================================
  medosEObjecoes: {
    medosIdentificados: Array<{
      medo: string;
      baseadoEm: string;         // Evidencia do texto ou perfil comportamental
      comoTratar: string;        // Estrategia para abordar
    }>;

    objecoesProvaveis: Array<{
      objecao: string;
      tipo: 'preco' | 'tempo' | 'medo' | 'confianca' | 'prioridade' | 'outro';
      probabilidade: 'alta' | 'media' | 'baixa';
      respostaSugerida: string;
      prevencao?: string;        // Como prevenir a objecao
    }>;
  };

  // ==================================
  // 6. OPORTUNIDADES DE TRATAMENTO
  // ==================================
  oportunidadesTratamento: Array<{
    protocolo: string;           // Nome do protocolo/procedimento
    motivacao: string;           // Por que sugerir para este paciente
    prioridade: 'principal' | 'complementar' | 'futuro';
    valorEstimado?: string;      // Faixa de investimento
    problemasRelacionados: string[];  // Quais problemas resolve
    momentoAbordagem: string;    // Quando apresentar na consulta
  }>;

  // ==================================
  // 7. RESUMO EXECUTIVO
  // ==================================
  resumoExecutivo: {
    // Visao geral em 2-3 frases
    visaoGeral: string;

    // Top 3 pontos de atencao
    pontosAtencao: string[];

    // Top 3 oportunidades
    oportunidades: string[];

    // Estrategia recomendada em uma frase
    estrategiaRecomendada: string;

    // Risco de perda (paciente nao fechar)
    riscoPerca: {
      nivel: 'alto' | 'medio' | 'baixo';
      fatoresPrincipais: string[];
    };

    // Potencial de ticket
    potencialTicket: {
      nivel: 'alto' | 'medio' | 'baixo';
      estimativa?: string;
      fatores: string[];
    };

    // Palavras-gatilho para usar
    palavrasGatilho: string[];

    // Objetivos da consulta
    objetivosConsulta: string[];

    // Erros fatais a evitar
    errosFatais: string[];
  };

  // ==================================
  // 8. HISTORICO E CONTEXTO (Extraido do Arquivo)
  // ==================================
  historicoContexto: {
    // Informacoes pessoais extraidas
    informacoesPessoais: {
      profissao?: string;
      estadoCivil?: string;
      filhos?: string;
      estiloVida?: string;
      hobbies?: string;
    };

    // Historico de saude/estetica
    historicoSaude: {
      procedimentosAnteriores: Array<{
        procedimento: string;
        quando?: string;
        resultado?: 'satisfatorio' | 'parcial' | 'insatisfatorio';
        observacoes?: string;
      }>;
      contraindicacoes: string[];
      alergias?: string[];
      medicamentosUso?: string[];
    };

    // Experiencias anteriores
    experienciasAnteriores: {
      tentativasResolucao: string[];
      locaisVisitados?: string[];
      frustracoes?: string[];
    };

    // Influenciadores de decisao
    influenciadores: {
      quemInfluencia: string[];  // Familia, amigos, etc
      contextoSocial: string;
    };
  };

  // ==================================
  // METADADOS
  // ==================================
  metadata: {
    geradoEm: string;            // ISO timestamp
    arquivoOrigem: string;
    tamanhoTextoExtraido: number;
    scoreConfianca: number;      // 0-100
    avisos?: string[];           // Warnings sobre dados incompletos
  };
}
```

---

## 2. Interface de Request

```typescript
interface AnalyzePatientFileRequest {
  patientName: string;
  patientAge: number;
  fileContent: string;       // Texto extraido do arquivo
  fileName: string;
  fileType: 'pdf' | 'txt';
  additionalContext?: string; // Contexto adicional fornecido pelo usuario
}
```

---

## 3. Comparacao com Sistema Original

| Campo Original | Campo Adaptado | Observacao |
|----------------|----------------|------------|
| `leadName` | `patientName` | Renomeado |
| `perfilComportamental` | `perfilComportamental` | Mantido com extensoes |
| `spinDoCliente` | `spinDoPaciente` | Adaptado para contexto medico |
| `perguntasEstrategicas` | `perguntasEstrategicas` | Mantido com campo `momento` |
| `casesEstrategicos` | `casosRelacionados` | Renomeado para contexto medico |
| `comoDWVaiAjudar` | **REMOVIDO** | Nao aplicavel |
| N/A | `medosEObjecoes` | **NOVO** - Predicao de objecoes |
| N/A | `oportunidadesTratamento` | **NOVO** - Sugestoes de protocolos |
| N/A | `historicoContexto` | **NOVO** - Dados extraidos do arquivo |

---

## 4. Validacao de Campos

### Campos Obrigatorios (nao podem ser vazios)
- `patientName`
- `patientAge`
- `perfilComportamental.perfilIdentificado`
- `perfilComportamental.descricao` (minimo 150 palavras)
- `perfilComportamental.comoSeComunicar` (minimo 120 palavras)
- `spinDoPaciente.situacao.descricao` (minimo 100 palavras)
- `spinDoPaciente.problemasApresentados` (minimo 4 itens)
- `spinDoPaciente.implicacoesEmocionais` (minimo 3 itens)
- `perguntasEstrategicas` (minimo 5 itens)
- `casosRelacionados` (minimo 3 casos)
- `resumoExecutivo` (todos os campos)

### Campos Opcionais
- Campos marcados com `?` no TypeScript
- Campos dentro de `historicoContexto` (dependem do que o arquivo contem)

---

## 5. Regras de Inferencia

Quando informacoes nao estao explicitas no arquivo, a IA deve:

1. **INFERIR** com base no contexto disponivel
2. **NUNCA** deixar campos obrigatorios vazios
3. **MARCAR** no `metadata.avisos` quando dados foram inferidos
4. **CALCULAR** `scoreConfianca` baseado na quantidade de dados explicitos vs inferidos

---

*Documento de Planejamento - Med Briefing*
*Versao: 1.0 - Dezembro 2025*
