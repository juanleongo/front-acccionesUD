// @vitest-environment jsdom
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { LoginForm } from './LoginForm';
import { RecoveryCodesProvider } from './RecoveryCodes';

const replace = vi.hoisted(() => vi.fn());
const requestMock = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));
vi.mock('@/lib/api/client', () => ({ browserHttp: { request: requestMock } }));
afterEach(() => {
  sessionStorage.clear();
  vi.useRealTimers();
  replace.mockClear();
});

it('mantiene los códigos tras verificar y espera Continuar antes de finalizar el registro', async () => {
  const finish = vi.fn().mockResolvedValue(undefined);
  requestMock.mockResolvedValue({
    user: {
      user_id: '00112233-4455-4677-8899-aabbccddeeff',
      email: 'ana@example.org',
      account_status: 'active',
    },
    recovery_codes: ['ABC1234567', 'DEF1234567'],
    recovery_codes_remaining: 2,
  });
  render(
    <RecoveryCodesProvider>
      <LoginForm
        registrationStatus="active"
        onRegisteredUserVerified={finish}
        initialChallenge={{
          mfa_token: 'challenge',
          mfa_expires_at: new Date(Date.now() + 60_000).toISOString(),
          totp_enrollment: null,
        }}
      />
    </RecoveryCodesProvider>,
  );
  fireEvent.change(screen.getByLabelText('Código del autenticador'), {
    target: { value: '123456' },
  });
  fireEvent.submit(
    screen.getByLabelText('Código del autenticador').closest('form')!,
  );
  expect(await screen.findByText('ABC1234567')).toBeVisible();
  vi.useFakeTimers();
  vi.advanceTimersByTime(120_000);
  expect(screen.getByText('ABC1234567')).toBeVisible();
  expect(finish).not.toHaveBeenCalled();
  expect(replace).not.toHaveBeenCalled();
  vi.useRealTimers();
  fireEvent.click(screen.getByRole('button', { name: 'Continuar al panel' }));
  expect(finish).toHaveBeenCalledOnce();
});

