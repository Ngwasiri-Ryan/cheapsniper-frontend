'use client';

import { PersonName } from '@/components/person-name';
import { SearchInput } from '@/components/filters';
import { StatusDot } from '@/components/status-dot';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as z from 'zod';
import { FormSheet } from '@/components/form-sheet';
import { Icons } from '@/components/icons';
import { ListTable, useCursor, type Columns } from '@/components/list-table';
import { Page } from '@/components/page';
import { DeleteSheet } from '@/components/delete-sheet';
import { RowButtons } from '@/components/row-buttons';
import { useConfirm } from '@/components/use-confirm';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { useAuth } from '@/features/auth/auth-provider';
import { api } from '@/lib/api';
import { ROLES, type Page as ApiPage, type Role, type User } from '@/lib/api-types';
import { useAppForm } from '@/lib/form';
import { ifMatch, useApi, useCreate, useRun } from '@/lib/queries';

type Secret = { name: string; password: string | null };

function CreateUserForm({ onCreated }: { onCreated: (secret: Secret) => void }) {
  const { t } = useTranslation();
  const run = useRun();
  const create = useCreate();
  const form = useAppForm({
    defaultValues: { username: '', full_name: '', email: '', roles: [] as string[] },
    validators: {
      onSubmit: z.object({
        username: z.string().regex(/^[A-Za-z0-9._-]{3,64}$/, t('errors.validation_failed')),
        full_name: z.string().trim().min(1, t('errors.validation_failed')).max(200),
        email: z.union([z.literal(''), z.email(t('errors.validation_failed'))]),
        roles: z.array(z.string())
      })
    },
    onSubmit: async ({ value }) => {
      await run(async () => {
        const result = await create<{ user: User; one_time_password: string | null }>('/users', {
          ...value,
          email: value.email || null
        });
        onCreated({ name: result.user.full_name, password: result.one_time_password });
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
        <form.AppField
          name='username'
          children={(field) => (
            <field.TextField label={t('users.username')} required autoComplete='off' />
          )}
        />
        <form.AppField
          name='full_name'
          children={(field) => <field.TextField label={t('users.fullName')} required />}
        />
        <form.AppField
          name='email'
          children={(field) => <field.TextField label={t('users.email')} type='email' />}
        />
        <form.AppField
          name='roles'
          mode='array'
          children={(field) => (
            <field.CheckboxGroupField
              label={t('users.roles')}
              options={ROLES.map((role) => ({ value: role, label: t(`roles.${role}`) }))}
            />
          )}
        />
        <form.AppForm>
          <form.SubmitButton>{t('users.create')}</form.SubmitButton>
        </form.AppForm>
      </FieldGroup>
    </form>
  );
}

function EditUserForm({ user, own, onSaved }: { user: User; own: boolean; onSaved: () => void }) {
  const { t } = useTranslation();
  const run = useRun();
  const form = useAppForm({
    defaultValues: {
      full_name: user.full_name,
      email: user.email ?? '',
      roles: user.roles.map((r) => r.role) as string[]
    },
    validators: {
      onSubmit: z.object({
        full_name: z.string().trim().min(1, t('errors.validation_failed')).max(200),
        email: z.union([z.literal(''), z.email(t('errors.validation_failed'))]),
        roles: z.array(z.string())
      })
    },
    onSubmit: async ({ value }) => {
      const saved = await run(
        () =>
          api(`/users/${user.id}`, {
            method: 'PATCH',
            // Nobody changes their own roles.
            body: {
              full_name: value.full_name,
              email: value.email || null,
              ...(own ? {} : { roles: value.roles })
            },
            headers: ifMatch(user.version!)
          }),
        t('users.saved')
      );
      if (saved) onSaved();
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
        <form.AppField
          name='full_name'
          children={(field) => <field.TextField label={t('users.fullName')} required />}
        />
        <form.AppField
          name='email'
          children={(field) => <field.TextField label={t('users.email')} type='email' />}
        />
        {!own && (
          <form.AppField
            name='roles'
            mode='array'
            children={(field) => (
              <field.CheckboxGroupField
                label={t('users.roles')}
                options={ROLES.map((role) => ({ value: role, label: t(`roles.${role}`) }))}
              />
            )}
          />
        )}
        <form.AppForm>
          <form.SubmitButton>{t('common.save')}</form.SubmitButton>
        </form.AppForm>
      </FieldGroup>
    </form>
  );
}

/** SCR-20. Administrators manage accounts; officers only approve roles. */
export function UsersScreen() {
  const { t } = useTranslation();
  const { me, roles } = useAuth();
  const isAdmin = roles.includes('ADMIN');
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [doomed, setDoomed] = useState<User | null>(null);
  const [secret, setSecret] = useState<Secret | null>(null);
  const cursor = useCursor();
  const run = useRun();
  const { ask, dialog } = useConfirm();
  const params = new URLSearchParams({ limit: String(cursor.size) });
  if (query) params.set('q', query);
  if (cursor.cursor) params.set('cursor', cursor.cursor);
  const users = useApi<ApiPage<User>>(`/users?${params}`);

  const approve = (user: User, role: Role) =>
    run(() => api(`/users/${user.id}/roles/${role}/approve`, { method: 'POST' }));

  const setActive = (user: User) =>
    ask(
      t(user.is_active ? 'users.confirmDeactivate' : 'users.confirmActivate', {
        name: user.full_name
      }),
      () =>
        run(() =>
          api(`/users/${user.id}`, {
            method: 'PATCH',
            body: { is_active: !user.is_active },
            headers: ifMatch(user.version!)
          })
        )
    );

  const resetPassword = (user: User) =>
    ask(t('users.confirmReset', { name: user.full_name }), () =>
      run(async () => {
        const result = await api<{ one_time_password: string }>(
          `/users/${user.id}/reset-password`,
          { method: 'POST' }
        );
        setSecret({ name: user.full_name, password: result.one_time_password });
      })
    );

  const columns: Columns<User> = [
    {
      id: 'name',
      header: t('users.fullName'),
      cell: ({ row }) => <PersonName name={row.original.full_name} />
    },
    ...(isAdmin
      ? ([
          { id: 'username', header: t('users.username'), cell: ({ row }) => row.original.username }
        ] as Columns<User>)
      : []),
    {
      id: 'roles',
      header: t('users.roles'),
      cell: ({ row }) => (
        <div className='flex flex-wrap items-center gap-2'>
          {row.original.roles.map(({ role, status }) => (
            <span key={role} className='flex items-center gap-2'>
              {status === 'PENDING' ? (
                <StatusDot tone='wait'>
                  {t(`roles.${role}`)} ({t('users.pending')})
                </StatusDot>
              ) : (
                <Badge variant='outline'>{t(`roles.${role}`)}</Badge>
              )}
              {status === 'PENDING' && row.original.id !== me?.user.id && (
                <Button
                  size='sm'
                  variant='outline'
                  onClick={() => void approve(row.original, role)}
                >
                  {t('users.approve', { role: t(`roles.${role}`) })}
                </Button>
              )}
            </span>
          ))}
        </div>
      )
    },
    ...(isAdmin
      ? ([
          {
            id: 'status',
            header: t('users.status'),
            cell: ({ row }) => (
              <StatusDot tone={row.original.is_active ? 'good' : 'off'}>
                {t(row.original.is_active ? 'users.active' : 'users.inactive')}
              </StatusDot>
            )
          },
          {
            id: 'actions',
            header: '',
            cell: ({ row: { original: user } }) => {
              const own = user.id === me?.user.id;
              return (
                <RowButtons
                  name={user.full_name}
                  edit={{ onClick: () => setEditing(user) }}
                  remove={{
                    onClick: () => setDoomed(user),
                    blocked: own ? t('errors.own_account') : undefined
                  }}
                  more={
                    own
                      ? []
                      : [
                          {
                            label: t(user.is_active ? 'users.deactivate' : 'users.activate'),
                            onClick: () => setActive(user)
                          },
                          { label: t('users.reset'), onClick: () => resetPassword(user) }
                        ]
                  }
                />
              );
            }
          }
        ] as Columns<User>)
      : [])
  ];

  return (
    <Page
      roles={['ADMIN', 'OFFICER']}
      title={t('users.heading')}
      description={t('users.description')}
      action={
        isAdmin && (
          <Button onClick={() => setAdding(true)}>
            <Icons.add /> {t('users.new')}
          </Button>
        )
      }
    >
      {secret && (
        <Alert className='mb-4'>
          <AlertTitle>
            {t(secret.password ? 'users.oneTime' : 'users.alreadyShown', { name: secret.name })}
          </AlertTitle>
          <AlertDescription className='flex items-center gap-3'>
            {secret.password && <code className='text-base'>{secret.password}</code>}
            <Button size='sm' variant='outline' onClick={() => setSecret(null)}>
              {t('common.close')}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      <ListTable
        columns={columns}
        rows={users.data?.items}
        loading={users.loading}
        error={users.error}
        onRetry={users.reload}
        cursor={cursor}
        nextCursor={users.data?.next_cursor}
        emptyText={t(query ? 'empty.search' : 'empty.users')}
        toolbar={
          <SearchInput
            label={t('users.search')}
            value={query}
            onChange={(value) => {
              setQuery(value);
              cursor.reset();
            }}
          />
        }
      />
      <FormSheet open={adding} onClose={() => setAdding(false)} title={t('users.new')}>
        <CreateUserForm
          onCreated={(created) => {
            setSecret(created);
            setAdding(false);
          }}
        />
      </FormSheet>
      <FormSheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={t('common.editName', { name: editing?.full_name })}
      >
        {editing && (
          <EditUserForm
            user={editing}
            own={editing.id === me?.user.id}
            onSaved={() => setEditing(null)}
          />
        )}
      </FormSheet>
      <DeleteSheet
        open={doomed !== null}
        onClose={() => setDoomed(null)}
        title={t('common.deleteName', { name: doomed?.full_name })}
        message={t('users.confirmDelete', { name: doomed?.full_name })}
        onDelete={() => run(() => api(`/users/${doomed!.id}`, { method: 'DELETE' }))}
      />
      {dialog}
    </Page>
  );
}
