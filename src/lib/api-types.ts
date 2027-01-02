import type { Unit } from './period';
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

export type Severity = 'LOW' | 'MEDIUM' | 'HIGH';
export type AlertStatus = 'NEW' | 'ACKNOWLEDGED' | 'DISMISSED' | 'ESCALATED';
export type Named = { id: string; full_name: string };
export type StudentRef = Named & { matricule: string };

export type Alert = {
  id: string;
  exam_room_id: string;
  exam_id: string;
  course_code: string;
  room: string;
  exam_mode: string;
  type: 'PHONE_DETECTED' | 'UNKNOWN_PERSON' | 'UNVERIFIED_PERSON' | 'IDENTITY_CHANGED' | 'MANUAL';
  severity: Severity;
  status: AlertStatus;
  event_count: number;
  first_event_at: string;
  last_event_at: string;
  version: number;
  needs_second_look: boolean;
  reraise_count: number;
  incident_id: string | null;
  incident_reference: string | null;
  student: StudentRef | null;
  source: 'AUTO' | 'MANUAL';
  observed_type: 'PHONE' | 'IDENTITY' | 'OTHER' | null;
  camera_label: string | null;
  confidence: number | null;
  duration_ms: number | null;
  picture_id: string | null;
};

export type Sighting = {
  id: string;
  started_at: string;
  ended_at: string | null;
  duration_ms: number | null;
  confidence: number | null;
  source: 'AUTO' | 'MANUAL';
  observed_type: string | null;
  camera_label: string | null;
  picture_id: string | null;
};

export type AlertAction = {
  action: string;
  reason: string | null;
  note: string | null;
  actor: string;
  at: string;
};

export type AlertDetail = Alert & {
  events: Sighting[];
  actions: AlertAction[];
  may_act: boolean;
  may_second_look: boolean;
};

export type AlertPage = { items: Alert[]; total: number; next_cursor: string | null };

export type IncidentStatus = 'OPEN' | 'ASSIGNED' | 'DECIDED' | 'APPEALED' | 'VOIDED';
export type Outcome = 'CONFIRMED' | 'DISMISSED' | 'INCONCLUSIVE';

export type Incident = {
  id: string;
  reference: string;
  status: IncidentStatus;
  outcome: Outcome | null;
  version: number;
  opened_at: string;
  exam_room_id: string;
  exam_id: string;
  course_code: string;
  course_name: string;
  room: string;
  student: StudentRef | null;
  reviewer: Named | null;
  legal_hold: boolean;
  picture_id: string | null;
};

