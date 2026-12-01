// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { setAppLocale } from '@/lib/i18n';
import { ChangePasswordForm } from './ChangePasswordForm';

const change = vi.hoisted(() => vi.fn());
vi.mock('../password-api', () => ({ changePassword: change }));

beforeEach(() => {
  setAppLocale('es');
  change.mockReset();
});

function fill(current: string, next: string, confirmation: string) {
  fireEvent.change(screen.getByLabelText('Contraseña actual'), {
    target: { value: current },
  });
  fireEvent.change(screen.getByLabelText('Nueva contraseña'), {
    target: { value: next },
  });
  fireEvent.change(screen.getByLabelText('Confirmar nueva contraseña'), {
    target: { value: confirmation },
  });
}

it('explica que la contraseña actual es incorrecta', async () => {
  change.mockRejectedValue(
    new ApiError('http', 'Invalid password', {
      status: 400,
      code: 'INVALID_CURRENT_PASSWORD',
    }),
  );
  render(<ChangePasswordForm onChanged={vi.fn()} />);
  fill('WrongPassword123', 'FreshPassword123', 'FreshPassword123');
  fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
  await waitFor(() =>
    expect(screen.getByRole('alert')).toHaveTextContent(
      'La contraseña actual no es correcta',
    ),
  );
});

it('cambia la contraseña y notifica para cerrar la sesión', async () => {
  change.mockResolvedValue(undefined);
  const onChanged = vi.fn();
  render(<ChangePasswordForm onChanged={onChanged} />);
  fill('Password123', 'FreshPassword123', 'FreshPassword123');
  fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
  await waitFor(() =>
    expect(change).toHaveBeenCalledWith({
      current_password: 'Password123',
      new_password: 'FreshPassword123',
      confirm_password: 'FreshPassword123',
    }),
  );
  expect(onChanged).toHaveBeenCalledOnce();
});

it('no llama al servidor si la confirmación no coincide', () => {
  render(<ChangePasswordForm onChanged={vi.fn()} />);
  fill('Password123', 'FreshPassword123', 'FreshPassword124');
  fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
  expect(screen.getByRole('alert')).toHaveTextContent(
    'La confirmación no coincide',
  );
  expect(change).not.toHaveBeenCalled();
});
