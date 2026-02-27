# Fluxo do Sistema - Mapeamento de Perfil do Paciente

## 1. Diagrama de Fluxo Principal

```
+------------------------------------------------------------------+
|                    INICIO - PAGINA DE PACIENTES                   |
+------------------------------------------------------------------+
                               |
                               v
+------------------------------------------------------------------+
|  PASSO 1: USUARIO CLICA EM "NOVO MAPEAMENTO DE PERFIL"           |
|  - Botao visivel na pagina de pacientes (PatientsPage.tsx)        |
|  - Ou no painel do paciente individual                            |
+------------------------------------------------------------------+
                               |
                               v
+------------------------------------------------------------------+
|  PASSO 2: MODAL DE UPLOAD ABRE                                    |
|  - PatientProfileUploadModal.tsx                                  |
|  Campos:                                                          |
|  [x] Nome do Paciente (obrigatorio)                               |
|  [x] Idade (obrigatorio)                                          |
|  [x] Upload de Arquivo (PDF ou TXT)                               |
|  [x] Contexto Adicional (opcional - textarea)                     |
|  [Cancelar] [Processar]                                           |
+------------------------------------------------------------------+
                               |
                               v
+------------------------------------------------------------------+
|  PASSO 3: VALIDACAO FRONTEND                                      |
|  - Nome preenchido?                                               |
|  - Idade valida (1-120)?                                          |
|  - Arquivo selecionado?                                           |
|  - Arquivo e PDF ou TXT?                                          |
|  - Tamanho < 10MB?                                                |
+------------------------------------------------------------------+
                               |
              +----------------+----------------+
              |                                 |
              v                                 v
    +------------------+             +------------------+
    |   INVALIDO       |             |   VALIDO         |
    |   Mostra erro    |             |   Continua       |
    +------------------+             +------------------+
                                              |
                                              v
+------------------------------------------------------------------+
|  PASSO 4: EXTRACAO DE TEXTO DO ARQUIVO                            |
|                                                                   |
|  SE arquivo.type === 'pdf':                                       |
|    - Usar pdf-parse ou pdfjs-dist                                 |
|    - Extrair texto de todas as paginas                            |
|                                                                   |
|  SE arquivo.type === 'txt':                                       |
|    - FileReader.readAsText()                                      |
|    - Decodificar UTF-8                                            |
+------------------------------------------------------------------+
                               |
                               v
+------------------------------------------------------------------+
|  PASSO 5: ENVIO PARA GEMINI API                                   |
|  patient-profile-mapping-service.ts                               |
|                                                                   |
|  Request:                                                         |
|  {                                                                |
|    patientName: string,                                           |
|    patientAge: number,                                            |
|    fileContent: string, // Texto extraido                         |
|    fileName: string,                                              |
|    fileType: 'pdf' | 'txt',                                       |
|    additionalContext?: string                                     |
|  }                                                                |
+------------------------------------------------------------------+
                               |
                               v
+------------------------------------------------------------------+
|  PASSO 6: PROCESSAMENTO GEMINI                                    |
|  - Model: gemini-2.0-flash-exp                                    |
|  - Temperature: 0.3 (consistencia)                                |
|  - Max tokens: 100000                                             |
|  - Response: JSON estruturado                                     |
+------------------------------------------------------------------+
                               |
              +----------------+----------------+
              |                                 |
              v                                 v
    +------------------+             +------------------+
    |   ERRO           |             |   SUCESSO        |
    |   - Timeout      |             |   JSON valido    |
    |   - JSON invalido|             +------------------+
    |   - API error    |                       |
    +------------------+                       |
              |                                |
              v                                v
    +------------------+             +------------------+
    |  RETRY LOGIC     |             |  PARSE & VALIDATE|
    |  - Max 3 retries |             |  - jsonrepair    |
    |  - Backoff exp.  |             |  - Validar tipos |
    +------------------+             +------------------+
                                              |
                                              v
+------------------------------------------------------------------+
|  PASSO 7: SALVAR NO SUPABASE                                      |
|  Tabela: patient_profile_mappings                                 |
|                                                                   |
|  {                                                                |
|    id: uuid,                                                      |
|    user_id: auth.user.id,                                         |
|    patient_id: uuid | null, // Se vinculado a paciente existente  |
|    patient_name: string,                                          |
|    patient_age: number,                                           |
|    source_file_name: string,                                      |
|    source_file_type: string,                                      |
|    mapping_data: JSONB, // PatientProfileMapping completo         |
|    created_at: timestamp,                                         |
|    updated_at: timestamp                                          |
|  }                                                                |
+------------------------------------------------------------------+
                               |
                               v
+------------------------------------------------------------------+
|  PASSO 8: EXIBIR RESULTADO                                        |
|  PatientProfileViewer.tsx                                         |
|                                                                   |
|  Secoes:                                                          |
|  1. Resumo Executivo (topo, destaque)                             |
|  2. Perfil Comportamental DISC (com badges)                       |
|  3. SPIN do Paciente (tabs ou accordion)                          |
|  4. Perguntas Estrategicas (lista interativa)                     |
|  5. Casos Relacionados (cards)                                    |
|  6. Medos e Objecoes (alertas)                                    |
|  7. Oportunidades de Tratamento (sugestoes)                       |
+------------------------------------------------------------------+
                               |
                               v
+------------------------------------------------------------------+
|  ACOES DISPONIVEIS APOS VISUALIZACAO                              |
|                                                                   |
|  [Exportar PDF]  - Gerar PDF do mapeamento                        |
|  [Vincular Paciente] - Associar a paciente existente              |
|  [Gerar Briefing SPIN] - Criar briefing de consulta baseado       |
|  [Editar] - Permitir edicao manual de campos                      |
|  [Deletar] - Remover mapeamento                                   |
+------------------------------------------------------------------+
```

