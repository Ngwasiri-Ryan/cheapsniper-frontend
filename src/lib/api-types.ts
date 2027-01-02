export type Role = 'ADMIN' | 'OFFICER' | 'INVIGILATOR' | 'REVIEWER' | 'AUDITOR';
export const ROLES: Role[] = ['ADMIN', 'OFFICER', 'INVIGILATOR', 'REVIEWER', 'AUDITOR'];

export type RoleState = { role: Role; status: 'PENDING' | 'ACTIVE' };

export type User = {
  id: string;
  full_name: string;
  roles: RoleState[];
  // Absent when an officer is looking.
  username?: string;
  email?: string | null;
  is_active?: boolean;
  must_change_password?: boolean;
  version?: number;
};

export type Me = {
  user: User;
  csrf_token: string;
  password_reset?: { by: string | null; at: string } | null;
};

export type Page<T> = { items: T[]; next_cursor: string | null };

export type OwnSession = {
  id: string;
  ip: string | null;
  user_agent: string | null;
  last_used_at: string;
  current: boolean;
};

export type AuditEntry = {
  id: number;
  at: string;
  actor_name: string | null;
  role: string | null;
  action: string;
  object_type: string;
  object_id: string | null;
  ip: string | null;
  details: Record<string, unknown>;
};

export const activeRoles = (user: User): Role[] =>
  user.roles.filter((r) => r.status === 'ACTIVE').map((r) => r.role);

export type Room = {
  id: string;
  building: string;
  name: string;
  capacity: number;
  is_active: boolean;
  camera_count: number;
  version: number;
};

export type Camera = {
  id: string;
  classroom_id: string;
  label: string;
  protocol: string;
  host: string;
  port: number;
  path: string;
  username: string | null;
  has_password: boolean;
  is_enabled: boolean;
  status: 'UNKNOWN' | 'ONLINE' | 'DEGRADED' | 'OFFLINE';
  version: number;
};

export type ConsentStatus = 'NONE' | 'GRANTED' | 'WITHDRAWN';

export type Student = {
  id: string;
  matricule: string;
  full_name: string;
  programme: string | null;
  consent_status: ConsentStatus;
  photo_count: number;
  version: number;
};

export type ImportResult = {
  dry_run: boolean;
  added: number;
  updated: number;
  unchanged: number;
  invalid: number;
  preview: {
    line: number;
    matricule: string;
    full_name: string;
    programme: string | null;
    action: 'add' | 'update';
  }[];
  problems: { line: number; matricule: string; reason: string }[];
};

export type CameraTest = { width: number; height: number; fps: number | null };

export type Photo = {
  id: string;
  angle: 'FRONT' | 'LEFT' | 'RIGHT';
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  reason: string | null;
  created_at: string;
};

export type StudentExam = {
  id: string;
  course_code: string;
  course_name: string;
  starts_at: string;
  state: ExamState;
  building: string;
  room: string;
};

export type StudentRecord = Student & {
  exams: StudentExam[];
  photos: Photo[];
  consents: {
    status: ConsentStatus;
    form_version: string;
    recorded_at: string;
    recorded_by: string;
  }[];
};

export const RULE_TYPES = [
  'PHONE_DETECTED',
  'UNKNOWN_PERSON',
  'UNVERIFIED_PERSON',
  'IDENTITY_CHANGED'
] as const;
export const EXAM_STATES = [
  'DRAFT',
  'SCHEDULED',
  'RUNNING',
  'ENDED',
  'UNDER_REVIEW',
  'CLOSED',
  'CANCELLED',
  'ABANDONED'
] as const;

export type ExamState = (typeof EXAM_STATES)[number];
export type Rule = {
  event_type: (typeof RULE_TYPES)[number];
  enabled: boolean;
  sensitivity: 'LOW' | 'MEDIUM' | 'HIGH';
};

export type ExamSummary = {
  id: string;
  course_code: string;
  course_name: string;
  starts_at: string;
  duration_min: number;
  state: ExamState;
  mode: string;
  version: number;
  room_count: number;
  student_count: number;
};

export type ExamRoom = {
  id: string;
  classroom_id: string;
  building: string;
  name: string;
  capacity: number;
  camera_count: number;
  state: 'PLANNED' | 'RUNNING' | 'PAUSED' | 'ENDED';
  starts_at: string;
  ends_at: string;
  student_count: number;
  without_consent: number;
  invigilators: { id: string; full_name: string }[];
};

export type Exam = ExamSummary & {
  without_consent: number;
  rooms: ExamRoom[];
  rules: Rule[];
  conflicts: { user_id: string; full_name: string; reason: string }[];
};

export type Enrolment = {
  student_id: string;
  matricule: string;
  full_name: string;
  exam_room_id: string;
  seat_id: string | null;
  consent_status: ConsentStatus;
  version: number;
  accommodation: Accommodation | null;
};

export type Accommodation = {
  extra_min: number;
  suppressed_types: Rule['event_type'][];
  allowed_items: string[];
};

export type Planning = {
  consent: { granted: number; none: number; withdrawn: number };
  readiness: { registered: number; consented: number; photographed: number; accepted: number };
  cameras: { online: number; degraded: number; offline: number; unknown: number; disabled: number };
  slots: { starts_at: string; exams: number }[];
};

export type Readiness = {
  exam_id: string;
  course_code: string;
  room: string;
  state: 'PLANNED' | 'RUNNING' | 'PAUSED' | 'ENDED';
  ends_at: string;
  cameras: {
    id: string;
    label: string;
    status: 'UNKNOWN' | 'ONLINE' | 'DEGRADED' | 'OFFLINE';
    degraded_reason: 'COVERED' | 'MOVED' | 'FROZEN' | null;
  }[];
  cameras_ready: boolean;
  students: number;
  students_without_template: number;
  opens_at: string;
};

export type Alert = {
  id: string;
  type: 'PHONE_DETECTED' | 'UNKNOWN_PERSON' | 'UNVERIFIED_PERSON' | 'IDENTITY_CHANGED';
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  status: 'NEW' | 'ACKNOWLEDGED' | 'DISMISSED' | 'ESCALATED';
  event_count: number;
  first_event_at: string;
  last_event_at: string;
  camera_label: string | null;
  confidence: number | null;
  duration_ms: number | null;
  picture_id: string | null;
};

export type AlertDetail = Alert & {
  events: {
    id: string;
    started_at: string;
    ended_at: string | null;
    duration_ms: number | null;
    confidence: number | null;
    camera_label: string | null;
    picture_id: string | null;
  }[];
};

export type AttendanceRow = {
  student_id: string;
  matricule: string;
  full_name: string;
  status: 'ABSENT' | 'PRESENT' | 'LEFT_EARLY';
  arrived_late: boolean;
  method: 'FACE' | 'CHECK_IN' | 'MANUAL' | null;
  first_seen_at: string | null;
  last_seen_at: string | null;
  version: number;
};

export type Attendance = {
  items: AttendanceRow[];
  expected: number;
  present: number;
  absent: number;
  late: number;
  face_check: 'ON' | 'OFF' | 'NO_CONSENT' | 'NO_TEMPLATE';
  students_not_checked: number;
};
