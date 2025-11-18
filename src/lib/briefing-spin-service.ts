// Briefing SPIN Service - Geração de briefing pré-consulta usando Gemini API
import { GoogleGenerativeAI } from '@google/generative-ai';
import { BriefingSpin } from './types';

// ====================================================
// CONFIGURAÇÃO
// ====================================================

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
  console.error('[BriefingSpin] VITE_GEMINI_API_KEY não configurada');
}

const genAI = new GoogleGenerativeAI(GEMINI_API_KEY || '');

// ====================================================
// TIPOS
// ====================================================

export interface BriefingSpinInput {
  patientName: string;
  patientAge?: number;
  patientConcern: string;
  additionalInfo?: string;
}

// ====================================================
// FUNÇÃO PRINCIPAL
// ====================================================

/**
 * Gera um briefing SPIN completo usando Gemini 2.0 Flash
 */
export async function generateBriefingSpin(input: BriefingSpinInput): Promise<BriefingSpin> {
  try {
    console.log('[BriefingSpin] Gerando briefing para:', input.patientName);

    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash-exp',
      generationConfig: {
        temperature: 0.8,
        maxOutputTokens: 16384,
      },
    });

    const prompt = buildPrompt(input);

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    console.log('[BriefingSpin] Resposta recebida, tamanho:', responseText.length);

    // Extrair JSON da resposta
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Resposta da IA não contém JSON válido');
    }

    const briefingData: BriefingSpin = JSON.parse(jsonMatch[0]);

    console.log('[BriefingSpin] Briefing gerado com sucesso');

    return briefingData;
  } catch (error: any) {
    console.error('[BriefingSpin] Erro ao gerar briefing:', error);
    throw new Error(error.message || 'Erro ao gerar briefing SPIN');
  }
}

// ====================================================
// CONSTRUÇÃO DO PROMPT
// ====================================================