---

## 2. Fluxo de Integracao com Briefing SPIN Existente

```
+------------------------------------------------------------------+
|  CENARIO: Usuario quer gerar Briefing SPIN a partir do Mapeamento |
+------------------------------------------------------------------+
                               |
                               v
+------------------------------------------------------------------+
|  1. Usuario clica "Gerar Briefing SPIN" no viewer                 |
+------------------------------------------------------------------+
                               |
                               v
+------------------------------------------------------------------+
|  2. Sistema extrai dados relevantes do PatientProfileMapping:     |
|                                                                   |
|  BriefingSpinInput = {                                            |
|    patientName: mapping.patientName,                              |
|    patientAge: mapping.patientAge,                                |
|    patientConcern: mapping.spinDoPaciente.problemasApresentados   |
|                          .map(p => p.problema).join(', '),        |
|    additionalInfo: mapping.resumoExecutivo.visaoGeral             |
|  }                                                                |
+------------------------------------------------------------------+
                               |
                               v
+------------------------------------------------------------------+
|  3. Chama generateBriefingSpin() do briefing-spin-service.ts      |
|     (servico ja existente no sistema)                             |
+------------------------------------------------------------------+
                               |
                               v
+------------------------------------------------------------------+
|  4. Briefing SPIN gerado automaticamente com dados ja conhecidos  |
|     Usuario pula etapa de preenchimento manual                    |
+------------------------------------------------------------------+
```

---

## 3. Fluxo de Erros e Recuperacao

```
+------------------------------------------------------------------+
|                    TRATAMENTO DE ERROS                            |
+------------------------------------------------------------------+

ERRO: Arquivo muito grande (>10MB)
  -> Mensagem: "Arquivo excede o limite de 10MB. Por favor, reduza o tamanho."
  -> Acao: Nao processar, manter modal aberto

ERRO: Formato nao suportado
  -> Mensagem: "Formato nao suportado. Use PDF ou TXT."
  -> Acao: Nao processar, manter modal aberto

ERRO: PDF corrompido/ilegivel
  -> Mensagem: "Nao foi possivel extrair texto do PDF. Verifique se o arquivo nao esta corrompido."
  -> Acao: Sugerir tentar com TXT

ERRO: Gemini API timeout
  -> Acao: Retry automatico ate 3 vezes
  -> Se persistir: "O servico esta temporariamente indisponivel. Tente novamente em alguns minutos."

ERRO: JSON invalido da API
  -> Acao: Tentar reparar com jsonrepair
  -> Acao: Retry com prompt simplificado
  -> Se persistir: "Erro ao processar dados. Por favor, tente novamente."

ERRO: Supabase indisponivel
  -> Acao: Salvar localmente no sessionStorage
  -> Mensagem: "Dados salvos localmente. Sincronizacao pendente."
  -> Acao: Tentar sync quando conexao retornar
```

---

## 4. Estados da UI

```
+------------------------------------------------------------------+
|                    ESTADOS DO COMPONENTE                          |
+------------------------------------------------------------------+

1. IDLE (inicial)
   - Modal fechado ou esperando acao

2. UPLOADING
   - Arquivo sendo carregado
   - Spinner + "Carregando arquivo..."

3. EXTRACTING
   - Extraindo texto do PDF/TXT
   - Spinner + "Extraindo texto do arquivo..."

4. PROCESSING
   - Enviando para IA
   - Progress bar + "Analisando perfil do paciente..."
   - Estimativa: 30-60 segundos

5. SAVING
   - Salvando no Supabase
   - Spinner + "Salvando mapeamento..."

6. SUCCESS
   - Toast de sucesso
   - Redirecionar para viewer ou mostrar resultado inline

7. ERROR
   - Toast de erro com mensagem especifica
   - Botao de retry se aplicavel
```

---

## 5. Fluxo de Dados entre Componentes

```
PatientsPage.tsx
    |
    |-- (click: Novo Mapeamento)
    v
PatientProfileUploadModal.tsx
    |
    |-- (submit: file + dados)
    v
patient-profile-mapping-service.ts
    |
    |-- (extract text) --> pdf-utils.ts / FileReader
    |
    |-- (call API) --> Gemini API
    |
    |-- (parse & validate) --> jsonrepair
    |
    |-- (save) --> Supabase (patient_profile_mappings)
    |
    |-- (return: PatientProfileMapping)
    v
PatientProfileViewer.tsx
    |
    |-- (render sections)
    |
    |-- (export) --> PDF generation
    |
    |-- (link) --> Briefing SPIN
```

---

*Documento de Planejamento - Med Briefing*
*Versao: 1.0 - Dezembro 2025*
