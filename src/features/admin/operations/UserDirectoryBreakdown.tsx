'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { LoadingState } from '@/components/ui/LoadingState';
import { formatPersonName } from '@/lib/format-person-name';
import { useLocale } from '@/lib/i18n';
import { getAdminUsersDirectory, type UserDirectoryEntry } from '../admin-api';
import { formatRoleLabel } from '../admin-labels';
import { adminDetailLabel } from '../components/admin-detail-format';
import { AdminError, dateValue, Table, type Column } from './OperationsUi';
import styles from './operations.module.css';

const pageSize = 10;

export function UserDirectoryBreakdown({
  activeOnly,
}: {
  activeOnly: boolean;
}) {
  const { locale, tx } = useLocale();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ q: '', offset: 0 });
  const query = useQuery({
    queryKey: ['admin07', 'user-directory-breakdown', activeOnly, filters],
    queryFn: ({ signal }) =>
      getAdminUsersDirectory(signal, {
        ...filters,
        limit: pageSize,
        ...(activeOnly && { account_status: 'active' }),
      }),
    retry: false,
  });
  const data = query.data;
  const columns: Column<UserDirectoryEntry>[] = [
    {
      label: tx('Usuario', 'User'),
      render: (user) => (
        <>
          <strong>
            {formatPersonName(`${user.first_names} ${user.last_names}`) || '—'}
          </strong>
          <div className={styles.hint}>{user.email}</div>
        </>
      ),
    },
    {
      label: tx('Estado de cuenta', 'Account status'),
      render: (user) => adminDetailLabel(user.account_status, locale),
    },
    {
      label: tx('Roles', 'Roles'),
      render: (user) =>
        user.roles.map((role) => formatRoleLabel(role, locale)).join(', ') ||
        '—',
    },
    {
      label: tx('Fecha de registro', 'Registration date'),
      render: (user) => dateValue(user.registered_at, locale),
    },
  ];

  return (
    <>
      <form
        noValidate
        className={styles.actions}
        onSubmit={(event) => {
          event.preventDefault();
          const next = { q: search.trim(), offset: 0 };
          if (next.q === filters.q && filters.offset === 0)
            void query.refetch();
          else setFilters(next);
        }}
      >
        <label className={styles.field}>
          {tx('Nombre o correo', 'Name or email')}
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <button className={styles.button} type="submit">
          {tx('Buscar', 'Search')}
        </button>
      </form>
      {query.isPending ? (
        <LoadingState
          mode="compact"
          label={tx('Consultando usuarios…', 'Loading users…')}
        />
      ) : query.isError ? (
        <AdminError error={query.error} retry={() => void query.refetch()} />
      ) : (
        data && (
          <>
            <p className={styles.hint} role="status">
              {tx(
                `Total en el directorio: ${data.total}`,
                `Directory total: ${data.total}`,
              )}
            </p>
            <Table
              rows={data.items}
              columns={columns}
              label={tx('Directorio de usuarios', 'User directory')}
            />
            {data.total > data.limit || data.offset > 0 ? (
              <nav
                aria-label={tx('Paginación de usuarios', 'User pagination')}
                className={styles.actions}
              >
                <button
                  type="button"
                  className={styles.button}
                  disabled={data.offset === 0}
                  onClick={() =>
                    setFilters({
                      ...filters,
                      offset: Math.max(0, data.offset - data.limit),
                    })
                  }
                >
                  {tx('Anterior', 'Previous')}
                </button>
                <span className={styles.hint}>
                  {tx(
                    `Página ${Math.floor(data.offset / data.limit) + 1}`,
                    `Page ${Math.floor(data.offset / data.limit) + 1}`,
                  )}
                </span>
                <button
                  type="button"
                  className={styles.button}
                  disabled={data.offset + data.limit >= data.total}
                  onClick={() =>
                    setFilters({ ...filters, offset: data.offset + data.limit })
                  }
                >
                  {tx('Siguiente', 'Next')}
                </button>
              </nav>
            ) : null}
          </>
        )
      )}
    </>
  );
}
