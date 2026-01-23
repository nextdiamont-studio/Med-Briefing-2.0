Deno.serve(async (req) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { patientName, patientAge, patientConcern, additionalInfo } = await req.json();

    if (!patientName || !patientConcern) {
      throw new Error('Nome do paciente e queixa principal são obrigatórios');
    }

    // Obter chave da API Gemini
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
    if (!geminiApiKey) {
      throw new Error('GEMINI_API_KEY não configurada');
    }

    const prompt = `Você é um especialista em briefing pré-consulta para medicina estética usando a metodologia SPIN Selling.

# DADOS DO PACIENTE
- Nome: ${patientName}
${patientAge ? `- Idade: ${patientAge} anos` : ''}
- Queixa Principal: ${patientConcern}
${additionalInfo ? `- Informações Adicionais: ${additionalInfo}` : ''}

# SUA TAREFA
Gere um Briefing Pré-Consulta COMPLETO seguindo EXATAMENTE o modelo abaixo. Use o nome "${patientName}" em TODOS os scripts.

IMPORTANTE: Retorne um JSON válido com a seguinte estrutura:

\`\`\`json
{
  "perfilComportamental": {
    "perfilPrimario": "Influente",
    "perfilHibrido": "Influente com traços de Dominância",
    "descricaoCompleta": "[Análise detalhada do perfil comportamental do paciente, mínimo 4 frases explicando como o perfil se manifesta na queixa apresentada]",
    "sinaisIdentificados": {
      "linguagem": [
        "[Frase-chave 1 que identifica o perfil]",
        "[Frase-chave 2]",
        "[Frase-chave 3]"
      ],
      "comportamentos": [
        "[Comportamento observado 1]",
        "[Comportamento observado 2]",
        "[Comportamento observado 3]"
      ]
    }
  },
  "diagnosticoSpin": {
    "situacaoAtual": {
      "paciente": "${patientName}",
      "idade": ${patientAge || null},
      "queixaPrincipal": "[Queixa em 1-2 frases]",
      "sentimentoPrincipal": "[Sentimento que a queixa gera]",
      "percepcaoImpacto": "[Como percebe o impacto na vida]",
      "areaImpacto": "[Área: profissional/pessoal/relacionamentos]"
    },
    "problemasIdentificados": {
      "queixaSuperficial": "[Queixa aparente]",
      "impactoEmocionalProfundo": "[Impacto emocional real]",
      "areaAfetada": "[Área específica afetada]",
      "crencaLimitante": "[Crença limitante identificada]",
      "preconceitoInterno": "[Preconceito que o paciente sente]",
      "diminuicaoConfianca": "[Como a confiança está diminuída]",
      "localImpacto": "[Onde impacta: trabalho/eventos/etc]"
    },
    "implicacaoEmocional": {
      "consequenciaEmocional": "[Consequência emocional principal]",
      "insegurancaGerada": "[Insegurança causada]",
      "hesitacaoExposicao": "[Hesitação em se expor]",
      "limitacaoAmbicoes": "[Como limita objetivos]",
      "ondeImpacta": "[Local/situação específica]",
      "impactoIdentidade": "[Como afeta autoimagem]",
      "comprometimentoAparencia": "[Como aparência está comprometida]",
      "afetaPercepcaoValor": "[Como afeta sentir-se valorizado]"
    },
    "necessidadeSolucao": {
      "solucaoBuscada": "[O que busca resolver]",
      "correcaoEsteticaDesejada": "[Correção específica]",
      "restauracaoAutoconfianca": "[Como quer restaurar confiança]",
      "reforcoImagemProfissional": "[Reforço de imagem]",
      "sentirPoderosoSeguro": "[Como quer se sentir]",
      "ondeQuerImpactar": "[Onde quer ver impacto]",
      "aparenciaPeleDesejada": "[Aparência desejada]",
      "reflexoForcaInterior": "[Reflexo de força interior]"
    }
  },
  "gatilhosEmocionais": {
    "motivacoesProfundas": "[Parágrafo completo: desejo de reconhecimento, sucesso, validação, autoconfiança, controle sobre imagem - mínimo 5 linhas]",
    "medosDoresEmocionais": "[Parágrafo completo: medo de ser subestimado, perder oportunidades, não ser visto como competente - mínimo 5 linhas]",
    "palavrasGatilho": [
      "reconhecimento",
      "confiança",
      "transformação",
      "resultado",
      "sucesso",
      "valorizada",
      "competente",
      "empoderamento"
    ]
  },
  "estrategiaFechamento": {
    "scriptAncoragemValor": {
      "precoCompleto": "R$ 5.000",
      "condicaoEspecial": "R$ 3.500",
      "abatimentoConsulta": "R$ 300",
      "precoFinal": "R$ 3.200",
      "perguntaFechamento": "Como ficaria bom pra você, ${patientName}?"
    },
    "variacoesResposta": {
      "sePerguntarParcelamento": "\"${patientName}, se eu dividir em [X] vezes sem juros, a gente fecha agora?\"",
      "sePedirMaisParcelas": "[Script completo com opção de mais parcelas com taxa - mínimo 4 linhas]",
      "seDisserCaro": "[Script completo: '${patientName}, eu entendo. Olha, esse já é o melhor valor...' - mínimo 6 linhas]",
      "seQuiserProtocoloCompleto": "[Script completo para protocolo completo com desconto especial - mínimo 6 linhas]"
    }
  },
  "argumentosVenda": {
    "individualizacao": "[SCRIPT COMPLETO palavra-por-palavra. Usar ${patientName} múltiplas vezes. Mínimo 15 linhas. Incluir: internet/google, exemplo de outras pacientes, 'conforme você citou', listar queixas específicas, 'tratamento INDIVIDUALIZADO', não é copia e cola, 'faz sentido pra você?']",
    "posicionamentoResultado": "[SCRIPT COMPLETO. Usar ${patientName}. Mínimo 12 linhas. Incluir: 'não sou como alguns profissionais', franquia em cada esquina, empresários batendo meta, 'escolhi posicionamento DIFERENTE', carreira de SUCESSO, 'quero ser SUA doutora']",
    "educacaoTratamento": "[SCRIPT COMPLETO. Mínimo 20 linhas. Incluir: 'só conseguimos resultado com TRATAMENTO', exemplo do espelho, 'conta de 1 até 10', observar movimento, lógica de tratar completo, sessão após sessão, 'faz sentido?']",
    "antesDepois": "[SCRIPT COMPLETO apresentação de casos. Mínimo 10 linhas. Incluir: 'quero te provar', abrir celular, mostrar paciente 1 com nome, problemas antes, depois com resultados, história emocional, mostrar 2-3 casos. REGRAS: história emocional, frequência alta, conectar com dores, 3-5 casos]",
    "comparacao": "[SCRIPT COMPLETO barato que sai caro. Mínimo 8 linhas. Usar ${patientName}. Incluir: pergunta sobre como isolado sai mais caro, arrependimento futuro, 'barato que sai caro', 'não quero isso pra você', 'NOVA HISTÓRIA', 'fechado?']",
    "apresentacaoProtocolo": "[SCRIPT COMPLETO. Mínimo 15 linhas. Usar ${patientName}. Incluir: 'primeira etapa HOJE', responsável por tratar [problema], resultado imediato, benefício emocional, 'acabar com isso agora', PLANT SEED próxima etapa, quebrar objeção, pilares do protocolo, 'faz sentido?']"
  },
  "guiaConversa": {
    "passo1BoasVindas": {
      "duracao": "5 minutos",
      "preparacaoPreConsulta": [
        "Olhar Instagram da paciente (família, viagem, trabalho, hobbies)",
        "Ler ficha cadastral completa",
        "Identificar pontos em comum",
        "Anotar mentalmente o que usar"
      ],
      "scriptRecepcao": "[SCRIPT COMPLETO: 'Boa tarde, ${patientName}! Que bom te ter aqui...', oferecer água, sentar, perguntar como está - mínimo 5 linhas]",
      "opcoesConexao": {
        "opcaoA_familia": "[SCRIPT COMPLETO: perguntar se é casada, há quanto tempo, filhos, quantos, nomes, idades, trabalha fora, tempo pra si - mínimo 10 linhas de diálogo]",
        "opcaoB_instagram": "[SCRIPT COMPLETO: comentar evento postado, como foi, comentário empático, profissão - mínimo 8 linhas]",
        "opcaoC_pacienteFechado": "[SCRIPT COMPLETO: perceber tensão, tranquilizar, sem pressão, ir ao mapeamento - mínimo 6 linhas]"
      },
      "transicaoMapeamento": "\"${patientName}, agora que te conheço melhor, deixa eu entender sua queixa. O que mais tem te incomodado? Me conta aqui.\""
    },
    "passo2Aprofundamento": {
      "duracao": "15 minutos",
      "pergunta1_dores": {
        "postura": ["Abaixar tom", "Ficar séria", "Olho no olho", "Empática", "Respeitar dor"],
        "script": "[SCRIPT COMPLETO: '${patientName}, o que mais te incomoda?' + 'E o que sente quando olha pra isso?' + 'Isso mexe com você como?' + 'Há quanto tempo?' + 'Alguém na família tem?' - mínimo 8 linhas]",
        "anotar": ["Queixa exata", "Sentimento", "Impacto dia a dia", "Tempo", "Histórico familiar"]
      },
      "pergunta2_desejos": {
        "postura": ["Subir energia", "Sorrir", "Tom empolgado", "Fazer imaginar"],
        "script": "[SCRIPT COMPLETO empolgado: 'E ${patientName}, o que você queria melhorar? Como se imagina depois?' + 'como se sentiria com [desejo]?' + 'imagina impactando como? trabalho? vida pessoal?' - mínimo 6 linhas]",
        "anotar": ["Todos desejos exatos", "Como se imagina", "Sentimentos do resultado", "Áreas de impacto"]
      },
      "pergunta3_consciencia": {
        "postura": ["Tom neutro", "Curiosidade genuína", "Só ouvir"],
        "script": "\"${patientName}, você já pensou em algum procedimento específico? Já pesquisou?\"",
        "opcoesResposta": {
          "opcaoA_jaPesquisou": "[RESPOSTA: 'Entendi. Gostou das propostas?' + 'Vou ser franca. Deixa explicar algo importante que talvez não explicaram...' + ir pra educação]",
          "opcaoB_naoSabeNada": "[RESPOSTA: 'Perfeito! Que bom que veio. Vou explicar tudo com calma e montamos algo juntas, tá?']",
          "opcaoC_viuInstagram": "[RESPOSTA: 'Entendi. Por que achou que [X] seria ideal?' + 'Vou explicar algo importante. Cada [corpo] é único. O que funciona pra ela pode não ser ideal pra você...']"
        },
        "anotar": ["Nível conhecimento", "Já foi em outros lugares", "Está comparando preços", "Influenciada por internet"]
      },
      "pergunta4_historico": {
        "script": "\"${patientName}, você já fez algum procedimento estético antes?\"",
        "opcoesResposta": {
          "opcaoA_sim": "[SE SIM: 'Como foi? Gostou?' + SE NÃO: 'Por quê? O que aconteceu?' + ouvir + 'Falou isso pro médico?' - ANOTAR: objeções escondidas!]",
          "opcaoB_nao": "[SE NÃO: 'Tá. Tem algum receio? Medo?' + ouvir + 'Entendo. [tranquilizar]. Explico melhor depois, tá?']"
        },
        "anotar": ["Procedimentos feitos", "Se gostou", "Por que não gostou", "Medos se primeira vez"]
      },
      "pergunta5_receios": {
        "script": "[SCRIPT: '${patientName}, pra fechar: tem algum receio? Dúvida sobre procedimentos?' + cada receio: 'Entendo. [anotar] Mais alguma?' + continuar + 'Vou explicar isso já, tá?']",
        "anotar": ["TODOS receios", "TODAS dúvidas", "TODOS medos", "USAR PRA QUEBRAR OBJEÇÕES ANTES DO PREÇO!"]
      }
    },
    "passo3SolucaoPersonalizada": {
      "duracao": "15 minutos",
      "subPassos": [
        "1. Individualização (usar script completo da seção argumentosVenda)",
        "2. Posicionamento Resultado (usar script completo)",
        "3. Educação Tratamento (usar script do 'conta 1 a 10')",
        "4. Mostrar Antes/Depois (com histórias emocionais)",
        "5. Comparação (barato que sai caro)",
        "6. Apresentar Protocolo (palavras dela + quebrar objeções)"
      ],
      "importante": [
        "Usar anotações do mapeamento",
        "Falar palavras EXATAS que ela usou",
        "Quebrar TODAS objeções citadas",
        "Fazer ela se imaginar fazendo procedimento"
      ]
    },
    "passo4Fechamento": {
      "duracao": "10 minutos",
      "checklist": [
        "Falar valor cheio (ancoragem)",
        "Falar condição especial",
        "Abater consulta",
        "Falar valor final",
        "Fazer pergunta fechamento",
        "FECHAR A BOCA",
        "Esperar ela falar",
        "Toda resposta = pergunta fechamento",
        "Não ceder fácil",
        "Justificar valor",
        "Criar urgência: 'fechar hoje garante preço'",
        "Facilitar pagamento se necessário",
        "Confirmar e ir pro pagamento"
      ]
    }
  },
  "estrategiaReativacao": {
    "quandoUsar": [
      "Paciente fez primeira etapa há 30-45 dias",
      "Não agendou segunda etapa",
      "Precisa dar continuidade ao protocolo"
    ],
    "scriptWhatsapp": {
      "passo1": "Ver Instagram - procurar: viagem, evento, foto nova, algo pra comentar",
      "passo2": "Comentar no story: 'Que [fotos] linda! [Elogio específico] 😍'",
      "passo3": "[ÁUDIO 20s ANIMADO]: 'Oi, ${patientName}! Acabei de ver seu story. Nossa, que [ELOGIO]! Você tá linda! E o resultado do [procedimento] tá incrível, tão natural! Adorei!' [NÃO FALAR MAIS - ESPERAR]",
      "passo4": "[ELA RESPONDE: 'Oi, doutora! Obrigada!']",
      "passo5": "[ÁUDIO 30s PRÓXIMO]: 'Que bom que amou! Olha, lembrei de você. Vi sua foto: nossa, preciso falar com ${patientName}! A gente tá com semana especial de [procedimento back]. Lembrei que você citou que queria [DESEJO], lembra? ${patientName}, bora aproveitar pra fazer segunda etapa? Aí concluímos o tratamento. O que acha? Consegue essa semana ou próxima?'"
    },
    "variacoesResposta": {
      "seAceita": "\"Deixa ver... Tenho quinta 14h ou sexta 10h. Qual melhor?\"",
      "seHesitaDinheiro": "\"Entendo! Olha, condição especial é só essa e próxima semana. Mas me fala: se conseguir forma de pagamento confortável, consegue vir? Tipo, dividir [X] vezes no cartão, facilita?\"",
      "seHesitaTempo": "\"Entendo! Tá corrido né? Olha, condição só até fim do mês. Próxima semana consegue? Posso encaixar horário bom pra você.\""
    }
  },
  "checklistFinal": {
    "antesConsulta": [
      "Ver Instagram da paciente",
      "Ler ficha completa",
      "Preparar álbum antes/depois no celular",
      "Ter pasta/protocolo pronto",
      "Celular longe (não mexer durante)"
    ],
    "duranteConexao": [
      "Receber com energia e sorriso",
      "Falar nome dela várias vezes",
      "Fazer perguntas abertas",
      "Fazer ela falar (você ouve mais)",
      "Criar empatia"
    ],
    "duranteMapeamento": [
      "Pergunta 1: Dores (frequência baixa, anotar tudo)",
      "Pergunta 2: Desejos (frequência alta, anotar tudo)",
      "Pergunta 3: Nível consciência (anotar)",
      "Pergunta 4: Histórico (objeções escondidas - anotar)",
      "Pergunta 5: Receios (anotar tudo)"
    ],
    "duranteDirecionamento": [
      "Script Individualização",
      "Script Posicionamento",
      "Script Educação (exemplo prático)",
      "Mostrar antes/depois (com histórias)",
      "Script Comparação",
      "Apresentar protocolo (palavras dela + quebrar objeções)"
    ],
    "duranteFechamento": [
      "Ancoragem valor",
      "Condição especial",
      "Abater consulta",
      "Valor final",
      "Pergunta fechamento",
      "FECHAR A BOCA",
      "Negociar com perguntas fechamento",
      "Não ceder fácil",
      "Criar urgência",
      "Confirmar"
    ],
    "posConsulta": [
      "Agendar retorno já",
      "Mandar mensagem boas-vindas",
      "Acompanhar resultado",
      "Reativar após 30-45 dias"
    ]
  }
}
\`\`\`

INSTRUÇÕES CRÍTICAS:
1. Use "${patientName}" em TODOS os scripts
2. Todos os scripts devem ser palavra-por-palavra, prontos para uso
3. Seja DETALHADO - scripts curtos serão rejeitados
4. Personalize baseado na queixa: ${patientConcern}
5. Mantenha tom profissional mas acolhedor
6. RETORNE APENAS O JSON, sem explicações adicionais`;

    // GUERRILHA MED BRIEFING: Chamar API do Gemini (gemini-2.5-flash)
    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: prompt,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.3,       // REDUZIDO de 0.8 (GUERRILHA - era muito alta!)
            maxOutputTokens: 65536, // AUMENTADO 4x (GUERRILHA)
          },
        }),
      }
    );

    if (!geminiResponse.ok) {
      const errorText = await geminiResponse.text();
      throw new Error(`Gemini API error: ${errorText}`);
    }

    const geminiData = await geminiResponse.json();
    const responseText = geminiData.candidates[0].content.parts[0].text;

    // Limpar markdown code blocks
    const cleanedText = responseText
      .replace(/```json\n?/g, '')
      .replace(/```\n?/g, '')
      .trim();

    // Parsear JSON
    const briefingData = JSON.parse(cleanedText);

    return new Response(
      JSON.stringify({
        success: true,
        data: briefingData,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Erro ao gerar briefing SPIN:', error);

    return new Response(
      JSON.stringify({
        success: false,
        error: {
          code: 'BRIEFING_SPIN_GENERATION_FAILED',
          message: error.message,
        },
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