function buildPrompt(input: BriefingSpinInput): string {
  const { patientName, patientAge, patientConcern, additionalInfo } = input;

  return `Você é um especialista em briefing pré-consulta para médicos estéticos, usando a metodologia SPIN Selling adaptada para medicina estética.

**DADOS DO PACIENTE:**
- Nome: ${patientName}
${patientAge ? `- Idade: ${patientAge} anos` : ''}
- Queixa Principal: ${patientConcern}
${additionalInfo ? `- Informações Adicionais: ${additionalInfo}` : ''}

**SUA MISSÃO:**
Gere um briefing pré-consulta COMPLETO e PERSONALIZADO para este paciente, seguindo EXATAMENTE a estrutura JSON abaixo.

**REGRAS CRÍTICAS:**
1. PERSONALIZE tudo com o nome do paciente (${patientName})
2. Scripts devem ser PALAVRA-POR-PALAVRA (não resumos)
3. Analise a queixa para identificar o perfil comportamental
4. Use linguagem empática e profissional
5. Todos os scripts devem ter 3-5 frases completas
6. Retorne APENAS o JSON, sem texto adicional

**ESTRUTURA JSON ESPERADA:**

{
  "perfilComportamental": {
    "perfilPrimario": "Dominante" | "Influente" | "Estável" | "Analítico",
    "perfilHibrido": "Texto descrevendo perfil híbrido se aplicável",
    "descricaoCompleta": "Análise detalhada do perfil comportamental (5-8 linhas)",
    "sinaisIdentificados": {
      "linguagem": ["Exemplo: uso de termos técnicos", "Exemplo: foco em resultados"],
      "comportamentos": ["Exemplo: busca por eficiência", "Exemplo: valoriza dados"]
    }
  },
  "diagnosticoSpin": {
    "situacaoAtual": {
      "paciente": "${patientName}",
      "idade": ${patientAge || null},
      "queixaPrincipal": "Texto descritivo da queixa",
      "sentimentoPrincipal": "Exemplo: frustração",
      "percepcaoImpacto": "Como ela percebe o impacto",
      "areaImpacto": "Área afetada"
    },
    "problemasIdentificados": {
      "queixaSuperficial": "O que ela diz que incomoda",
      "impactoEmocionalProfundo": "Impacto emocional real",
      "areaAfetada": "Área física/estética",
      "crencaLimitante": "Crença que ela tem",
      "preconceitoInterno": "Preconceito interno",
      "diminuicaoConfianca": "Como afeta confiança",
      "localImpacto": "Onde impacta na vida"
    },
    "implicacaoEmocional": {
      "consequenciaEmocional": "Consequência emocional",
      "insegurancaGerada": "Insegurança gerada",
      "hesitacaoExposicao": "Hesitação em se expor",
      "limitacaoAmbicoes": "Limitação de ambições",
      "ondeImpacta": "Onde mais impacta",
      "impactoIdentidade": "Como afeta identidade",
      "comprometimentoAparencia": "Comprometimento da aparência",
      "afetaPercepcaoValor": "Como afeta percepção de valor"
    },
    "necessidadeSolucao": {
      "solucaoBuscada": "O que ela busca",
      "correcaoEsteticaDesejada": "Correção estética desejada",
      "restauracaoAutoconfianca": "Restauração da autoconfiança",
      "reforcoImagemProfissional": "Reforço da imagem profissional",
      "sentirPoderosoSeguro": "Sentir-se poderoso e seguro",
      "ondeQuerImpactar": "Onde quer impactar",
      "aparenciaPeleDesejada": "Aparência de pele desejada",
      "reflexoForcaInterior": "Reflexo da força interior"
    }
  },
  "gatilhosEmocionais": {
    "motivacoesProfundas": "Texto de 5-8 linhas sobre motivações profundas",
    "medosDoresEmocionais": "Texto de 5-8 linhas sobre medos e dores",
    "palavrasGatilho": ["palavra1", "palavra2", "palavra3", "palavra4", "palavra5"]
  },
  "estrategiaFechamento": {
    "scriptAncoragemValor": {
      "precoCompleto": "Script com preço âncora (exemplo: R$ 8.000)",
      "condicaoEspecial": "Script da condição especial",
      "abatimentoConsulta": "Script do abatimento",
      "precoFinal": "Script do preço final (exemplo: R$ 6.500)",
      "perguntaFechamento": "Script da pergunta de fechamento"
    },
    "variacoesResposta": {
      "sePerguntarParcelamento": "Script completo de resposta",
      "sePedirMaisParcelas": "Script completo de resposta",
      "seDisserCaro": "Script completo de resposta",
      "seQuiserProtocoloCompleto": "Script completo de resposta"
    }
  },
  "argumentosVenda": {
    "individualizacao": "Script completo de 3-5 frases",
    "posicionamentoResultado": "Script completo de 3-5 frases",
    "educacaoTratamento": "Script completo de 3-5 frases",
    "antesDepois": "Script completo de 3-5 frases",
    "comparacao": "Script completo de 3-5 frases (barato que sai caro)",
    "apresentacaoProtocolo": "Script completo de 3-5 frases"
  },
  "guiaConversa": {
    "passo1BoasVindas": {
      "duracao": "5 minutos",
      "preparacaoPreConsulta": ["Item 1", "Item 2", "Item 3"],
      "scriptRecepcao": "Script completo de recepção",
      "opcoesConexao": {
        "opcaoA_familia": "Script se vier por indicação familiar",
        "opcaoB_instagram": "Script se vier pelo Instagram",
        "opcaoC_pacienteFechado": "Script se for paciente fechado"
      },
      "transicaoMapeamento": "Script de transição"
    },
    "passo2Aprofundamento": {
      "duracao": "15 minutos",
      "pergunta1_dores": {
        "postura": ["Postura 1", "Postura 2"],
        "script": "Script da pergunta completa",
        "anotar": ["Anotar 1", "Anotar 2"]
      },
      "pergunta2_desejos": {
        "postura": ["Postura 1", "Postura 2"],
        "script": "Script da pergunta completa",
        "anotar": ["Anotar 1", "Anotar 2"]
      },
      "pergunta3_consciencia": {
        "postura": ["Postura 1", "Postura 2"],
        "script": "Script da pergunta completa",
        "opcoesResposta": {
          "opcaoA_jaPesquisou": "Script de resposta",
          "opcaoB_naoSabeNada": "Script de resposta",
          "opcaoC_viuInstagram": "Script de resposta"
        },
        "anotar": ["Anotar 1", "Anotar 2"]
      },
      "pergunta4_historico": {
        "script": "Script da pergunta completa",
        "opcoesResposta": {
          "opcaoA_sim": "Script de resposta",
          "opcaoB_nao": "Script de resposta"
        },
        "anotar": ["Anotar 1", "Anotar 2"]
      },
      "pergunta5_receios": {
        "script": "Script da pergunta completa",
        "anotar": ["Anotar 1", "Anotar 2"]
      }
    },
    "passo3SolucaoPersonalizada": {
      "duracao": "15 minutos",
      "subPassos": ["SubPasso 1", "SubPasso 2", "SubPasso 3"],
      "importante": ["Importante 1", "Importante 2"]
    },
    "passo4Fechamento": {
      "duracao": "10 minutos",
      "checklist": ["Item 1", "Item 2", "Item 3"]
    }
  },
  "estrategiaReativacao": {
    "quandoUsar": ["Situação 1", "Situação 2", "Situação 3"],
    "scriptWhatsapp": {
      "passo1": "Script do passo 1",
      "passo2": "Script do passo 2",
      "passo3": "Script do passo 3",
      "passo4": "Script do passo 4",
      "passo5": "Script do passo 5"
    },
    "variacoesResposta": {
      "seAceita": "Script de resposta completo",
      "seHesitaDinheiro": "Script de resposta completo",
      "seHesitaTempo": "Script de resposta completo"
    }
  },
  "checklistFinal": {
    "antesConsulta": ["Item 1", "Item 2", "Item 3"],
    "duranteConexao": ["Item 1", "Item 2", "Item 3"],
    "duranteMapeamento": ["Item 1", "Item 2", "Item 3"],
    "duranteDirecionamento": ["Item 1", "Item 2", "Item 3"],
    "duranteFechamento": ["Item 1", "Item 2", "Item 3"],
    "posConsulta": ["Item 1", "Item 2", "Item 3"]
  }
}

Gere o briefing completo agora em JSON:`;
}
