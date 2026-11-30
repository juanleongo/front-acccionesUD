// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { setAppLocale } from '@/lib/i18n';
import type { UserProfile } from '../user-api';
import { AccountProfilePanel } from './AccountProfilePanel';

const updateProfile = vi.hoisted(() => vi.fn());
vi.mock('../user-api', () => ({ updatePersonalProfile: updateProfile }));

const user: UserProfile = {
  user_id: 'a39fb72f-ed97-4b59-91e0-b13363800b29',
  first_names: 'Dante',
  last_names: 'Santos',
  email: 'admin@example.org',
  phone: '+573043785697',
  country: 'CO',
  account_status: 'active',
  registered_at: '2026-11-30T00:00:00Z',
  is_premium: false,
  roles: ['administrator'],
  kyc_status: null,
  kyc_status_unavailable: false,
  interests: [],
  investor_level: null,
  mfa_enrolled: true,
};

beforeEach(() => {
  setAppLocale('es');
  updateProfile.mockReset();
});

it('muestra el perfil administrativo sin introducir flujos de inversión', () => {
  render(
    <AccountProfilePanel
      user={user}
      onSaved={vi.fn()}
      onLogout={vi.fn()}
      loggingOut={false}
    />,
  );
  expect(screen.getByRole('heading', { name: 'Dante Santos' })).toBeTruthy();
  expect(screen.getByText('Administrador')).toBeTruthy();
  expect(screen.getByText(user.email)).toBeTruthy();
  expect(
    screen.getByRole('heading', { name: 'Seguridad de acceso' }),
  ).toBeTruthy();
  expect(
    screen.queryByText(/Editar Intereses|Portafolio|Comisionista|Trámite KYC/),
  ).toBeNull();
});

it('reutiliza la edición y notifica al shell con los datos normalizados guardados', async () => {
  const saved = {
    first_names: 'María Fernanda',
    last_names: 'Santos',
    phone: user.phone,
    country: 'CO',
  };
  updateProfile.mockResolvedValue(saved);
  const onSaved = vi.fn();
  render(
    <AccountProfilePanel
      user={user}
      onSaved={onSaved}
      onLogout={vi.fn()}
      loggingOut={false}
    />,
  );
  fireEvent.change(screen.getByLabelText('Nombres'), {
    target: { value: ' mARÍA   fERNANDA ' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Guardar datos personales' }),
  );
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
  expect(updateProfile).toHaveBeenCalledWith({ first_names: 'María Fernanda' });
});

it('respeta el bloqueo de identidad y no ofrece editar intereses o iniciar KYC', () => {
  render(
    <AccountProfilePanel
      user={{ ...user, kyc_status: 'ACTIVE' }}
      onSaved={vi.fn()}
      onLogout={vi.fn()}
      loggingOut={false}
    />,
  );
  expect(screen.getByLabelText('Nombres')).toBeDisabled();
  expect(
    screen.queryByRole('button', { name: 'Guardar datos personales' }),
  ).toBeNull();
  expect(screen.queryByText(/Editar Intereses|continuar con KYC/)).toBeNull();
  expect(updateProfile).not.toHaveBeenCalled();
});

it('presenta el estado MFA real y permite cerrar sesión con estado de espera', () => {
  const onLogout = vi.fn();
  const view = render(
    <AccountProfilePanel
      user={{ ...user, mfa_enrolled: false }}
      onSaved={vi.fn()}
      onLogout={onLogout}
      loggingOut={false}
    />,
  );
  expect(screen.getByText('Sin activar')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
  expect(onLogout).toHaveBeenCalledOnce();
  view.rerender(
    <AccountProfilePanel
      user={user}
      onSaved={vi.fn()}
      onLogout={onLogout}
      loggingOut
      error="No se pudo cerrar la sesión."
    />,
  );
  expect(
    screen.getByRole('button', { name: 'Cerrando sesión…' }),
  ).toBeDisabled();
  expect(screen.getByLabelText('Nombres')).toBeDisabled();
  expect(screen.getByRole('alert').textContent).toBe(
    'No se pudo cerrar la sesión.',
  );
});

it('traduce el perfil sin alterar los datos de la cuenta', () => {
  setAppLocale('en');
  render(
    <AccountProfilePanel
      user={user}
      onSaved={vi.fn()}
      onLogout={vi.fn()}
      loggingOut={false}
    />,
  );
  expect(screen.getByRole('heading', { name: 'My profile' })).toBeTruthy();
  expect(screen.getByText('Administrator')).toBeTruthy();
  expect(screen.getByText('Colombia', { selector: 'dd' })).toBeTruthy();
  expect(screen.getByText(user.email)).toBeTruthy();
});
