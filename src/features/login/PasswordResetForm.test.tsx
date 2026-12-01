// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { setAppLocale } from '@/lib/i18n';
import { PasswordResetForm } from './PasswordResetForm';

const confirmReset = vi.hoisted(() => vi.fn());
vi.mock('./password-api', () => ({ confirmPasswordReset: confirmReset }));

beforeEach(() => {
  setAppLocale('es');
  confirmReset.mockReset();
});

it('muestra un enlace inválido cuando falta el token', () => {
  render(<PasswordResetForm token="" />);
  expect(
    screen.getByRole('heading', { name: 'Enlace no válido' }),
  ).toBeVisible();
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Solicita un enlace nuevo desde la página de recuperación',
  );
  expect(
    screen.getByRole('link', { name: 'Solicitar un enlace nuevo' }),
  ).toHaveAttribute('href', '/recuperar-contrasena');
});

it('rechaza una confirmación distinta sin llamar al servidor', () => {
  render(<PasswordResetForm token="token-123" />);
  fireEvent.change(screen.getByLabelText('Nueva contraseña'), {
    target: { value: 'Password123' },
  });
  fireEvent.change(screen.getByLabelText('Confirmar contraseña'), {
    target: { value: 'Password124' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
  expect(screen.getByRole('alert')).toHaveTextContent(
    'La confirmación no coincide',
  );
  expect(confirmReset).not.toHaveBeenCalled();
});

it('confirma el cambio y ofrece volver al inicio de sesión', async () => {
  confirmReset.mockResolvedValue(undefined);
  render(<PasswordResetForm token="token-123" />);
  fireEvent.change(screen.getByLabelText('Nueva contraseña'), {
    target: { value: 'Password123' },
  });
  fireEvent.change(screen.getByLabelText('Confirmar contraseña'), {
    target: { value: 'Password123' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
  await waitFor(() =>
    expect(confirmReset).toHaveBeenCalledWith({
      token: 'token-123',
      new_password: 'Password123',
      confirm_password: 'Password123',
    }),
  );
  expect(screen.getByRole('status')).toHaveTextContent(
    'Ya puedes iniciar sesión con tu nueva contraseña',
  );
  expect(screen.getByRole('link', { name: 'Iniciar sesión' })).toHaveAttribute(
    'href',
    '/login',
  );
});

it('explica que el enlace venció cuando el token ya no es válido', async () => {
  confirmReset.mockRejectedValue(
    new ApiError('http', 'Invalid token', {
      status: 400,
      code: 'PASSWORD_RESET_INVALID',
    }),
  );
  render(<PasswordResetForm token="expired" />);
  fireEvent.change(screen.getByLabelText('Nueva contraseña'), {
    target: { value: 'Password123' },
  });
  fireEvent.change(screen.getByLabelText('Confirmar contraseña'), {
    target: { value: 'Password123' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
  await waitFor(() =>
    expect(screen.getByRole('alert')).toHaveTextContent(
      'El enlace no es válido o venció',
    ),
  );
});
