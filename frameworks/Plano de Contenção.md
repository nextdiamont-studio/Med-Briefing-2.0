# Plano de Contenção — Med Briefing 2.0

---

## 1. Transcrição incompleta sem aviso ao usuário

**Problema:** Quando um chunk de áudio falha (timeout, instabilidade do Gemini), o backend retorna um texto placeholder como `[Erro na transcrição do trecho 30-35min]` e marca o job como concluído. O usuário recebe uma transcrição aparentemente completa, mas com partes faltando.

**Solução:**

No `transcription.py`, após o merge dos chunks, validar se há placeholders de erro no texto final e retornar um status diferente de `completed`:

```python
ERROR_MARKERS = ["[Erro na transcrição", "[Nenhum chunk foi transcrito"]

def _has_failed_chunks(self, text: str) -> bool:
    return any(marker in text for marker in ERROR_MARKERS)

# No resultado final:
if self._has_failed_chunks(merged_text):
    return {
        "status": "partial",
        "text": merged_text,
        "warning": "Partes do áudio não puderam ser transcritas."
    }
```

No frontend (`backend-transcription-service.ts`), tratar o status `partial` exibindo um aviso visível antes de mostrar a transcrição — nunca deixar chegar ao usuário como se fosse completo.

---

## 2. Polling de 30 minutos sem feedback claro

**Problema:** O frontend faz 600 tentativas a cada 3 segundos. Durante esse período, o usuário não sabe se está processando, travado ou com erro. Ao fim, recebe apenas "timeout".

**Solução:**

Adicionar progresso estimado e mensagens por fase no loop de polling em `backend-transcription-service.ts`:

```typescript
const phases = [
  { until: 60,  msg: "Enviando áudio para processamento..." },
  { until: 180, msg: "Dividindo em trechos..." },
  { until: 400, msg: "Transcrevendo com IA..." },
  { until: 550, msg: "Consolidando resultado..." },
  { until: 600, msg: "Finalizando..." },
];

// A cada poll, calcular fase e exibir mensagem + progresso (%)
const progress = Math.min(Math.round((attempt / maxPolls) * 100), 95);
onProgress?.({ message: currentPhase.msg, percent: progress });
```

Adicionar também um botão de **Cancelar** que interrompe o loop e orienta o usuário a tentar novamente.

No caso de timeout real (600 tentativas), exibir:
> "A transcrição está demorando mais que o esperado. Tente novamente ou verifique o arquivo de áudio."

---

## 3. Limite de 50MB do IndexedDB no Safari

**Problema:** Safari limita o IndexedDB a ~50MB por origem. Gravações longas ultrapassam esse limite e falham silenciosamente, perdendo o áudio.

**Solução:**

Em `useScalableRecorder.ts`, antes de gravar cada chunk no IndexedDB, verificar o espaço disponível:

```typescript
async function checkStorageQuota(): Promise<boolean> {
  if (!navigator.storage?.estimate) return true;
  const { usage, quota } = await navigator.storage.estimate();
  const usedPercent = (usage! / quota!) * 100;
  if (usedPercent > 80) {
    notifyUser("Armazenamento local quase cheio. O áudio será enviado agora.");
    return false;
  }
  return true;
}
```

Quando o limite se aproximar (>80%), forçar o upload imediato do que foi gravado até o momento e continuar a gravação em modo de streaming direto para o servidor, sem depender do IndexedDB.

---

## 4. Custo do Gemini sem controle por usuário

**Problema:** Não há limite de chamadas à API do Gemini por usuário ou por dia. Crescimento de usuários escala o custo sem controle.

**Solução:**

Criar uma tabela `api_usage` no Supabase para rastrear consumo:

```sql
CREATE TABLE api_usage (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  action TEXT, -- 'transcription' | 'analysis'
  tokens_estimated INT,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

Nas edge functions, antes de chamar o Gemini, consultar o uso do dia:

```typescript
const { count } = await supabase
  .from('api_usage')
  .select('*', { count: 'exact' })
  .eq('user_id', user.id)
  .gte('created_at', new Date().toISOString().slice(0, 10));

