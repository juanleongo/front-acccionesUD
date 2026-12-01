import { expect, it } from 'vitest';
import { readRegistration } from './contract';
import { readKyc } from './kyc-catalog';

function form(values: Record<string, string>, interests: string[] = []) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  for (const interest of interests) data.append('interests', interest);
  return data;
}

const fields = {
  first_names: 'ana maria',
  last_names: 'perez',
  email: '  Ana@Example.com ',
  phone: '+573001234567',
  country: 'CO',
  password: 'Password123',
  firm_name: 'Firma',
  license_number: 'LIC-1',
};

it('sends the selected catalog interests once, trimmed and in order', () => {
  const body = readRegistration(
    form(fields, ['NASDAQ', ' Tecnología ', 'NASDAQ']),
    'investor',
  );

  expect(body.interests).toEqual(['NASDAQ', 'Tecnología']);
  expect(body.email).toBe('Ana@Example.com');
  expect(body.first_names).toBe('Ana Maria');
});

it('sends no interests when the user selects none', () => {
  const body = readRegistration(form(fields), 'investor');

  expect(body.interests).toEqual([]);
  expect(body.investor_level).toBeNull();
  expect(body.terms_accepted).toBe(false);
});

it('adds the broker fields only for a broker registration', () => {
  expect(readRegistration(form(fields), 'broker')).toMatchObject({
    firm_name: 'Firma',
    license_number: 'LIC-1',
  });
  expect(readRegistration(form(fields), 'investor')).not.toHaveProperty(
    'firm_name',
  );
});

it('keeps broker market preferences without investor-only onboarding requests', () => {
  const body = readRegistration(
    form(
      {
        ...fields,
        investor_level: 'beginner',
        broker_requested: 'on',
        premium_requested: 'on',
        monthly_report: 'on',
      },
      ['NASDAQ', 'Tecnología'],
    ),
    'broker',
  );
  expect(body).toMatchObject({
    investor_level: null,
    broker_requested: false,
    premium_requested: false,
    monthly_report: true,
    interests: ['NASDAQ', 'Tecnología'],
    firm_name: 'Firma',
    license_number: 'LIC-1',
  });
});

it('preserves the investor experience and service choices', () => {
  expect(
    readRegistration(
      form({
        ...fields,
        investor_level: 'experienced',
        broker_requested: 'on',
        premium_requested: 'on',
      }),
      'investor',
    ),
  ).toMatchObject({
    investor_level: 'experienced',
    broker_requested: true,
    premium_requested: true,
  });
});

it.each(['state_name', 'state'])(
  'removes diacritics from the KYC city and %s only',
  (stateField) => {
    const data = form({
      ...fields,
      first_names: 'María',
      date_of_birth: '1990-01-01',
      funding_source: 'employment_income',
      city: ' Ibagué ',
      [stateField]: ' Narin\u0303o ',
      street_address: 'Calle Los Álamos',
    });

    const payload = readKyc(data, readRegistration(data, 'investor'));

    expect(payload.contact).toMatchObject({
      city: 'Ibague',
      state: 'Narino',
      street_address: ['Calle Los Álamos'],
    });
    expect(payload.identity.given_name).toBe('María');
  },
);