it('valida correo incompleto con el aviso estilizado y no con tooltip del navegador', async () => {
  render(
    <RecoveryCodesProvider>
      <LoginForm />
    </RecoveryCodesProvider>,
  );
  const emailInput = screen.getByLabelText('Correo electrónico');
  expect(emailInput.closest('form')).toHaveAttribute('novalidate');
  fireEvent.change(emailInput, { target: { value: 'sasad1@' } });
  fireEvent.change(screen.getByLabelText('Contraseña'), {
    target: { value: 'Secret123' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Ingresa un correo electrónico válido (ej. nombre@correo.com).',
  );
  expect(emailInput).toHaveAttribute('aria-invalid', 'true');
  expect(requestMock).not.toHaveBeenCalled();
});

it('sustituye el formulario por carga mientras espera la validación del servidor', async () => {
  let resolve!: (value: unknown) => void;
  requestMock.mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  render(
    <RecoveryCodesProvider>
      <LoginForm />
    </RecoveryCodesProvider>,
  );
  fireEvent.change(screen.getByLabelText('Correo electrónico'), {
    target: { value: 'prueba@example.test' },
  });
  fireEvent.change(screen.getByLabelText('Contraseña'), {
    target: { value: 'Password123' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
  expect(await screen.findByRole('status')).toHaveTextContent(
    'Validando tus datos',
  );
  expect(screen.queryByLabelText('Contraseña')).not.toBeInTheDocument();
  await act(async () =>
    resolve({
      mfa_token: 'challenge',
      mfa_expires_at: new Date(Date.now() + 60000).toISOString(),
      totp_enrollment: null,
    }),
  );
  expect(await screen.findByLabelText('Código del autenticador')).toBeVisible();
});

it('mantiene la carga después de MFA hasta que el router abre el panel', async () => {
  requestMock.mockResolvedValueOnce({
    user: {
      user_id: 'user',
      email: 'user@example.test',
      account_status: 'active',
    },
    recovery_codes: null,
    recovery_codes_remaining: null,
  });
  render(
    <RecoveryCodesProvider>
      <LoginForm
        initialChallenge={{
          mfa_token: 'challenge',
          mfa_expires_at: new Date(Date.now() + 60000).toISOString(),
          totp_enrollment: null,
        }}
      />
    </RecoveryCodesProvider>,
  );
  fireEvent.change(screen.getByLabelText('Código del autenticador'), {
    target: { value: '123456' },
  });
  fireEvent.submit(
    screen.getByLabelText('Código del autenticador').closest('form')!,
  );
  await waitFor(() => expect(replace).toHaveBeenCalledWith('/dashboard'));
  expect(screen.getByRole('status')).toHaveTextContent('Abriendo tu panel');
  expect(screen.queryByLabelText('Contraseña')).not.toBeInTheDocument();
});

it('no concede una ruta administrativa por el texto del correo', async () => {
  requestMock.mockResolvedValueOnce({
    user: {
      user_id: '00112233-4455-4677-8899-aabbccddeeff',
      email: 'admin@example.com',
      account_status: 'active',
    },
    recovery_codes: null,
    recovery_codes_remaining: null,
  });
  render(
    <RecoveryCodesProvider>
      <LoginForm
        initialChallenge={{
          mfa_token: 'challenge',
          mfa_expires_at: new Date(Date.now() + 60000).toISOString(),
          totp_enrollment: null,
        }}
      />
    </RecoveryCodesProvider>,
  );
  fireEvent.change(screen.getByLabelText('Código del autenticador'), {
    target: { value: '123456' },
  });
  fireEvent.submit(
    screen.getByLabelText('Código del autenticador').closest('form')!,
  );
  await waitFor(() => expect(replace).toHaveBeenCalledWith('/dashboard'));
});

it('informa el bloqueo temporal por demasiados intentos de inicio de sesión (HTTP 429)', async () => {
  requestMock.mockRejectedValueOnce(
    new ApiError('http', 'Too many login attempts.', {
      status: 429,
      code: 'LOGIN_THROTTLED',
    }),
  );
  render(
    <RecoveryCodesProvider>
      <LoginForm />
    </RecoveryCodesProvider>,
  );
  fireEvent.change(screen.getByLabelText('Correo electrónico'), {
    target: { value: 'prueba@example.test' },
  });
  fireEvent.change(screen.getByLabelText('Contraseña'), {
    target: { value: 'WrongPassword123' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Demasiados intentos de inicio de sesión.',
  );
});

it('conserva el correo registrado y vuelve al inicio de sesión cuando el reto MFA expiró al verificar', async () => {
  requestMock.mockClear();
  render(
    <RecoveryCodesProvider>
      <LoginForm
        initialEmail="mateo.benavides.accionesud@gmail.com"
        registrationStatus="pending_broker_activation"
        initialChallenge={{
          mfa_token: 'expired-challenge',
          mfa_expires_at: new Date(Date.now() - 1000).toISOString(),
          totp_enrollment: {
            secret: 'OESWUUCT4WQWLEG4MRS455JGECPCCR4E',
            otpauth_uri: 'otpauth://totp/Acciones%20UD:mateo@gmail.com',
          },
        }}
      />
    </RecoveryCodesProvider>,
  );
  expect(await screen.findByLabelText('Correo electrónico')).toHaveValue(
    'mateo.benavides.accionesud@gmail.com',
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'La verificación venció',
  );
  expect(requestMock).not.toHaveBeenCalled();
});

it('ofrece recuperar la contraseña desde el inicio de sesión', () => {
  render(
    <RecoveryCodesProvider>
      <LoginForm />
    </RecoveryCodesProvider>,
  );
  expect(
    screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' }),
  ).toHaveAttribute('href', '/recuperar-contrasena');
});

it('muestra la referencia cuando el servicio no logra verificar el código', async () => {
  requestMock.mockRejectedValueOnce(
    new ApiError('http', 'Service unavailable', {
      status: 503,
      requestId: 'mfa-check-test',
    }),
  );
  render(
    <RecoveryCodesProvider>
      <LoginForm
        initialChallenge={{
          mfa_token: 'challenge',
          mfa_expires_at: new Date(Date.now() + 60000).toISOString(),
          totp_enrollment: null,
        }}
      />
    </RecoveryCodesProvider>,
  );
  fireEvent.change(screen.getByLabelText('Código del autenticador'), {
    target: { value: '123456' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Verificar' }));
  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent(
    'No pudimos comprobar el código en este momento',
  );
  expect(alert).toHaveTextContent('Referencia: mfa-check-test');
  expect(screen.getByLabelText('Código del autenticador')).toBeVisible();
});
