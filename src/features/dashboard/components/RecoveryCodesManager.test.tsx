// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { browserHttp } from '@/lib/api/client';
import { RecoveryCodesManager } from './RecoveryCodesManager';
vi.mock('@/lib/api/client', () => ({ browserHttp: { request: vi.fn() } }));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it('no envía la operación antes de confirmar y permite cancelarla', () => {
  render(<RecoveryCodesManager enrolled />);
  fireEvent.click(
    screen.getByRole('button', { name: 'Regenerar códigos de recuperación' }),
  );
  expect(screen.getByText(/invalida todos tus códigos/)).toBeInTheDocument();
  expect(browserHttp.request).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  expect(browserHttp.request).not.toHaveBeenCalled();
});
it('genera una vez, permite copiar y descargar y exige reconocer el respaldo para ocultarlo', async () => {
  vi.mocked(browserHttp.request).mockResolvedValue({
    recovery_codes: ['TEST123456', 'TEST654321'],
  } as never);
  const copy = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: copy },
  });
  const create = vi.fn().mockReturnValue('blob:test');
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: create,
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: vi.fn(),
  });
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(() => {});
  render(<RecoveryCodesManager enrolled />);
  fireEvent.click(
    screen.getByRole('button', { name: 'Regenerar códigos de recuperación' }),
  );
  const confirm = screen.getByRole('button', {
    name: 'Confirmar regeneración',
  });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  await screen.findByText('TEST123456');
  expect(browserHttp.request).toHaveBeenCalledTimes(1);
  expect(browserHttp.request).toHaveBeenCalledWith(
    expect.objectContaining({
      path: '/api/v1/users/me/mfa/recovery-codes',
      method: 'POST',
      response: 'json',
    }),
  );
  const finish = screen.getByRole('button', {
    name: 'Finalizar y ocultar códigos',
  });
  expect(finish).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Copiar códigos' }));
  await waitFor(() =>
    expect(copy).toHaveBeenCalledWith(expect.stringContaining('TEST123456')),
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Descargar códigos (.txt)' }),
  );
  expect(create).toHaveBeenCalledWith(expect.any(Blob));
  expect(click).toHaveBeenCalledOnce();
  fireEvent.click(
    screen.getByRole('checkbox', {
      name: 'Ya guardé mis códigos en un lugar seguro',
    }),
  );
  fireEvent.click(finish);
  expect(screen.queryByText('TEST123456')).not.toBeInTheDocument();
});
it('un fallo no reintenta automáticamente una regeneración', async () => {
  vi.mocked(browserHttp.request).mockRejectedValue(new Error('offline'));
  render(<RecoveryCodesManager enrolled />);
  fireEvent.click(
    screen.getByRole('button', { name: 'Regenerar códigos de recuperación' }),
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirmar regeneración' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'No se pudieron recuperar',
  );
  expect(browserHttp.request).toHaveBeenCalledOnce();
  expect(
    screen.queryByRole('button', { name: 'Confirmar regeneración' }),
  ).not.toBeInTheDocument();
});
it('no permite regenerar si MFA no está activo', () => {
  render(<RecoveryCodesManager enrolled={false} />);
  expect(
    screen.getByText('Activa MFA antes de regenerar códigos.'),
  ).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
