// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import { setAppLocale } from '@/lib/i18n';
import { Evidence } from './EvidenceDetails';

beforeEach(() => {
  setAppLocale('es');
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});

it('muestra categorías anidadas traducidas, con cantidades y sin JSON', () => {
  render(
    <Evidence
      title="Ver desglose"
      value={{
        by_level: { beginner: 8, experienced: 3 },
        by_broker: { without_broker: 14 },
      }}
    />,
  );
  fireEvent.click(screen.getByText('Ver desglose'));
  expect(
    screen.getByText('Por nivel de experiencia › Principiante'),
  ).toBeVisible();
  expect(screen.getByText('8')).toBeVisible();
  expect(
    screen.getByText('Por vínculo con comisionista › Sin comisionista'),
  ).toBeVisible();
  expect(screen.getByRole('dialog').textContent).not.toMatch(
    /[{}]|by_level|without_broker/,
  );
});

it('explica un indicador sin categorías y un calendario sin configuración', () => {
  render(
    <>
      <Evidence
        title="Indicador"
        description="Total de cuentas registradas."
        value={{}}
      />
      <Evidence
        title="Calendario"
        value={{
          timezone: 'America/New_York',
          default_schedule: null,
          overrides: [],
        }}
      />
    </>,
  );
  fireEvent.click(screen.getByText('Indicador'));
  expect(screen.getByText('Total de cuentas registradas.')).toBeVisible();
  expect(screen.getByText(/El servidor no proporciona/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
  fireEvent.click(screen.getByText('Calendario'));
  expect(screen.getByText('America/New_York')).toBeVisible();
  expect(screen.getByText('No informado')).toBeVisible();
  expect(screen.getByText('Sin registros')).toBeVisible();
});

it('separa los importes de los conteos y conserva identificadores y fechas', () => {
  render(
    <Evidence
      title="Detalle financiero"
      unit="USD"
      value={{
        commissions: '12.30',
        historical_terms_unknown_count: 4,
        excluded_non_usd_payments: 2,
        user_id: '001234567890123456',
        created_at: '2026-11-30T17:45:00Z',
        complete: false,
      }}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Detalle financiero' }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByText('$12.30 USD')).toBeVisible();
  expect(within(dialog).getByText('4')).toBeVisible();
  expect(within(dialog).getByText('2')).toBeVisible();
  expect(within(dialog).getByText('001234567890123456')).toBeVisible();
  expect(within(dialog).getByText(/ET$/)).toBeVisible();
  expect(within(dialog).queryByText('2026-11-30T17:45:00Z')).toBeNull();
  expect(within(dialog).getByText('No')).toBeVisible();
});

it('abre el desglose fuera de la tabla sin expandir la fila y devuelve el foco al cerrar', () => {
  const { container } = render(
    <table>
      <tbody>
        <tr>
          <td>
            <Evidence title="Detalle" value={{ by_level: { beginner: 8 } }} />
          </td>
        </tr>
      </tbody>
    </table>,
  );
  const trigger = screen.getByRole('button', { name: 'Detalle' });
  const row = container.querySelector('tr')!;
  const initialText = row.textContent;
  fireEvent.click(trigger);
  expect(container.querySelector('dialog')).toBeNull();
  expect(row.textContent).toBe(initialText);
  expect(screen.getByRole('dialog')).toBeVisible();
  fireEvent(
    screen.getByRole('dialog'),
    new Event('cancel', { cancelable: true }),
  );
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(trigger).toHaveFocus();
});
