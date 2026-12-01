'use client';

import { Icon } from '@/components/ui/Icon';
import { formatPersonName } from '@/lib/format-person-name';
import { useLocale } from '@/lib/i18n';
import {
  formatAccountStatusLabel,
  formatUserRoles,
} from '../dashboard-constants';
import type { PersonalProfile, UserProfile } from '../user-api';
import { ChangePasswordForm } from './ChangePasswordForm';
import { PersonalProfileForm } from './PersonalProfileForm';
import { RecoveryCodesManager } from './RecoveryCodesManager';
import styles from './account-profile.module.css';

export interface AccountProfilePanelProps {
  user: UserProfile;
  onSaved: (profile: PersonalProfile) => void;
  onLogout: () => void;
  loggingOut: boolean;
  error?: string;
}

/** Account details shared by account-only shells, without investment workflows. */
export function AccountProfilePanel({
  user,
  onSaved,
  onLogout,
  loggingOut,
  error,
}: AccountProfilePanelProps) {
  const { locale, tx } = useLocale();
  const displayName = formatPersonName(
    `${user.first_names} ${user.last_names}`,
  );
  const initials = [user.first_names, user.last_names]
    .map((name) => name.trim().charAt(0))
    .join('')
    .toLocaleUpperCase(locale);
  const countryCode = user.country.toUpperCase();
  const countryName = /^[A-Z]{2}$/.test(countryCode)
    ? (new Intl.DisplayNames([locale], { type: 'region' }).of(countryCode) ??
      countryCode)
    : user.country;
  const accountStatus = user.account_status
    ? formatAccountStatusLabel(user.account_status, locale)
    : tx('Estado por confirmar', 'Status to be confirmed');
  const roles = user.roles.length
    ? formatUserRoles(user.roles, locale)
    : tx('Rol por confirmar', 'Role to be confirmed');
  const statusTone =
    user.account_status === 'active'
      ? 'success'
      : user.account_status === 'disabled'
        ? 'error'
        : 'neutral';

  return (
    <section
      className={styles.page}
      aria-label={tx('Mi perfil de cuenta', 'My account profile')}
    >
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>
            {tx('Tu cuenta · Acciones UD', 'Your account · Acciones UD')}
          </span>
          <h1 className={styles.title}>{tx('Mi perfil', 'My profile')}</h1>
          <p className={styles.description}>
            {tx(
              'Consulta tus datos personales y el estado de seguridad de tu cuenta.',
              'Review your personal details and account security status.',
            )}
          </p>
        </div>
        <span className={styles.headerIcon}>
          <Icon name="user" size={26} />
        </span>
      </header>

      <div className={styles.columns}>
        <div className={styles.details}>
          <section className={styles.identity}>
            <div className={styles.avatar} aria-hidden="true">
              {initials || <Icon name="user" size={26} />}
            </div>
            <div className={styles.identityText}>
              <h2 className={styles.name}>
                {displayName || tx('Tu cuenta', 'Your account')}
              </h2>
              <div className={styles.badges}>
                <span className={styles.roleBadge}>
                  <Icon name="shield" size={14} />
                  {roles}
                </span>
                <span className={styles.statusBadge} data-tone={statusTone}>
                  {accountStatus}
                </span>
              </div>
            </div>
          </section>

          <fieldset className={styles.profileFields} disabled={loggingOut}>
            <legend className={styles.visuallyHidden}>
              {tx('Editar datos personales', 'Edit personal details')}
            </legend>
            <PersonalProfileForm
              key={user.user_id}
              user={user}
              locked={Boolean(user.kyc_status)}
              context="account"
              onSaved={onSaved}
            />
          </fieldset>
        </div>

        <aside className={styles.side}>
          <RecoveryCodesManager
            key={user.user_id}
            enrolled={user.mfa_enrolled}
          />
          <section className={styles.card}>
            <header className={styles.cardHeader}>
              <span className={styles.cardIcon}>
                <Icon name="file" size={20} />
              </span>
              <h2>{tx('Datos de contacto', 'Contact details')}</h2>
            </header>
            <dl className={styles.contactList}>
              <div>
                <dt>{tx('Correo electrónico', 'Email address')}</dt>
                <dd>{user.email || '—'}</dd>
              </div>
              <div>
                <dt>{tx('Teléfono de contacto', 'Contact phone')}</dt>
                <dd className={styles.number}>{user.phone || '—'}</dd>
              </div>
              <div>
                <dt>{tx('País de residencia', 'Country of residence')}</dt>
                <dd>{countryName || '—'}</dd>
              </div>
            </dl>
          </section>

          <section className={styles.card}>
            <header className={styles.cardHeader}>
              <span className={styles.cardIcon}>
                <Icon name="lock" size={20} />
              </span>
              <h2>{tx('Seguridad de acceso', 'Access security')}</h2>
            </header>
            <div className={styles.securityStatus}>
              <span>
                {tx('Autenticación en dos pasos', 'Two-factor authentication')}
              </span>
              <strong
                className={styles.statusBadge}
                data-tone={user.mfa_enrolled ? 'success' : 'neutral'}
              >
                <Icon name={user.mfa_enrolled ? 'check' : 'shield'} size={15} />
                {user.mfa_enrolled
                  ? tx('Activa', 'Active')
                  : tx('Sin activar', 'Not enabled')}
              </strong>
            </div>
            <p className={styles.note}>
              {tx(
                'Estado registrado en tu cuenta para verificar el acceso y las operaciones protegidas.',
                'The status registered for your account to verify access and protected actions.',
              )}
            </p>
          </section>

          <ChangePasswordForm onChanged={onLogout} />

          <section className={`${styles.card} ${styles.sessionCard}`}>
            <h2>{tx('Tu sesión', 'Your session')}</h2>
            <p className={styles.note}>
              {tx(
                'Cierra tu sesión cuando termines de usar la plataforma.',
                'Sign out when you finish using the platform.',
              )}
            </p>
            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}
            <button
              type="button"
              className={styles.logout}
              disabled={loggingOut}
              aria-busy={loggingOut}
              onClick={onLogout}
            >
              <Icon name="arrow" size={18} />
              {loggingOut
                ? tx('Cerrando sesión…', 'Signing out…')
                : tx('Cerrar sesión', 'Sign out')}
            </button>
          </section>
        </aside>
      </div>
    </section>
  );
}
