// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  PreferencesStepFields,
  type PreferencesStepFieldsProps,
} from './components/PreferencesStepFields';

function setup(overrides: Partial<PreferencesStepFieldsProps> = {}) {
  const props: PreferencesStepFieldsProps = {
    hidden: false,
    disabled: false,
    investorLevel: '',
    selectedInterests: [],
    interestOptions: { markets: ['NASDAQ'], sectors: ['Tecnología'] },
    interestsPending: false,
    interestsError: false,
    invalidField: null,
    fieldError: '',
    onChangeInvestorLevel: vi.fn(),
    onToggleInterest: vi.fn(),
    onRemoveInterest: vi.fn(),
    onRetryInterests: vi.fn(),
    ...overrides,
  };
  const view = render(
    <form aria-label="registro" noValidate>
      <PreferencesStepFields {...props} />
    </form>,
  );
  return { ...view, props };
}

describe('PreferencesStepFields interests', () => {
  it('adapts broker onboarding to professional interests without investor services', () => {
    const { props } = setup({ kind: 'broker', selectedInterests: ['NASDAQ'] });
    expect(
      screen.getByText('Mercados y sectores de interés (opcional)'),
    ).toBeVisible();
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(screen.queryByText(/Nivel de experiencia/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('checkbox', { name: /acompañamiento|prémium/ }),
    ).not.toBeInTheDocument();
    const data = new FormData(screen.getByRole('form') as HTMLFormElement);
    expect(data.getAll('interests')).toEqual(['NASDAQ']);
    for (const name of [
      'investor_level',
      'broker_requested',
      'premium_requested',
    ])
      expect(data.has(name)).toBe(false);
    fireEvent.click(
      screen.getByRole('checkbox', { name: /Recibir el informe mensual/ }),
    );
    expect(
      new FormData(screen.getByRole('form') as HTMLFormElement).has(
        'monthly_report',
      ),
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Tecnología' }));
    expect(props.onToggleInterest).toHaveBeenCalledWith('Tecnología');
  });

  it('retains experience and additional services for investor onboarding', () => {
    setup();
    expect(screen.getByRole('radiogroup')).toBeVisible();
    expect(
      screen.getByRole('checkbox', { name: /Solicitar acompañamiento/ }),
    ).toBeVisible();
    expect(
      screen.getByRole('checkbox', { name: /Solicitar el plan prémium/ }),
    ).toBeVisible();
  });
  it('renders the backend catalog and reports the chosen value', () => {
    const { props } = setup();

    expect(screen.getByText('Mercados')).toBeInTheDocument();
    expect(screen.getByText('Sectores')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'NASDAQ' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(
      screen.getByRole('button', { name: 'Tecnología' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'NASDAQ' }));

    expect(props.onToggleInterest).toHaveBeenCalledWith('NASDAQ');
  });

  it('sends the selected catalog value with the form', () => {
    const { props } = setup({ selectedInterests: ['NASDAQ'] });

    const form = new FormData(screen.getByRole('form') as HTMLFormElement);
    expect(form.getAll('interests')).toEqual(['NASDAQ']);
    expect(screen.getByRole('button', { name: 'NASDAQ' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Quitar NASDAQ' }));
    expect(props.onRemoveInterest).toHaveBeenCalledWith('NASDAQ');
  });

  it('does not offer any value outside the catalog', () => {
    setup({ interestOptions: { markets: [], sectors: [] } });

    expect(
      screen.getByText(/Todavía no hay intereses disponibles/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'NASDAQ' })).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('shows a loading state before the catalog arrives', () => {
    setup({ interestsPending: true, interestOptions: undefined });

    expect(
      screen.getByText('Cargando intereses disponibles…'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'NASDAQ' })).toBeNull();
  });

  it('allows retrying when the catalog request fails', () => {
    const { props } = setup({
      interestsError: true,
      interestOptions: undefined,
    });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'No se pudieron cargar los intereses disponibles.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(props.onRetryInterests).toHaveBeenCalledTimes(1);
  });

  it('marks the interests block when the backend rejects it', () => {
    setup({
      invalidField: 'interests',
      fieldError: 'Elige intereses de la lista disponible.',
    });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Elige intereses de la lista disponible.',
    );
  });
});
