// audio-processor.js
// AudioWorklet Processor - Roda em thread de áudio separada (alta prioridade)
// Este arquivo processa áudio raw (PCM) sem depender da UI

class AudioRecorderProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.isRecording = false;
    this.isPaused = false;
    this.bufferSize = 4096;
    this.buffer = new Float32Array(this.bufferSize);
    this.bufferIndex = 0;

    // Listener para mensagens da thread principal
    this.port.onmessage = (event) => {
      const command = event.data;

      switch (command) {
        case 'start':
          this.isRecording = true;
          this.isPaused = false;
          this.bufferIndex = 0;
          console.log('[AudioWorklet] Gravação iniciada');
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
          this.port.postMessage({ type: 'stopped' });
          console.log('[AudioWorklet] Gravação parada');
          break;

        case 'pause':
          this.isPaused = true;
          console.log('[AudioWorklet] Gravação pausada');
          break;

        case 'resume':
          this.isPaused = false;
          console.log('[AudioWorklet] Gravação retomada');
          break;

        default:
          console.warn('[AudioWorklet] Comando desconhecido:', command);
      }
    };
  }

  process(inputs, outputs, parameters) {
    // Se não está gravando ou está pausado, apenas mantém o processador vivo
    if (!this.isRecording || this.isPaused) {
      return true;
    }

    // inputs[0] é o primeiro input (microfone)
    const input = inputs[0];

    // Verifica se há dados de entrada
    if (!input || input.length === 0) {
      return true;
    }

    // input[0] é o canal esquerdo/mono
    const channelData = input[0];

    if (!channelData || channelData.length === 0) {
      return true;
    }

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
  }
}

// Registra o processador com um nome único
registerProcessor('audio-recorder-processor', AudioRecorderProcessor);
