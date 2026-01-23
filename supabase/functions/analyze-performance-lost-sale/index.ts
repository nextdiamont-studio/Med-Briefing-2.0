import { GoogleGenerativeAI } from "npm:@google/generative-ai@0.21.0";
import { PERFORMANCE_ANALYSIS_PROMPT } from "./prompt-template.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface AnalyzePerformanceRequest {
  patientName: string;
  outcome: 'Venda Realizada' | 'Venda Perdida';
  transcript: string;
  ticketValue?: string;
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { patientName, outcome, transcript, ticketValue }: AnalyzePerformanceRequest = await req.json();

    // Validação
    if (!patientName || !outcome || !transcript) {
      return new Response(
        JSON.stringify({ error: "Campos obrigatórios: patientName, outcome, transcript" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Obter API Key
    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY não configurada");
    }

    // GUERRILHA MED BRIEFING: Inicializar Gemini (gemini-2.5-flash)
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",    // ATUALIZADO (GUERRILHA)
      generationConfig: {
        temperature: 0.3,           // REDUZIDO (GUERRILHA)
        topP: 0.8,
        topK: 40,
        maxOutputTokens: 65536,     // AUMENTADO 4x (GUERRILHA)
        responseMimeType: "application/json",
      },
    });

    // Preparar prompt
    const prompt = PERFORMANCE_ANALYSIS_PROMPT
      .replace("{{patientName}}", patientName)
      .replace("{{outcome}}", outcome)
      .replace("{{transcript}}", transcript);

    console.log("Iniciando análise de performance para:", patientName);
    console.log("Outcome:", outcome);

    // Gerar análise
    const result = await model.generateContent(prompt);
    const response = result.response;
    const analysisText = response.text();

    console.log("Análise gerada, processando resposta...");

    // Parse JSON
    let analysis;
    try {
      // Remover possíveis markdown code blocks
      const cleanedText = analysisText
        .replace(/```json\n?/g, "")
        .replace(/```\n?/g, "")
        .trim();

      analysis = JSON.parse(cleanedText);
    } catch (parseError) {
      console.error("Erro ao fazer parse do JSON:", parseError);
      console.error("Resposta recebida:", analysisText);
      throw new Error("Falha ao processar resposta da IA");
    }

    // Validação básica da estrutura
    if (!analysis.executiveSummary || !analysis.behavioralAnalysis || !analysis.stages) {
      throw new Error("Estrutura de resposta inválida");
    }

    if (analysis.stages.length !== 15) {
      console.warn(`Número de etapas incorreto: ${analysis.stages.length} (esperado: 15)`);
    }

    console.log("Análise concluída com sucesso!");

    return new Response(
      JSON.stringify({
        success: true,
        analysis,
        metadata: {
          patientName,
          outcome,
          ticketValue,
          analyzedAt: new Date().toISOString(),
        },
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      }
    );

  } catch (error) {
    console.error("Erro na análise de performance:", error);

    return new Response(
      JSON.stringify({
        error: error.message || "Erro desconhecido",
        details: error.toString(),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      }
    );
  }
});
