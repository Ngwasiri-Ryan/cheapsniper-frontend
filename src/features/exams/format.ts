export const roomName = (room: { building: string; name: string }) =>
  `${room.building} ${room.name}`;

export const isPlanning = (state: string) => state === 'DRAFT' || state === 'SCHEDULED';

export const STATE_TONE = {
  DRAFT: 'off',
  SCHEDULED: 'info',
  RUNNING: 'good',
  ENDED: 'off',
  UNDER_REVIEW: 'wait',
  CLOSED: 'off',
  CANCELLED: 'bad',
  ABANDONED: 'bad'
} as const;
