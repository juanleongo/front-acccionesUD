import { describe, expect, it } from 'vitest';
import {
  normalizeFieldPath,
  registrationFieldMessage,
  stepForField,
} from './field-errors';

describe('normalizeFieldPath', () => {
  it('turns a Pydantic location into the form field name', () => {
    expect(normalizeFieldPath('body.phone')).toBe('phone');
    expect(normalizeFieldPath('body.interests.0')).toBe('interests');
    expect(normalizeFieldPath('body.terms_accepted')).toBe('terms_accepted');
  });

  it('returns an empty name when the error is not about one field', () => {
    expect(normalizeFieldPath('body')).toBe('');
    expect(normalizeFieldPath('')).toBe('');
  });
});

describe('stepForField', () => {
  it('places personal fields on the first step for both kinds', () => {
    expect(stepForField('email', false, 4)).toBe(0);
    expect(stepForField('password', true, 3)).toBe(0);
  });

  it('places professional fields and preferences on their own steps', () => {
    expect(stepForField('firm_name', true, 3)).toBe(1);
    expect(stepForField('interests', false, 4)).toBe(1);
    expect(stepForField('interests', true, 3)).toBe(2);
    expect(stepForField('investor_level', false, 4)).toBe(1);
  });

  it('places the terms acceptance on the last step', () => {
    expect(stepForField('terms_accepted', false, 4)).toBe(4);
    expect(stepForField('terms_accepted', true, 3)).toBe(3);
  });
});

describe('registrationFieldMessage', () => {
  it('explains the phone format instead of echoing the value', () => {
    expect(registrationFieldMessage('phone', 'es')).toContain(
      '+573001234567',
    );
  });

  it('names the interest catalog for the interests field', () => {
    expect(registrationFieldMessage('interests', 'es')).toContain(
      'lista disponible',
    );
  });

  it('falls back to a generic message for unknown fields', () => {
    expect(registrationFieldMessage('nope', 'es')).toBe('Revisa este campo.');
  });
});
