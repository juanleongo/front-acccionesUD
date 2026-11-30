import { expect, it } from 'vitest';
import { readRegistration } from './contract';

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
