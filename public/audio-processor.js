// audio-processor.js
// AudioWorklet Processor - Roda em thread de áudio separada (alta prioridade)
// Este arquivo processa áudio raw (PCM) sem depender da UI
//
// FIX: Adicionado relatório de erros via postMessage para a thread principal

class AudioRecorderProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.isRecording = false;
    this.isPaused = false;
    this.bufferSize = 4096;
    this.buffer = new Float32Array(this.bufferSize);
    this.bufferIndex = 0;
    // FIX: Contador de frames processados para diagnóstico
    this.framesProcessed = 0;
    // FIX: Contador de frames vazios consecutivos para detectar problemas
    this.emptyFramesCount = 0;
    this.maxEmptyFramesWarning = 100; // Alerta após ~2 segundos sem áudio

    // Listener para mensagens da thread principal
    this.port.onmessage = (event) => {
      const command = event.data;

      try {
        switch (command) {
          case 'start':
            this.isRecording = true;
            this.isPaused = false;
            this.bufferIndex = 0;
            this.framesProcessed = 0;
            this.emptyFramesCount = 0;
            console.log('[AudioWorklet] Gravação iniciada');
            // FIX: Confirma início para a thread principal
            this.port.postMessage({ type: 'started' });
            break;

          case 'stop':
            // Envia buffer restante antes de parar
            if (this.bufferIndex > 0) {
              this.port.postMessage({
                type: 'audio-chunk',
                data: this.buffer.slice(0, this.bufferIndex)
              });
            }
            this.isRecording = false;
            this.isPaused = false;
            this.bufferIndex = 0;
            // FIX: Inclui estatísticas no relatório de parada
            this.port.postMessage({
              type: 'stopped',
              stats: {
                framesProcessed: this.framesProcessed,
                emptyFrames: this.emptyFramesCount
              }
            });
            console.log('[AudioWorklet] Gravação parada, frames processados:', this.framesProcessed);
            break;

          case 'pause':
            this.isPaused = true;
            console.log('[AudioWorklet] Gravação pausada');
            this.port.postMessage({ type: 'paused' });
            break;

          case 'resume':
            this.isPaused = false;
            console.log('[AudioWorklet] Gravação retomada');
            this.port.postMessage({ type: 'resumed' });
            break;

          default:
            console.warn('[AudioWorklet] Comando desconhecido:', command);
            // FIX: Reporta comando desconhecido
            this.port.postMessage({
              type: 'warning',
              message: 'Comando desconhecido: ' + command
            });
        }
      } catch (error) {
        // FIX: Reporta erros de processamento de comandos
        console.error('[AudioWorklet] Erro ao processar comando:', error);
        this.port.postMessage({
          type: 'error',
          message: 'Erro ao processar comando: ' + (error.message || String(error))
        });
      }
    };
  }

  process(inputs, outputs, parameters) {
    // Se não está gravando ou está pausado, apenas mantém o processador vivo
    if (!this.isRecording || this.isPaused) {
      return true;
    }

    try {
      // inputs[0] é o primeiro input (microfone)
      const input = inputs[0];

      // FIX: Verifica se há dados de entrada e reporta problemas
      if (!input || input.length === 0) {
        this.emptyFramesCount++;
        // Alerta se muitos frames vazios consecutivos (possível problema com microfone)
        if (this.emptyFramesCount === this.maxEmptyFramesWarning) {
          console.warn('[AudioWorklet] Muitos frames vazios - possível problema com microfone');
          this.port.postMessage({
            type: 'warning',
            message: 'Nenhum dado de áudio recebido por ~2 segundos. Verifique o microfone.'
          });
        }
        return true;
      }

      // input[0] é o canal esquerdo/mono
      const channelData = input[0];

      if (!channelData || channelData.length === 0) {
        this.emptyFramesCount++;
        if (this.emptyFramesCount === this.maxEmptyFramesWarning) {
          console.warn('[AudioWorklet] Canal de áudio vazio');
          this.port.postMessage({
            type: 'warning',
            message: 'Canal de áudio vazio. Verifique as configurações do microfone.'
          });
        }
        return true;
      }

      // FIX: Reseta contador de frames vazios quando recebe dados
      this.emptyFramesCount = 0;
      this.framesProcessed++;

      // Copia os dados para o buffer interno
      for (let i = 0; i < channelData.length; i++) {
        this.buffer[this.bufferIndex++] = channelData[i];

        // Quando o buffer enche, envia para a thread principal
        if (this.bufferIndex >= this.bufferSize) {
          this.port.postMessage({
            type: 'audio-chunk',
            data: this.buffer.slice() // Envia uma cópia do buffer
          });
          this.bufferIndex = 0;
        }
      }

      return true; // Retornar true mantém o processador vivo

    } catch (error) {
      // FIX: Reporta erros de processamento de áudio
      console.error('[AudioWorklet] Erro no processamento de áudio:', error);
      this.port.postMessage({
        type: 'error',
        message: 'Erro no processamento de áudio: ' + (error.message || String(error))
      });
      // Continua processando mesmo com erro
      return true;
    }
  }
}

// Registra o processador com um nome único
registerProcessor('audio-recorder-processor', AudioRecorderProcessor);
