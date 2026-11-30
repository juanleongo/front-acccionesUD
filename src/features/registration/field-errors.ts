import { tx as t, type Locale } from '@/lib/i18n/locale';

const PERSONAL_FIELDS = new Set([
  'first_names',
  'last_names',
  'email',
  'phone',
  'country',
  'password',
]);
const PROFESSIONAL_FIELDS = new Set(['firm_name', 'license_number']);

/** Which step holds a given field, so an error can jump to it. */
export function stepForField(
  name: string,
  broker: boolean,
  lastStep: number,
): number {
  if (PERSONAL_FIELDS.has(name)) return 0;
  if (PROFESSIONAL_FIELDS.has(name)) return 1;
  if (name === 'terms_accepted') return lastStep;
  return broker ? 2 : 1;
}

/** `body.interests.0` -> `interests`; `body.phone` -> `phone`. */
export function normalizeFieldPath(path: string): string {
  const [root = '', ...rest] = path.split('.');
  if (root !== 'body') return root;
  const first = rest[0] ?? '';
  return first === 'body' ? '' : first;
}

/**
 * Explains what to fix. The backend names the field but never echoes the
 * submitted value, so this message is derived from the field alone.
 */
export function registrationFieldMessage(name: string, locale: Locale): string {
  switch (name) {
    case 'first_names':
      return t(locale, 'Ingresa tus nombres.', 'Enter your first name(s).');
    case 'last_names':
      return t(locale, 'Ingresa tus apellidos.', 'Enter your last name(s).');
    case 'email':
      return t(
        locale,
        'Ingresa un correo electrónico válido (ej. nombre@correo.com).',
        'Enter a valid email address (e.g. name@email.com).',
      );
    case 'phone':
      return t(
        locale,
        'El teléfono debe incluir el indicativo del país (+) seguido únicamente de números, sin letras, espacios ni símbolos (ej. +573001234567).',
        'Phone must include country code (+) followed by digits only, with no letters, spaces, or symbols (e.g. +573001234567).',
      );
    case 'country':
      return t(
        locale,
        'Selecciona tu país de residencia.',
        'Select your country of residence.',
      );
    case 'password':
      return t(
        locale,
        'La contraseña debe tener al menos 8 caracteres, incluyendo mayúscula, minúscula y número.',
        'Password must be at least 8 characters long, including letters and numbers.',
      );
    case 'firm_name':
      return t(
        locale,
        'Ingresa el nombre de tu firma.',
        'Enter your firm name.',
      );
    case 'license_number':
      return t(
        locale,
        'Ingresa tu número de licencia profesional.',
        'Enter your professional license number.',
      );
    case 'terms_accepted':
      return t(
        locale,
        'Debes aceptar los términos y condiciones de la plataforma para continuar.',
        'You must accept the platform terms and conditions to continue.',
      );
    case 'interests':
      return t(
        locale,
        'Elige intereses de la lista disponible.',
        'Choose interests from the available list.',
      );
    case 'investor_level':
      return t(
        locale,
        'Elige un nivel de experiencia válido.',
        'Choose a valid experience level.',
      );
    case 'monthly_report':
    case 'broker_requested':
    case 'premium_requested':
      return t(
        locale,
        'Este servicio debe estar marcado o desmarcado.',
        'This service must be either on or off.',
      );
    default:
      return t(locale, 'Revisa este campo.', 'Check this field.');
  }
}
