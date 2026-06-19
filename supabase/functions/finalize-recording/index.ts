// supabase/functions/finalize-recording/index.ts
//
// Edge function que consolida chunks de áudio de uma sessão em um único arquivo
// .webm (mesmo formato dos chunks — sem re-encode).
//
// Por que concatenação direta funciona:
//   Os chunks foram produzidos por UM ÚNICO MediaRecorder rodando continuamente.
//   O primeiro chunk contém o header EBML/Segment válido; os chunks subsequentes
//   são apenas mais clusters de áudio do mesmo stream. Concatenar bytes na ordem
//   correta (chunk_00000, chunk_00001, ...) produz um WebM reproduzível.
//
// Fluxo:
//   1. Valida JWT do chamador (requireAuth).
//   2. Lista chunks no bucket recordings-chunks/<userId>/<sessionId>/
//   3. Baixa todos, concatena bytes em ordem, gera blob único.
//   4. Faz upload em recordings/<userId>/<sessionId>/final.webm
//   5. Consolida o registro em recordings (UPDATE idempotente por session_id;
//      INSERT de compatibilidade se a linha inicial não existir).
//   6. Apaga os chunks intermediários APENAS após o registro consolidado.

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { requireAuth, corsHeaders, jsonResponse } from '../_shared/auth-guard.ts'