export type IncidentDetail = Incident & {
  summary: string;
  opened_by: string | null;
  notified_at: string | null;
  appeal_deadline: string | null;
  appeal_reason: string | null;
  void_reason: string | null;
  hold_reason: string | null;
  release_requested_by: string | null;
  release_approved_by: string | null;
  release_at: string | null;
  alerts: (Alert & { events: Sighting[]; actions: AlertAction[] })[];
  decisions: {
    reviewer: string;
    outcome: Outcome;
    justification: string;
    is_appeal: boolean;
    at: string;
  }[];
  attendance: { status: string; arrived_late: boolean; first_seen_at: string | null } | null;
  breaks: { left_at: string; returned_at: string | null; reason: string }[];
  may: Record<
    | 'assign'
    | 'decide'
    | 'decline'
    | 'void'
    | 'add_alerts'
    | 'appeal'
    | 'letter'
    | 'hold'
    | 'request_release'
    | 'approve_release',
    boolean
  >;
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
  break_id: string | null;
  out_since: string | null;
  break_version: number | null;
  minutes_out: number;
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

export type WaitingKind =
  | 'alerts_open'
  | 'second_looks'
  | 'appeals'
  | 'cases_to_decide'
  | 'cameras_offline'
  | 'role_approvals';

export type Waiting = { total: number; items: { kind: WaitingKind; count: number }[] };

export type StudentFigures = {
  total: number;
  granted: number;
  none: number;
  withdrawn: number;
  photographed: number;
  ready: number;
  by_programme: {
    programme: string | null;
    other: number;
    granted: number;
    none: number;
    withdrawn: number;
  }[];
  unit: Unit;
  per_month: { month: string; added: number }[];
  programmes: string[];
};

export type AttendanceRecord = {
  exam_id: string;
  course_code: string;
  course_name: string;
  starts_at: string;
  building: string;
  room: string;
  status: 'ABSENT' | 'PRESENT' | 'LEFT_EARLY';
  arrived_late: boolean;
  method: 'FACE' | 'CHECK_IN' | 'MANUAL' | null;
  first_seen_at: string | null;
  last_seen_at: string | null;
};

export type OneStudentFigures = {
  expected: number;
  attended: number;
  left_early: number;
  late: number;
  alerts: number;
  cases: number;
  records: AttendanceRecord[] | null;
};

export type RoomFigures = {
  rooms: number;
  active: number;
  seats: number;
  buildings: number;
  without_camera: number;
  booked_week: number;
  cameras: number;
  online: number;
  degraded: number;
  offline: number;
  unknown: number;
  disabled: number;
  cameras_per_room: { room: string; online: number; attention: number; other: number }[];
  seats_by_building: { building: string; seats: number }[];
  unit: Unit;
  outages_per_week: {
    week: string;
    offline: number;
    covered: number;
    moved: number;
    frozen: number;
  }[];
  camera_days: { title: string; day: string; count: number }[];
  outage_hours: { at: string; count: number }[];
  room_weeks: { title: string; day: string; count: number; classroom_id: string }[];
};

type AttendanceCounts = { present: number; absent: number; left_early: number };

export type AttendanceFigures = AttendanceCounts & {
  expected: number;
  late: number;
  by_face: number;
  by_staff: number;
  by_check_in: number;
  unit: Unit;
  per_week: (AttendanceCounts & { week: string })[];
  by_programme: (AttendanceCounts & { programme: string | null; expected: number; late: number })[];
  programme_weeks: { title: string; day: string; count: number }[];
  arrivals: { minute: number; count: number }[];
  programmes: string[];
};

export type AttendanceItem = Omit<AttendanceRecord, 'last_seen_at'> & {
  enrolment_id: string;
  student_id: string;
  matricule: string;
  full_name: string;
  programme: string | null;
};

export type StudentAttendance = AttendanceCounts & {
  student_id: string;
  matricule: string;
  full_name: string;
  programme: string | null;
  expected: number;
  late: number;
};

export type ExamFigures = Record<
  | 'total'
  | 'draft'
  | 'scheduled'
  | 'running'
  | 'ended'
  | 'under_review'
  | 'closed'
  | 'cancelled'
  | 'abandoned'
  | 'places',
  number
> & {
  graphs: {
    unit: Unit;
    per_week: ({ week: string } & Record<
      'draft' | 'scheduled' | 'running' | 'completed' | 'cancelled',
      number
    >)[];
    places_per_week: { week: string; filled: number; free: number }[];
    slots: { at: string; count: number }[];
    gaps: { rooms: number; without_invigilator: number; without_camera: number };
  } | null;
};

export type AlertFigures = Record<
  'total' | 'open' | 'high_open' | 'last_day' | 'dismissed' | 'escalated',
  number
> & {
  second_looks: number | null;
  median_seconds: number | null;
  unit: Unit;
  per_week: ({ week: string } & Record<'phone' | 'identity' | 'noted' | 'other', number>)[];
  kinds: {
    title: 'phone' | 'identity' | 'noted' | 'other';
    day: Alert['severity'];
    count: number;
  }[];
  response: { minutes: number; count: number }[];
  officer: {
    funnel: Record<'raised' | 'handled' | 'escalated' | 'confirmed', number>;
    hours: { at: string; count: number }[];
    false_alarms: { title: string; count: number; camera_id: string }[];
  } | null;
};

export type CaseFigures = Record<
  | 'total'
  | 'open'
  | 'assigned'
  | 'decided'
  | 'appealed'
  | 'voided'
  | 'confirmed'
  | 'dismissed'
  | 'inconclusive',
  number
> & {
  ages: Record<'week' | 'fortnight' | 'month' | 'older', number>;
  officer: {
    unit: Unit;
    per_month: { month: string; opened: number; closed: number }[];
    appeals: Record<'waiting' | 'confirmed' | 'dismissed' | 'inconclusive', number>;
  } | null;
};

type WeekCount = { week: string; count: number };

export type UserFigures = {
  total: number;
  active: number | null;
  deactivated: number | null;
  never_signed_in: number | null;
  awaiting_approval: number;
  roles: Record<'admin' | 'officer' | 'invigilator' | 'reviewer' | 'auditor', number>;
  unit: Unit;
  sign_ins_per_week: WeekCount[] | null;
};

export type AuditFigures = Record<
  | 'last_day'
  | 'last_week'
  | 'people'
  | 'sign_ins'
  | 'failed'
  | 'views'
  | 'total'
  | 'all_sign_ins'
  | 'all_failed'
  | 'all_evidence_views'
  | 'all_photo_views',
  number
> & {
  per_day: ({ day: string } & Record<'sessions' | 'failed' | 'views' | 'changes', number>)[];
  views_per_week: WeekCount[];
  day_unit: Unit;
  week_unit: Unit;
};

export type HomeFigures = {
  institution: string | null;
  last_sign_in: string | null;
  ip: string | null;
  user_agent: string | null;
  next_exam: { id: string; course_code: string; starts_at: string } | null;
  students: number | null;
  exams: number | null;
  open_alerts: number | null;
  severities: Record<'high' | 'medium' | 'low', number> | null;
  open_cases: number | null;
  staff: number | null;
  buildings:
    | { building: string; rooms: number; seats: number; cameras: number; online: number }[]
    | null;
  my_rooms:
    | {
        exam_id: string;
        course_code: string;
        room: string;
        starts_at: string;
        ends_at: string;
        state: string;
      }[]
    | null;
};
