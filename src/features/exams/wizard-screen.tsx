'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Icons } from '@/components/icons';
import { LoadError } from '@/components/load-error';
import { Page } from '@/components/page';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/auth-provider';
import type { Exam } from '@/lib/api-types';
import { when } from '@/lib/dates';
import { useApi, useCreate, useRun } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { Checklist, useReadiness } from './checklist';
import { DetailsForm } from './details-form';
import { isPlanning } from './format';
import { InvigilatorsStep } from './invigilators-step';
import { RoomsStep } from './rooms-step';
import { RulesStep } from './rules-step';
import { StudentsStep } from './students-step';
import { useExamSaver, type Save } from './use-exam-saver';

const STEPS = ['details', 'rooms', 'students', 'invigilators', 'rules'] as const;
type Step = (typeof STEPS)[number];

/** The five steps side by side, each saying what it holds so far. */
function Stepper({
  step,
  summaries,
  done,
  onStep
}: {
  step: Step;
  summaries?: Record<Step, string>;
  done?: Record<Step, boolean>;
  onStep?: (step: Step) => void;
}) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('wizard.steps')} className='grid gap-2 sm:grid-cols-3 lg:grid-cols-5'>
      {STEPS.map((name, position) => (
        <button
          key={name}
          type='button'
          disabled={!onStep}
          aria-label={`${position + 1}. ${t(`wizard.step.${name}`)}`}
          aria-current={name === step ? 'step' : undefined}
          onClick={() => onStep?.(name)}
          className={cn(
            'flex items-center gap-3 rounded-xl border p-3 text-left transition-colors',
            name === step ? 'border-brand bg-brand/10' : 'border-border enabled:hover:bg-muted/50'
          )}
        >
          <span
            className={cn(
              'flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold',
              name === step && 'border-brand text-brand',
              done?.[name] && 'bg-brand border-brand text-white'
            )}
          >
            {done?.[name] ? <Icons.check className='size-4' /> : position + 1}
          </span>
          <span className='flex min-w-0 flex-col'>
            <span className='text-sm font-medium'>{t(`wizard.step.${name}`)}</span>
            {summaries && (
              <span className='text-muted-foreground truncate text-xs'>{summaries[name]}</span>
            )}
          </span>
        </button>
      ))}
    </nav>
  );
}

/** SCR-07, for a new exam: the first step creates the draft. */
export function NewExamScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const create = useCreate();
  const run = useRun();
  return (
    <Page roles={['OFFICER']} title={t('exams.new')} description={t('wizard.newDescription')}>
      <div className='mx-auto flex w-full max-w-6xl flex-col gap-6'>
        <Stepper step='details' />
        <Card className='mx-auto w-full max-w-2xl'>
          <CardContent>
            <DetailsForm
              submitLabel={t('wizard.saveDraft')}
              onSubmit={(values) =>
                run(async () => {
                  const exam = await create<Exam>('/exams', values);
                  router.push(`/dashboard/exams/${exam.id}/edit?step=rooms`);
                })
              }
            />
          </CardContent>
        </Card>
      </div>
    </Page>
  );
}

function Planner({ exam, save, saving }: { exam: Exam; save: Save; saving: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  // Only an officer schedules; an administrator may still prepare the exam.
  const officer = useAuth().roles.includes('OFFICER');
  const [step, setStep] = useQueryState('step', parseAsStringLiteral(STEPS).withDefault('details'));
  const index = STEPS.indexOf(step);
  const last = index === STEPS.length - 1;
  const ready = useReadiness(exam).every(([, passed]) => passed);
  const staffed = exam.rooms.filter((r) => r.invigilators.length > 0).length;
  const on = exam.rules.filter((r) => r.enabled).length;
  const summaries = {
    details: when(exam.starts_at),
    rooms: t('wizard.summary.rooms', { count: exam.rooms.length }),
    students: t('wizard.summary.students', { count: exam.student_count }),
    invigilators: t('wizard.summary.invigilators', { done: staffed, count: exam.rooms.length }),
    rules: t('wizard.summary.rules', { count: on })
  };
  const done = {
    details: true,
    rooms: exam.rooms.length > 0,
    students: exam.student_count > 0,
    invigilators: exam.rooms.length > 0 && staffed === exam.rooms.length,
    rules: on > 0
  };
  const finish = () => {
    toast.success(t('exams.saved'));
    router.push(`/dashboard/exams/${exam.id}`);
  };
  const props = { exam, save, saving };

  return (
    <div className='mx-auto flex w-full max-w-6xl flex-col gap-6'>
      <Stepper step={step} summaries={summaries} done={done} onStep={(s) => void setStep(s)} />
      <div className='flex flex-col gap-4'>
        {step === 'details' && (
          <Card className='mx-auto w-full max-w-2xl'>
            <CardContent>
              <DetailsForm
                initial={exam}
                onSubmit={(values) => save('PATCH', `/exams/${exam.id}`, values)}
              />
            </CardContent>
          </Card>
        )}
        {step === 'rooms' && <RoomsStep {...props} />}
        {step === 'students' && <StudentsStep {...props} />}
        {step === 'invigilators' && <InvigilatorsStep {...props} />}
        {step === 'rules' && (
          <>
            <RulesStep {...props} />
            <Checklist exam={exam} />
          </>
        )}
      </div>
      <div className='bg-background border-border/60 sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t py-3'>
        <Button
          variant='ghost'
          disabled={index === 0}
          onClick={() => void setStep(STEPS[index - 1]!)}
        >
          <Icons.chevronLeft /> {t('common.previous')}
        </Button>
        <p role='status' className='text-muted-foreground flex items-center gap-2 text-sm'>
          {saving ? (
            <Icons.spinner className='size-4 animate-spin' />
          ) : (
            <Icons.circleCheck className='text-brand size-4' />
          )}
          {t(saving ? 'wizard.saving' : 'wizard.allSaved')}
        </p>
        {last ? (
          <div className='flex gap-2'>
            <Button variant='outline' disabled={saving} onClick={finish}>
              {t('wizard.finish')}
            </Button>
            {officer && exam.state === 'DRAFT' && (
              <Button
                disabled={saving || !ready}
                onClick={() => void save('POST', `/exams/${exam.id}/schedule`)}
              >
                {t('wizard.schedule')}
              </Button>
            )}
          </div>
        ) : (
          <Button onClick={() => void setStep(STEPS[index + 1]!)}>
            {t('common.next')} <Icons.chevronRight />
          </Button>
        )}
      </div>
    </div>
  );
}

/** SCR-07, for an exam that exists. Each choice is saved as it is made. */
export function WizardScreen() {
  const { t } = useTranslation();
  const { examId } = useParams<{ examId: string }>();
  const exam = useApi<Exam>(`/exams/${examId}`);
  const data = exam.data;
  const saver = useExamSaver(data);

  return (
    <Page
      roles={['ADMIN', 'OFFICER']}
      title={data ? `${data.course_code} ${data.course_name}` : t('exams.heading')}
      description={t('wizard.description')}
      action={
        <Link href={`/dashboard/exams/${examId}`} className={buttonVariants({ variant: 'ghost' })}>
          {t('wizard.toExam')}
        </Link>
      }
    >
      {exam.error && <LoadError error={exam.error} onRetry={exam.reload} />}
      {exam.loading && <Skeleton className='h-64 w-full' />}
      {data && !isPlanning(data.state) && <p>{t('errors.exam_locked')}</p>}
      {data && isPlanning(data.state) && <Planner exam={data} {...saver} />}
    </Page>
  );
}