if (count >= DAILY_LIMIT) {
  return new Response('Limite diário atingido.', { status: 429 });
}
```

Configurar alertas de billing no Google Cloud Console para notificar quando o custo mensal ultrapassar um limite definido.

---

## 5. Sistema para completamente se Gemini ou Supabase ficam fora

**Problema:** Não há degradação graciosa. Se o Gemini ou o Supabase ficam instáveis, todo o sistema para.

**Solução:**

**Para o Gemini:** No backend, adicionar retry com backoff exponencial antes de declarar falha:

```python
import asyncio

async def call_gemini_with_retry(model, prompt, max_retries=3):
    for attempt in range(max_retries):
        try:
            return await asyncio.to_thread(model.generate_content, prompt)
        except Exception as e:
            if attempt == max_retries - 1:
                raise
            wait = 2 ** attempt  # 1s, 2s, 4s
            await asyncio.sleep(wait)
```

**Para o Supabase:** No frontend, capturar erros de conexão e exibir uma página de status em vez de tela branca:

```typescript
// Em main.tsx ou App.tsx
const { error } = await supabase.from('recordings').select('id').limit(1);
if (error?.message.includes('fetch')) {
  setSystemStatus('offline');
}
```

Exibir ao usuário: *"Sistema temporariamente indisponível. Seus dados estão seguros. Tente novamente em alguns minutos."*

---

## 6. Erros invisíveis sem monitoramento

**Problema:** Não há rastreamento de erros em produção. Bugs que afetam usuários são descobertos apenas quando reclamam.

**Solução:**

Integrar o **Sentry** (plano gratuito suporta até 5k erros/mês):

**Frontend:**
```bash
npm install @sentry/react
```

```typescript
// main.tsx
import * as Sentry from "@sentry/react";

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.MODE,
  tracesSampleRate: 0.2,
});
```

**Backend Python:**
```bash
pip install sentry-sdk[fastapi]
```

```python
# main.py
import sentry_sdk
sentry_sdk.init(dsn=os.getenv("SENTRY_DSN"), traces_sample_rate=0.2)
```

Configurar alertas no Sentry para notificar por e-mail/Slack quando um novo erro aparecer ou quando a frequência de um erro aumentar.

---

## 7. Backend trava com múltiplos usuários simultâneos

**Problema:** O backend Python processa uma transcrição por vez. Com múltiplos usuários enviando áudio ao mesmo tempo, a fila bloqueia e o processamento de um usuário atrasa todos os outros.

**Solução:**

No `main.py`, ajustar o semáforo de concorrência e adicionar uma fila com limite visível ao usuário:

```python
# Permitir até N transcrições simultâneas (ajustar conforme RAM do servidor)
MAX_CONCURRENT = 3
semaphore = asyncio.Semaphore(MAX_CONCURRENT)

@app.post("/transcribe")
async def transcribe(file: UploadFile):
    queue_position = get_queue_position()  # contar jobs ativos
    if queue_position >= MAX_QUEUE_SIZE:
        raise HTTPException(503, "Servidor ocupado. Tente novamente em alguns minutos.")

    async with semaphore:
        # processar
```

Retornar ao frontend a posição na fila junto com o status do job, para o usuário saber que está aguardando e não que o sistema travou:

```json
{ "status": "queued", "position": 2, "message": "2 transcrições na frente da sua" }
```

---

## Ordem de implementação sugerida

| Prioridade | Item | Esforço |
|---|---|---|
| 1 | Monitoramento com Sentry | Baixo — 1-2 horas |
| 2 | Feedback de progresso no polling | Baixo — 2-3 horas |
| 3 | Validação de chunks incompletos | Médio — 3-4 horas |
| 4 | Verificação de quota IndexedDB | Médio — 2-3 horas |
| 5 | Retry com backoff no Gemini | Médio — 2-3 horas |
| 6 | Controle de custo por usuário | Médio — 4-6 horas |
| 7 | Fila visível no backend | Alto — 6-8 horas |
| 8 | Página de status offline | Baixo — 1-2 horas |
