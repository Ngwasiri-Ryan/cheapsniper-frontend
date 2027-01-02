import type { Tone } from '@/components/status-dot';
import type { IncidentStatus } from '@/lib/api-types';

export const CASE_TONE: Record<IncidentStatus, Tone> = {
  OPEN: 'info',
  ASSIGNED: 'wait',
  DECIDED: 'good',
  APPEALED: 'wait',
  VOIDED: 'off'
};
export const CASE_STATES = Object.keys(CASE_TONE) as IncidentStatus[];
