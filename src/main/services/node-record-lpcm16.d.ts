declare module 'node-record-lpcm16' {
    import type { Readable } from 'node:stream';
  
    interface RecordingOptions {
      sampleRate?: number;
      channels?: number;
      audioType?: string;
      recorder?: string;
      silence?: number;
      threshold?: number;
      endOnSilence?: boolean;
      device?: string | null;
    }
  
    interface Recording {
      stream(): Readable;
      stop(): void;
      pause(): void;
      resume(): void;
    }
  
    function record(options?: RecordingOptions): Recording;
  
    export = { record };
  }