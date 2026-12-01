'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { LoadingState } from '@/components/ui/LoadingState';
import { SessionClosedOverlay } from '@/components/ui/SessionClosedOverlay';
import { AccountProfilePanel } from '@/features/dashboard/client';
import { queryKeys, subscribeSessionExpired } from '@/lib/api';
import {
  logoutCurrentSession,
  type UserProfile,
} from '@/lib/api/session-account';
import { formatPersonName } from '@/lib/format-person-name';
import { useLocale } from '@/lib/i18n';
import { toggleDocumentTheme } from '@/lib/theme';
import { hasInvestmentWorkspace, type StaffRole } from '@/lib/workspace-access';
import { getAdminAuditLog, getAdminUsersDirectory } from '../admin-api';
import type { AdminTab } from '../admin-labels';
import { AuditOperations } from '../operations/AuditOperations';
import { ComplianceOperations } from '../operations/ComplianceOperations';
import {
  CommissionOperations,
  FeeOperations,
  RealKpis,
} from '../operations/FinanceOperations';
import {
  AdminError,
  dateValue,
  Panel,
  Table,
} from '../operations/OperationsUi';
import { AdminAuditSection } from './AdminAuditSection';
import { AdminHeader } from './AdminHeader';
import { AdminSidebar } from './AdminSidebar';
import { StaffRegistration } from './StaffRegistration';
import styles from '../admin.module.css';

const auditorTabs = ['trail', 'audit', 'compliance', 'profile'] as const;
const directorTabs = ['kpi', 'commissions', 'fees', 'profile'] as const;
const directorPageSize = 10;

function AuditorLog({ userId }: { userId: string }) {
  const [action, setAction] = useState('');
  const log = useQuery({
    queryKey: ['auditor-log', userId, action],
    queryFn: ({ signal }) => getAdminAuditLog(action, signal),
    retry: false,
  });
  const directory = useQuery({
    queryKey: ['auditor-directory', userId],
    queryFn: ({ signal }) => getAdminUsersDirectory(signal),
    retry: false,
  });
  return (
    <>
      {log.isError && (
        <AdminError error={log.error} retry={() => void log.refetch()} />
      )}
      <AdminAuditSection
        auditLogs={log.data?.items ?? []}
        users={(directory.data?.items ?? []).map((item) => ({
          userId: item.user_id,
          fullName: formatPersonName(`${item.first_names} ${item.last_names}`),
          email: item.email,
          role: item.roles[0] ?? '—',
          isPremium: item.is_premium,
          accountStatus: item.account_status,
          registeredAt: item.registered_at,
        }))}
        loading={log.isPending}
        auditFilterAction={action}
        onChangeFilterAction={setAction}
      />
    </>
  );
}

function PendingApplications({ userId }: { userId: string }) {
  const { tx, locale } = useLocale();
  const [offset, setOffset] = useState(0);
  const directory = useQuery({
    queryKey: ['director-broker-applications', userId, offset],
    queryFn: ({ signal }) =>
      getAdminUsersDirectory(signal, {
        account_status: 'pending_broker_activation',
        limit: directorPageSize,
        offset,
      }),
    retry: false,
  });
  const data = directory.data;
  const title = tx('Solicitudes pendientes', 'Pending applications');
  return (
    <Panel
      title={title}
      hint={tx(
        'Consulta las solicitudes de comisionistas pendientes de revisión.',
        'Review broker applications awaiting a decision.',
      )}
    >
      {directory.isPending ? (
        <LoadingState
          mode="compact"
          label={tx('Consultando solicitudes…', 'Loading applications…')}
        />
      ) : directory.isError ? (
        <AdminError
          error={directory.error}
          retry={() => void directory.refetch()}
        />
      ) : (
        data && (
          <>
            <Table
              label={title}
              rows={data.items}
              columns={[
                {
                  label: tx('Candidato', 'Applicant'),
                  render: (row) =>
                    formatPersonName(`${row.first_names} ${row.last_names}`),
                },
                { label: tx('Correo', 'Email'), render: (row) => row.email },
                {
                  label: tx('Fecha de registro', 'Registered'),
                  render: (row) => dateValue(row.registered_at, locale),
                },
              ]}
            />
            {data.total > directorPageSize && (
              <div className={styles.formActions}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  disabled={offset === 0}
                  onClick={() => setOffset(offset - directorPageSize)}
                >
                  {tx('Anterior', 'Previous')}
                </button>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  disabled={offset + directorPageSize >= data.total}
                  onClick={() => setOffset(offset + directorPageSize)}
                >
                  {tx('Siguiente', 'Next')}
                </button>
              </div>
            )}
          </>
        )
      )}
    </Panel>
  );
}

