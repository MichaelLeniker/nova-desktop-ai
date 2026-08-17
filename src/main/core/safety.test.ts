import { describe, expect, it } from 'vitest';
import { evaluateActionSafety } from './safety';

describe('evaluateActionSafety', () => {
  it('blocks sensitive password actions', () => {
    const result = evaluateActionSafety('type', 'Fill the password field');
    expect(result.allowed).toBe(false);
    expect(result.risk).toBe('blocked');
  });

  it('requires typed confirmation for deletes', () => {
    const result = evaluateActionSafety('click', 'Delete hello.pdf');
    expect(result.allowed).toBe(true);
    expect(result.requiresTypedConfirmation).toBe(true);
    expect(result.confirmationWord).toBe('DELETE');
  });

  it('requires typed confirmation for sending messages', () => {
    const result = evaluateActionSafety('click', 'Send this email to Sam');
    expect(result.allowed).toBe(true);
    expect(result.requiresTypedConfirmation).toBe(true);
    expect(result.confirmationWord).toBe('SEND');
  });
});