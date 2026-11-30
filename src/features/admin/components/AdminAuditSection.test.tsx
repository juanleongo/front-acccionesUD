// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { setAppLocale } from '@/lib/i18n';
import type { AuditEntry } from '../admin-api';
import { AdminAuditSection } from './AdminAuditSection';

const entry: AuditEntry = {
  id: 'event-001234567890-full-id',
  actor_user_id: 'actor-001234567890-full-id',
  action: 'admin_notification_sent',
  target_type: 'user',
  target_id: 'target-001234567890-full-id',
  occurred_at: '2026-11-30T16:00:00Z',
  payload: {
    title: 'Mantenimiento programado',
    message: 'El sistema estará disponible nuevamente mañana.',
    source: 'admin',
    state: 'pending',
    channels: ['in_app', 'email', 'telegram'],
    deliveries: {
      in_app: { sent: 4, failed: 0, pending: 0 },
      email: { sent: 2, failed: 1, pending: 1 },
      telegram: {
        sent: 0,
        failed: 0,
        pending: 4,
        metadata: { attempts: [1, 2] },
      },
    },
  },
};

beforeEach(() => {
  setAppLocale('es');
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});

it('sustituye el JSON de la celda por un modal con contexto y todas las entregas', () => {
  const { container } = render(
    <AdminAuditSection
      auditLogs={[entry]}
      users={[]}
      auditFilterAction=""
      onChangeFilterAction={vi.fn()}
    />,
  );
  expect(screen.queryByText('Mantenimiento programado')).toBeNull();
  expect(container.querySelector('code')?.textContent).not.toContain('{');
  fireEvent.click(screen.getByRole('button', { name: 'Ver detalle' }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByText(entry.id)).toBeVisible();
  expect(within(dialog).getByText(entry.actor_user_id)).toBeVisible();
  expect(within(dialog).getByText(entry.target_id)).toBeVisible();
  expect(within(dialog).getByText('Administración')).toBeVisible();
  expect(within(dialog).getByText('Pendiente')).toBeVisible();
  const deliveries = within(dialog).getByRole('table', {
    name: 'Entregas por canal',
  });
  expect(within(deliveries).getAllByRole('row')).toHaveLength(4);
  expect(within(deliveries).getByText('Correo electrónico')).toBeVisible();
  expect(
    within(deliveries).getByRole('columnheader', { name: 'Fallidos' }),
  ).toBeVisible();
  expect(
    within(dialog).getByText(
      'Entregas por canal › Telegram › Información adicional › Intentos › Elemento 2',
    ),
  ).toBeVisible();
  expect(dialog.textContent).not.toContain('"deliveries":');
  expect(container.querySelector('dialog')).toBeNull();
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Cerrar detalle' }),
  );
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('traduce los nombres y los estados al inglés y conserva el contenido completo', () => {
  setAppLocale('en');
  render(
    <AdminAuditSection
      auditLogs={[entry]}
      users={[]}
      auditFilterAction=""
      onChangeFilterAction={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'View details' }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByText('Administration')).toBeVisible();
  expect(within(dialog).getByText('Pending', { selector: 'td' })).toBeVisible();
  expect(
    within(dialog).getByRole('columnheader', { name: 'Field' }),
  ).toBeVisible();
  expect(
    within(dialog).getByRole('columnheader', { name: 'Sent' }),
  ).toBeVisible();
  expect(within(dialog).getByText(entry.target_id)).toBeVisible();
});
