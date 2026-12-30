'use client';

import { useTranslation } from 'react-i18next';
import * as z from 'zod';
import { FieldDescription, FieldGroup } from '@/components/ui/field';
import { roomName } from '@/features/exams/format';
import type { Camera, Room } from '@/lib/api-types';
import { useAppForm } from '@/lib/form';

export function CameraForm({
  camera,
  rooms,
  submitLabel,
  onSubmit
}: {
  camera?: Camera;
  /** Given in the registry, where a camera can be placed in or moved to any room. */
  rooms?: Room[];
  submitLabel: string;
  onSubmit: (values: Record<string, unknown>) => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const invalid = t('errors.validation_failed');
  const form = useAppForm({
    defaultValues: {
      classroom_id: camera?.classroom_id ?? rooms?.[0]?.id ?? '',
      label: camera?.label ?? '',
      protocol: camera?.protocol ?? 'RTSP',
      host: camera?.host ?? '',
      port: (camera?.port ?? 8080) as number | undefined,
      path: camera?.path ?? '/h264_ulaw.sdp',
      username: camera?.username ?? '',
      password: ''
    },
    validators: {
      onSubmit: z.object({
        classroom_id: z.string(),
        label: z.string().trim().min(1, invalid).max(100),
        protocol: z.string(),
        host: z.string().trim().min(1, invalid).max(255),
        port: z.number({ error: invalid }).int().min(1, invalid).max(65535, invalid),
        path: z.string().regex(/^\/[^\s]*$/, invalid),
        username: z.string().max(100),
        password: z.string().max(128)
      })
    },
    onSubmit: async ({ value }) => {
      const { password, username, host, classroom_id, ...rest } = value;
      await onSubmit({
        ...rest,
        ...(rooms ? { classroom_id } : {}),
        host: host.trim(),
        username: username || null,
        // An empty box leaves a stored password as it is.
        ...(password ? { password } : {})
      });
    }
  });

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      <FieldGroup>
        <FieldDescription>{t('cameras.help')}</FieldDescription>
        {rooms && (
          <form.AppField
            name='classroom_id'
            children={(field) => (
              <field.SelectField
                label={t('rooms.name')}
                options={rooms.map((r) => ({ value: r.id, label: roomName(r) }))}
              />
            )}
          />
        )}
        <form.AppField
          name='label'
          children={(field) => <field.TextField label={t('cameras.label')} required />}
        />
        <form.AppField
          name='protocol'
          children={(field) => (
            <field.SelectField
              label={t('cameras.protocol')}
              options={['RTSP', 'MJPEG'].map((value) => ({ value, label: value }))}
            />
          )}
        />
        <form.AppField
          name='host'
          children={(field) => (
            <field.TextField label={t('cameras.host')} required placeholder='192.168.1.20' />
          )}
        />
        <form.AppField
          name='port'
          children={(field) => (
            <field.TextField label={t('cameras.port')} required type='number' min={1} max={65535} />
          )}
        />
        <form.AppField
          name='path'
          children={(field) => <field.TextField label={t('cameras.path')} required />}
        />
        <form.AppField
          name='username'
          children={(field) => <field.TextField label={t('cameras.username')} autoComplete='off' />}
        />
        <form.AppField
          name='password'
          children={(field) => (
            <field.TextField
              label={t(camera?.has_password ? 'cameras.newPassword' : 'cameras.password')}
              type='password'
              autoComplete='new-password'
            />
          )}
        />
        <form.AppForm>
          <form.SubmitButton>{submitLabel}</form.SubmitButton>
        </form.AppForm>
      </FieldGroup>
    </form>
  );
}
