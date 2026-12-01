'use client';

import { useRef, useState, type FormEvent } from 'react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { Icon } from '@/components/ui/Icon';
import { TotpQrCode } from '@/features/login/client';
import { countries } from '@/features/registration';
import { ApiError } from '@/lib/api';
import { useLocale } from '@/lib/i18n';
import { staffRoles, staffRoutes } from '@/lib/workspace-access';
import {
  createStaffAccount,
  staffCreateSchema,
  type StaffRegistration as Registration,
} from '../admin-api';
import { formatRoleLabel } from '../admin-labels';
import styles from '../admin.module.css';

export function StaffRegistration() {
  const { locale, tx } = useLocale();
  const [role, setRole] = useState('');
  const [country, setCountry] = useState('CO');
  const [result, setResult] = useState<Registration | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const input = staffCreateSchema.safeParse({
      role,
      country,
      first_names: String(data.get('first_names') ?? '').trim(),
      last_names: String(data.get('last_names') ?? '').trim(),
      email: String(data.get('email') ?? '').trim(),
      phone: String(data.get('phone') ?? '').trim(),
      password: String(data.get('password') ?? ''),
    });
    if (!input.success) {
      const field = input.error.issues[0]?.path[0];
      const messages = {
        role: tx('Selecciona un tipo de cuenta.', 'Choose an account type.'),
        first_names: tx('Ingresa los nombres.', 'Enter the first names.'),
        last_names: tx('Ingresa los apellidos.', 'Enter the last names.'),
        email: tx('Ingresa un correo válido.', 'Enter a valid email address.'),
        phone: tx(
          'Ingresa el teléfono con indicativo internacional, por ejemplo +573001234567.',
          'Enter the phone number with an international dialing code, for example +573001234567.',
        ),
        password: tx(
          'Usa entre 8 y 128 caracteres, con al menos una letra y un número.',
          'Use 8 to 128 characters with at least one letter and one number.',
        ),
        country: tx('Selecciona un país.', 'Choose a country.'),
      };
      setError(
        messages[field as keyof typeof messages] ??
          tx('Revisa los datos de la cuenta.', 'Check the account details.'),
      );
      return;
    }
    setError('');
    setBusy(true);
    lock.current = true;
    try {
      const created = await createStaffAccount(input.data);
      form.reset();
      setResult(created);
    } catch (cause) {
      const status =
        cause instanceof ApiError ? cause.metadata.status : undefined;
      setError(
        status === 409
          ? tx(
              'Ya existe una cuenta con ese correo.',
              'An account with that email already exists.',
            )
          : status === 403
            ? tx(
                'Tu cuenta no tiene permiso para crear personal.',
                'Your account cannot register staff.',
              )
            : status === 422
              ? tx(
                  'El servidor rechazó los datos. Revisa los campos e inténtalo de nuevo.',
                  'The server rejected the details. Check the fields and try again.',
                )
              : tx(
                  'No pudimos confirmar el alta. Consulta el directorio antes de reintentar.',
                  'Could not confirm registration. Check the directory before retrying.',
                ),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <header className={styles.pageHeader}>
        <h1>{tx('Alta de personal', 'Staff registration')}</h1>
        <p>
          {tx(
            'Elige el tipo de cuenta. Cada rol tiene su propio portal.',
            'Choose the account type. Each role has its own portal.',
          )}
        </p>
      </header>
      <section className={`${styles.tableCard} ${styles.cardNarrow}`}>
        <div className={styles.tableHeader}>
          <h2>
            {result
              ? tx('Cuenta creada', 'Account created')
              : tx('Datos de la cuenta', 'Account details')}
          </h2>
        </div>
        {result ? (
          <>
            <p role="status" className={styles.alertSuccess}>
              {formatRoleLabel(result.role, locale)} ·{' '}
              {staffRoutes[result.role]}
            </p>
            <p>
              {tx(
                'Vincula este código al autenticador de la persona titular antes de cerrar la pantalla. Esta clave permite generar códigos de inicio de sesión.',
                'Set up the account holder’s authenticator before closing this screen. This key can generate sign-in codes.',
              )}
            </p>
            <TotpQrCode
              secret={result.totp_secret}
              otpauthUri={result.otpauth_uri}
              delegated
            />
            <div className={styles.formActions}>
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={() => {
                  setResult(null);
                  setRole('');
                  setCountry('CO');
                }}
              >
                {tx('Terminar y ocultar clave', 'Finish and hide key')}
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={submit} noValidate>
            {error && (
              <p className={styles.alertError} role="alert">
                {error}
              </p>
            )}
            <fieldset disabled={busy} className={styles.staffFormFields}>
              <div className={styles.formGrid}>
                <div className={styles.formField}>
                  <label htmlFor="staff-role">
                    {tx('Tipo de cuenta', 'Account type')}
                  </label>
                  <CustomSelect
                    id="staff-role"
                    value={role}
                    onChange={setRole}
                    placeholder={tx('Selecciona un rol', 'Choose a role')}
                    options={staffRoles.map((value) => ({
                      value,
                      label: formatRoleLabel(value, locale),
                    }))}
                  />
                </div>
                <div className={styles.formField}>
                  <label htmlFor="staff-country">{tx('País', 'Country')}</label>
                  <CustomSelect
                    id="staff-country"
                    searchable
                    value={country}
                    onChange={setCountry}
                    options={countries.map(({ code, name }) => ({
                      value: code,
                      label: name,
                    }))}
                  />
                </div>
                {(
                  [
                    [
                      'first_names',
                      'text',
                      'Nombres',
                      'First names',
                      'given-name',
                    ],
                    [
                      'last_names',
                      'text',
                      'Apellidos',
                      'Last names',
                      'family-name',
                    ],
                    [
                      'email',
                      'email',
                      'Correo electrónico',
                      'Email address',
                      'email',
                    ],
                    [
                      'phone',
                      'tel',
                      'Teléfono con indicativo',
                      'Phone with country code',
                      'tel',
                    ],
                    [
                      'password',
                      'password',
                      'Contraseña inicial',
                      'Initial password',
                      'new-password',
                    ],
                  ] as const
                ).map(([name, type, es, en, autoComplete]) => (
                  <div className={styles.formField} key={name}>
                    <label htmlFor={`staff-${name}`}>{tx(es, en)}</label>
                    <input
                      id={`staff-${name}`}
                      name={name}
                      type={type}
                      autoComplete={autoComplete}
                      required
                    />
                    {name === 'password' && (
                      <small>
                        {tx(
                          'Mínimo 8 caracteres, con una letra y un número.',
                          'At least 8 characters, including a letter and a number.',
                        )}
                      </small>
                    )}
                  </div>
                ))}
              </div>
              <div className={styles.formActions}>
                <button
                  type="submit"
                  className={styles.btnPrimary}
                  aria-busy={busy}
                >
                  <Icon name="lock" size={16} />
                  {busy
                    ? tx('Creando cuenta…', 'Creating account…')
                    : tx('Crear cuenta', 'Create account')}
                </button>
              </div>
            </fieldset>
          </form>
        )}
      </section>
    </>
  );
}
