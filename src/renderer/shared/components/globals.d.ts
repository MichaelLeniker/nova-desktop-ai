import type { AuraApi } from '../../shared/types';

declare global {
  interface Window {
    aura: AuraApi;
  }
}

export {};