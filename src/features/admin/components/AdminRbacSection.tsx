'use client';

import { useLocale } from '@/lib/i18n';
import { useQuery } from '@tanstack/react-query';
import { LoadingState } from '@/components/ui/LoadingState';
import { getAdminRoles, getAdminPermissions } from '../admin-api';
import {
  formatPermissionDescription,
  formatPermissionLabel,
  formatRoleDescription,
  formatRoleLabel,
} from '../admin-labels';
import styles from '../admin.module.css';

export function AdminRbacSection() {
  const { locale, tx } = useLocale();
  const roles = useQuery({
    queryKey: ['admin', 'roles'],
    queryFn: getAdminRoles,
    retry: false,
  });
  const permissions = useQuery({
    queryKey: ['admin', 'permissions'],
    queryFn: getAdminPermissions,
    retry: false,
  });
  if (roles.isPending || permissions.isPending)
    return (
      <LoadingState
        label={tx(
          'Consultando roles y permisos…',
          'Loading roles and permissions…',
        )}
      />
    );
  if (roles.isError || permissions.isError)
    return (
      <div className={styles.tableCard} role="alert">
        <p>
          {tx(
            'No se pudieron consultar los roles y permisos.',
            'Could not load roles and permissions.',
          )}
        </p>
        <button
          type="button"
          className={styles.btnSecondary}
          onClick={() => {
            void roles.refetch();
            void permissions.refetch();
          }}
        >
          {tx('Reintentar', 'Retry')}
        </button>
      </div>
    );
  return (
    <div>
      <div className={styles.pageHeader}>
        <span className={styles.pageEyebrow}>
          {tx(
            'Seguridad Institucional · RBAC',
            'Institutional Security · RBAC',
          )}
        </span>
        <h1>{tx('Roles y permisos', 'Roles & Permissions')}</h1>
        <p>
          {tx(
            'Consulta las acciones disponibles para cada rol. Debe permanecer al menos un administrador activo.',
            'Review actions available to each role. At least one active administrator must remain.',
          )}
        </p>
      </div>

      <div className={styles.tableCard}>
        <div className={styles.tableHeader}>
          <h2>
            {tx(
              'Roles del Sistema y Matriz de Permisos',
              'System Roles & Permission Matrix',
            )}
          </h2>
          <span className={styles.headerMeta}>
            {roles.data.length} {tx('roles registrados', 'registered roles')}
          </span>
        </div>
        <div className={styles.tableResponsive}>
          <table className={styles.adminTable}>
            <thead>
              <tr>
                <th>{tx('Rol del Sistema', 'System Role')}</th>
                <th>{tx('Permisos Habilitados', 'Enabled Permissions')}</th>
                <th>
                  {tx('Alcance y Responsabilidad', 'Scope & Responsibility')}
                </th>
              </tr>
            </thead>
            <tbody>
              {roles.data.map((r) => (
                <tr key={r.role}>
                  <td data-label={tx('Rol del Sistema', 'System Role')}>
                    <span className={styles.roleCode}>
                      {formatRoleLabel(r.role, locale)}
                    </span>
                  </td>
                  <td
                    data-label={tx(
                      'Permisos Habilitados',
                      'Enabled Permissions',
                    )}
                  >
                    <div className={styles.permissionList}>
                      {r.permissions.map((p) => (
                        <span key={p} className={styles.permissionChip}>
                          {formatPermissionLabel(p, locale)}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td
                    className={styles.roleScopeCell}
                    data-label={tx(
                      'Alcance y Responsabilidad',
                      'Scope & Responsibility',
                    )}
                  >
                    {formatRoleDescription(r.role, locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className={styles.tableCard}>
        <div className={styles.tableHeader}>
          <h2>{tx('Permisos disponibles', 'Available Permissions')}</h2>
          <span className={styles.headerMeta}>
            {permissions.data.length}{' '}
            {tx('capacidades registradas', 'registered capabilities')}
          </span>
        </div>
        <div className={styles.tableResponsive}>
          <table className={styles.adminTable}>
            <thead>
              <tr>
                <th>{tx('Permiso', 'Permission')}</th>
                <th>{tx('Descripción', 'Description')}</th>
              </tr>
            </thead>
            <tbody>
              {permissions.data.map((perm) => (
                <tr key={perm.code}>
                  <td data-label={tx('Permiso', 'Permission')}>
                    <strong>{formatPermissionLabel(perm.code, locale)}</strong>
                    <div className={styles.cellMeta}>
                      <code className={styles.codeTag}>{perm.code}</code>
                    </div>
                  </td>
                  <td
                    className={styles.mutedText}
                    data-label={tx('Descripción', 'Description')}
                  >
                    {formatPermissionDescription(
                      perm.code,
                      locale,
                      perm.description,
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