interface FinalizeRequest {
  sessionId: string
  patientName?: string
  duration?: number
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'method_not_allowed' }, 405)
  }

  // 1. Autenticação
  const auth = await requireAuth(req)
  if (auth instanceof Response) return auth
  const { supabaseAdmin, user } = auth

  // 2. Body
  let body: FinalizeRequest
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: 'invalid_json' }, 400)
  }
  const { sessionId, patientName, duration } = body
  if (!sessionId || typeof sessionId !== 'string') {
    return jsonResponse({ error: 'sessionId obrigatório' }, 400)
  }

  const folder = `${user.id}/${sessionId}`
  console.log(`[finalize-recording] START user=${user.id} session=${sessionId}`)

  try {
    // 3. Listar chunks (ordem alfabética = ordem cronológica por causa do padding `00000`)
    const { data: files, error: listErr } = await supabaseAdmin.storage
      .from('recordings-chunks')
      .list(folder, { sortBy: { column: 'name', order: 'asc' } })
    if (listErr) {
      console.error('[finalize-recording] list error:', listErr)
      return jsonResponse({ error: 'list_failed', detail: listErr.message }, 500)
    }
    if (!files || files.length === 0) {
      return jsonResponse({ error: 'no_chunks_found', folder }, 404)
    }

    console.log(`[finalize-recording] ${files.length} chunks encontrados`)

    // 4. Baixar todos os chunks como Uint8Array e calcular tamanho total
    const buffers: Uint8Array[] = []
    let totalBytes = 0
    let detectedMime = 'audio/webm'

    for (const file of files) {
      const path = `${folder}/${file.name}`
      const { data: blob, error: dlErr } = await supabaseAdmin.storage
        .from('recordings-chunks')
        .download(path)
      if (dlErr || !blob) {
        console.error(`[finalize-recording] download ${path} failed:`, dlErr)
        return jsonResponse({ error: 'download_failed', detail: `${path}: ${dlErr?.message}` }, 500)
      }
      const arr = new Uint8Array(await blob.arrayBuffer())
      buffers.push(arr)
      totalBytes += arr.byteLength

      // Detecta MIME pelo primeiro chunk (usa extensão do nome)
      if (file.name === files[0].name) {
        if (file.name.endsWith('.mp4')) detectedMime = 'audio/mp4'
        else if (file.name.endsWith('.ogg')) detectedMime = 'audio/ogg'
        else if (file.name.endsWith('.wav')) detectedMime = 'audio/wav'
        else detectedMime = 'audio/webm'
      }
    }

    console.log(`[finalize-recording] downloaded ${files.length} chunks, total ${(totalBytes/1024/1024).toFixed(2)}MB, mime=${detectedMime}`)

    // 5. Concatenar em um único Uint8Array
    const finalBytes = new Uint8Array(totalBytes)
    let offset = 0
    for (const buf of buffers) {
      finalBytes.set(buf, offset)
      offset += buf.byteLength
    }

    // Extensão do final = mesma extensão dos chunks
    const ext = files[0].name.split('.').pop() ?? 'webm'
    const finalPath = `${user.id}/${sessionId}/final.${ext}`

    // 6. Upload do final
    const { error: upErr } = await supabaseAdmin.storage
      .from('recordings')
      .upload(finalPath, finalBytes, {
        contentType: detectedMime,
        upsert: true,
      })
    if (upErr) {
      console.error('[finalize-recording] upload final error:', upErr)
      return jsonResponse({ error: 'upload_final_failed', detail: upErr.message }, 500)
    }

    const { data: pub } = supabaseAdmin.storage
      .from('recordings')
      .getPublicUrl(finalPath)

    // 7. Consolida o registro na tabela recordings — IDEMPOTENTE.
    //    Fase 1: a linha normalmente já nasceu no início da gravação
    //    (status 'recording'); aqui fazemos UPDATE por (user_id, session_id)
    //    para 'saved' com os dados finais. Se a linha não existir (fluxo antigo
    //    ou migration de lifecycle ainda não aplicada), caímos no INSERT.
    const finalFields = {
      audio_url: pub.publicUrl,
      audio_file_path: finalPath,
      duration_seconds: duration ?? null,
      file_size_bytes: finalBytes.byteLength,
      status: 'saved',
    }

    let record: { id: string } | null = null
    let sessionColumnExists = true

    const { data: updatedRows, error: updErr } = await supabaseAdmin
      .from('recordings')
      .update(finalFields)
      .eq('user_id', user.id)
      .eq('session_id', sessionId)
      .select()

    if (updErr) {
      // Erro mais provável: coluna session_id inexistente (migration não aplicada).
      // Não é fatal — seguimos para o INSERT de compatibilidade.
      console.warn('[finalize-recording] update by session_id indisponível, usando insert:', updErr.message)
      sessionColumnExists = false
    } else if (updatedRows && updatedRows.length > 0) {
      record = updatedRows[0]
      console.log(`[finalize-recording] linha existente atualizada → saved (id=${record.id})`)
    }

    if (!record) {
      // INSERT de compatibilidade (primeira finalização sem linha inicial).
      const insertPayload: Record<string, unknown> = {
        user_id: user.id,
        name: patientName ?? `Gravação ${new Date().toLocaleString('pt-BR')}`,
        ...finalFields,
      }
      // Só inclui session_id se a coluna existir (evita erro no fluxo antigo).
      if (sessionColumnExists) insertPayload.session_id = sessionId

      const { data: inserted, error: insErr } = await supabaseAdmin
        .from('recordings')
        .insert(insertPayload)
        .select()
        .single()

      if (insErr || !inserted) {
        console.error('[finalize-recording] insert recording error:', insErr)
        // NÃO apaga chunks: usuário pode tentar de novo via recovery
        return jsonResponse({ error: 'insert_failed', detail: insErr?.message ?? 'no record returned' }, 500)
      }
      record = inserted
      console.log(`[finalize-recording] linha criada via insert (id=${record.id})`)
    }

    // 8. Cleanup dos chunks SOMENTE após INSERT bem-sucedido
    const pathsToRemove = files.map((f) => `${folder}/${f.name}`)
    const { error: rmErr } = await supabaseAdmin.storage
      .from('recordings-chunks')
      .remove(pathsToRemove)
    if (rmErr) {
      // Não-fatal — registra mas não falha (arquivo final já foi salvo com sucesso)
      console.warn('[finalize-recording] remove chunks warning:', rmErr.message)
    } else {
      console.log(`[finalize-recording] removed ${pathsToRemove.length} chunk files`)
    }

    return jsonResponse({
      success: true,
      recordingId: record.id,
      audioPath: finalPath,
      audioUrl: pub.publicUrl,
      sizeBytes: finalBytes.byteLength,
      chunksProcessed: files.length,
      mimeType: detectedMime,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[finalize-recording] uncaught error:', msg)
    return jsonResponse({ error: 'finalize_failed', detail: msg }, 500)
  }
})
