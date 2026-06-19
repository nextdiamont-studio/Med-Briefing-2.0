// Edge Function AUTENTICADA (verify_jwt = true por padrão).
// Recebe um PDF de apresentação do médico (base64) e usa o Gemini (multimodal)
// para extrair APENAS a IDENTIDADE VISUAL — cor de marca, tema claro/escuro,
// nome e especialidade. As perguntas e textos do formulário são feitos pelo
// próprio médico no builder; aqui só adaptamos o "front-end" ao material dele.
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
    const { pdfBase64 } = await req.json();
    if (!pdfBase64 || typeof pdfBase64 !== 'string') {
      throw new Error('pdfBase64 é obrigatório');
    }

    const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
    if (!geminiApiKey) {
      throw new Error('GEMINI_API_KEY não configurada');
    }

    const prompt = `Você recebe o PDF de apresentação/identidade visual de um médico.
Extraia APENAS a identidade visual da marca para adaptar a aparência de um formulário online ao estilo dele.

Responda SOMENTE com um JSON neste formato exato:
{
  "primaryColor": "#RRGGBB",        // cor de destaque/acento predominante da marca (hex válido)
  "theme": "dark",                  // "dark" se o material usa fundo escuro/preto predominante; senão "light"
  "doctorName": "Dr. Fulano",       // nome do médico ou da marca, se identificável (senão "")
  "specialty": "Dermatologia",      // especialidade médica, se identificável (senão "")
  "attendantName": "Secretária do Dr. Fulano"  // sugestão de nome para o atendente do chat
}

Regras:
- "primaryColor" deve ser um hex válido (#RRGGBB). Escolha a cor de marca/acento mais característica.
- "theme": avalie o fundo predominante do material (preto/escuro => "dark").
- Não invente dados que não estejam no material; use "" quando não souber.
- Retorne APENAS o JSON, sem texto extra, sem markdown.`;

    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { inlineData: { mimeType: 'application/pdf', data: pdfBase64 } },
                { text: prompt },
              ],
            },
          ],
          generationConfig: { temperature: 0.2, maxOutputTokens: 1024 },
        }),
      }
    );

    if (!geminiResponse.ok) {
      const errorText = await geminiResponse.text();
      throw new Error(`Gemini API error: ${errorText}`);
    }

    const geminiData = await geminiResponse.json();
    const responseText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const cleaned = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

    let branding: Record<string, unknown>;
    try {
      branding = JSON.parse(cleaned);
    } catch {
      throw new Error('Não foi possível interpretar a identidade visual do PDF.');
    }

    // Sanitização leve: garante hex válido e tema permitido
    const hex = typeof branding.primaryColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(branding.primaryColor)
      ? branding.primaryColor
      : '#22C55E';
    const theme = branding.theme === 'dark' ? 'dark' : 'light';

    return new Response(
      JSON.stringify({
        data: {
          primaryColor: hex,
          theme,
          doctorName: typeof branding.doctorName === 'string' ? branding.doctorName : '',
          specialty: typeof branding.specialty === 'string' ? branding.specialty : '',
          attendantName: typeof branding.attendantName === 'string' ? branding.attendantName : '',
        },
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Erro ao extrair identidade do PDF:', error);
    return new Response(
      JSON.stringify({ error: { code: 'PDF_BRANDING_FAILED', message: error.message } }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
