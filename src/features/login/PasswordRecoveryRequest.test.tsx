// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { setAppLocale } from '@/lib/i18n';
import { PasswordRecoveryRequest } from './PasswordRecoveryRequest';

const requestReset = vi.hoisted(() => vi.fn());
vi.mock('./password-api', () => ({ requestPasswordReset: requestReset }));

beforeEach(() => {
  setAppLocale('es');
  requestReset.mockReset();
});

it('envía el correo y muestra un mensaje genérico sin revelar la cuenta', async () => {
  requestReset.mockResolvedValue({ status: 'accepted' });
  render(<PasswordRecoveryRequest />);
  fireEvent.change(screen.getByLabelText('Correo electrónico'), {
    target: { value: 'ana@example.com' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar enlace' }));
  await waitFor(() =>
    expect(requestReset).toHaveBeenCalledWith('ana@example.com'),
  );
  expect(screen.getByRole('status')).toHaveTextContent(
    'Si existe una cuenta con ese correo',
  );
});

it('valida el formato del correo antes de llamar al servidor', () => {
  render(<PasswordRecoveryRequest />);
  fireEvent.change(screen.getByLabelText('Correo electrónico'), {
    target: { value: 'ana@' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar enlace' }));
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Ingresa un correo electrónico válido',
  );
  expect(requestReset).not.toHaveBeenCalled();
});

it('traduce el límite de solicitudes', async () => {
  requestReset.mockRejectedValue(
    new ApiError('http', 'Too many requests', { status: 429 }),
  );
  render(<PasswordRecoveryRequest />);
  fireEvent.change(screen.getByLabelText('Correo electrónico'), {
    target: { value: 'ana@example.com' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar enlace' }));
  await waitFor(() =>
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Demasiadas solicitudes',
    ),
  );
});
