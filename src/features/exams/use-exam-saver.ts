'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import type { Exam } from '@/lib/api-types';
import { ifMatch, useRun } from '@/lib/queries';

export type Save = (
  method: 'PUT' | 'PATCH' | 'POST',
  path: string,
  body?: unknown
) => Promise<boolean>;

/**
 * Saves changes to one exam in the order they were made, so that ticking several boxes quickly
 * does not make them collide. While `saving` is true a screen may show what was just chosen;
 * afterwards what the server holds is what counts, so a refused change is undone on screen.
 */
export function useExamSaver(exam: Exam | undefined) {
  const run = useRun();
  const version = useRef(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const [pending, setPending] = useState(0);

  useEffect(() => {
    if (exam && pending === 0) version.current = exam.version;
  }, [exam, pending]);

  const save: Save = (method, path, body) => {
    const id = exam!.id;
    setPending((n) => n + 1);
    const next = queue.current.then(async () => {
      const saved = await run(async () => {
        await api(path, { method, body, headers: ifMatch(version.current) });
        version.current = (await api<Exam>(`/exams/${id}`)).version;
      });
      setPending((n) => n - 1);
      return saved;
    });
    queue.current = next;
    return next;
  };

  return { save, saving: pending > 0 };
}