export function StaffWorkspace({
  role,
  user,
}: {
  role: StaffRole;
  user: UserProfile;
}) {
  const { tx } = useLocale();
  const router = useRouter();
  const client = useQueryClient();
  const [tab, setTab] = useState<AdminTab>(
    role === 'auditor_analyst' ? 'trail' : 'kpi',
  );
  const [profileFromRegistration, setProfileFromRegistration] = useState(false);
  const [sessionClosed, setSessionClosed] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const isRegistration = role === 'administrator';
  const visibleTabs = role === 'auditor_analyst' ? auditorTabs : directorTabs;

  useEffect(() => subscribeSessionExpired(() => setSessionClosed(true)), []);

  async function logout() {
    if (lock.current) return;
    lock.current = true;
    setLoggingOut(true);
    setError('');
    try {
      await logoutCurrentSession();
      client.clear();
      router.replace('/login');
    } catch {
      setError(
        tx(
          'No pudimos cerrar la sesión. Vuelve a intentarlo.',
          'Could not sign out. Try again.',
        ),
      );
      lock.current = false;
      setLoggingOut(false);
    }
  }

  if (sessionClosed)
    return <SessionClosedOverlay onBeforeNavigate={() => client.clear()} />;

  return (
    <div className={styles.container}>
      <AdminHeader
        role={role}
        canOpenInvestments={hasInvestmentWorkspace(user.roles)}
        onToggleTheme={toggleDocumentTheme}
        onOpenProfile={() => {
          if (isRegistration) setProfileFromRegistration(true);
          else setTab('profile');
        }}
        onLogout={() => void logout()}
        loggingOut={loggingOut}
      />
      <div
        className={isRegistration ? styles.staffStandalone : styles.mainLayout}
      >
        {!isRegistration && (
          <AdminSidebar
            activeTab={tab}
            visibleTabs={visibleTabs}
            pendingCount={0}
            onSelectTab={(next) => {
              if (visibleTabs.some((item) => item === next)) setTab(next);
            }}
          />
        )}
        <main className={styles.contentArea}>
          {error && tab !== 'profile' && !profileFromRegistration && (
            <p className={styles.alertError} role="alert">
              {error}
            </p>
          )}
          {isRegistration && (
            <div className={styles.formActions}>
              <Link className={styles.btnSecondary} href="/admin">
                {tx('Volver a Administración', 'Back to Administration')}
              </Link>
              {profileFromRegistration && (
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => setProfileFromRegistration(false)}
                >
                  {tx(
                    'Volver al alta de personal',
                    'Back to staff registration',
                  )}
                </button>
              )}
            </div>
          )}
          {(tab === 'profile' || profileFromRegistration) && (
            <AccountProfilePanel
              user={user}
              onSaved={(profile) =>
                client.setQueryData(queryKeys.users.me(), {
                  ...user,
                  ...profile,
                })
              }
              onLogout={() => void logout()}
              loggingOut={loggingOut}
              error={error}
            />
          )}
          {isRegistration && !profileFromRegistration && <StaffRegistration />}
          {role === 'auditor_analyst' && tab === 'trail' && <AuditOperations />}
          {role === 'auditor_analyst' && tab === 'audit' && (
            <AuditorLog userId={user.user_id} />
          )}
          {role === 'auditor_analyst' && tab === 'compliance' && (
            <ComplianceOperations />
          )}
          {role === 'director' && tab === 'kpi' && (
            <>
              <header className={styles.pageHeader}>
                <h1>{tx('Resumen y métricas', 'Overview and KPIs')}</h1>
              </header>
              <RealKpis />
              <PendingApplications userId={user.user_id} />
            </>
          )}
          {role === 'director' && tab === 'commissions' && (
            <CommissionOperations />
          )}
          {role === 'director' && tab === 'fees' && <FeeOperations />}
        </main>
      </div>
    </div>
  );
}
