import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { beforeEach } from 'vitest';

beforeEach(() => {
  const fdbModule = require('fake-indexeddb/lib/FDBFactory');
  const FDBFactory = fdbModule.default ?? fdbModule;
  (globalThis as any).indexedDB = new FDBFactory();
});

if (!('wakeLock' in navigator)) {
  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true,
    value: {
      request: async () => ({
        release: async () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        released: false,
        type: 'screen',
      }),
    },
  });
}

if (typeof (globalThis as any).MediaRecorder === 'undefined') {
  class MockMediaRecorder {
    static isTypeSupported(_t: string) { return true; }
    state: 'inactive' | 'recording' | 'paused' = 'inactive';
    mimeType: string;
    ondataavailable: ((e: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    onerror: ((e: any) => void) | null = null;
    private _interval: any = null;

    constructor(_stream: any, opts?: any) {
      this.mimeType = opts?.mimeType ?? 'audio/webm;codecs=opus';
    }
    start(timeslice?: number) {
      this.state = 'recording';
      if (timeslice) {
        this._interval = setInterval(() => {
          if (this.state === 'recording' && this.ondataavailable) {
            this.ondataavailable({ data: new Blob(['x'.repeat(1024)], { type: this.mimeType }) });
          }
        }, timeslice);
      }
    }
    stop() {
      this.state = 'inactive';
      if (this._interval) clearInterval(this._interval);
      if (this.onstop) this.onstop();
    }
    pause() { this.state = 'paused'; }
    resume() { this.state = 'recording'; }
  }
  (globalThis as any).MediaRecorder = MockMediaRecorder;
}
