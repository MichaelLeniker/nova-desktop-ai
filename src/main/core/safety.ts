import type { ActionSafetyResult, AgentActionType, PendingAction } from '../../shared/types';

const sensitivePatterns = [
  /\bpassword\b/i, /\bpasscode\b/i, /\brecovery code\b/i,
  /\bmfa\b/i, /\b2fa\b/i, /\bbank\b/i, /\biban\b/i,
  /\bcredit card\b/i, /\bdebit card\b/i, /\bcvv\b/i,
  /\bcard number\b/i, /\bpayment\b/i, /\btax\b/i,
  /\bmedical\b/i, /\bhealth record\b/i, /\bprescription\b/i,
  /\blegal\b/i, /\bcontract\b/i, /\bgovernment id\b/i,
  /\bsocial security\b/i, /\bssn\b/i,
];

const destructivePatterns = [
  /\bdelete\b/i, /\bremove\b/i, /\berase\b/i,
  /\bdestroy\b/i, /\btrash\b/i,
];

const sendPatterns = [
  /\bsend\b/i, /\bemail\b/i, /\bmessage\b/i,
  /\bpost\b/i, /\bsubmit\b/i, /\bpublish\b/i,
];

const settingsPatterns = [
  /\bchange setting\b/i, /\baccount setting\b/i,
  /\bsystem setting\b/i, /\bprivacy setting\b/i,
];

export const containsSensitiveContext = (text: string): boolean =>
  sensitivePatterns.some((p) => p.test(text));

export const evaluateActionSafety = (
  type: AgentActionType,
  description: string,
  screenContext = '',
): ActionSafetyResult => {
  const combined = `${description}\n${screenContext}`;

  if (containsSensitiveContext(combined)) {
    return {
      allowed: false,
      risk: 'blocked',
      reason: 'Aura cannot fill or manipulate sensitive information.',
      requiresTypedConfirmation: false,
    };
  }

  if (destructivePatterns.some((p) => p.test(combined))) {
    return {
      allowed: true,
      risk: 'high',
      reason: 'Deleting data requires explicit confirmation.',
      requiresTypedConfirmation: true,
      confirmationWord: 'DELETE',
    };
  }

  if (sendPatterns.some((p) => p.test(combined))) {
    return {
      allowed: true,
      risk: 'high',
      reason: 'Sending or publishing requires explicit review.',
      requiresTypedConfirmation: true,
      confirmationWord: 'SEND',
    };
  }

  if (settingsPatterns.some((p) => p.test(combined))) {
    return {
      allowed: true,
      risk: 'high',
      reason: 'Changing settings requires confirmation.',
      requiresTypedConfirmation: true,
      confirmationWord: 'CHANGE',
    };
  }

  const mediumRisk: AgentActionType[] = ['type', 'open'];
  return {
    allowed: true,
    risk: mediumRisk.includes(type) ? 'medium' : 'low',
    reason: 'This action is allowed after user confirmation.',
    requiresTypedConfirmation: false,
  };
};

export const createPendingAction = (
  type: AgentActionType,
  description: string,
  payload: Record<string, unknown>,
  screenContext = '',
): PendingAction | null => {
  const safety = evaluateActionSafety(type, description, screenContext);
  if (!safety.allowed) return null;
  return {
    id: crypto.randomUUID(),
    type,
    description,
    payload,
    risk: safety.risk,
    requiresTypedConfirmation: safety.requiresTypedConfirmation,
    confirmationWord: safety.confirmationWord,
  };
};