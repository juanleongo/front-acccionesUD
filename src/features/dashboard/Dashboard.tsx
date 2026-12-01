'use client';

import dynamic from 'next/dynamic';
import { LiveNotifications, type Notice } from '@/features/notifications';
import { useRouter } from 'next/navigation';
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from 'react';
import { useIsMutating, useQuery, useQueryClient } from '@tanstack/react-query';
import { LoadingState } from '@/components/ui/LoadingState';
import { SessionClosedOverlay } from '@/components/ui/SessionClosedOverlay';
import { DashboardRecoveryCodes } from '@/features/login/client';
import {
  type BrokerEntryTab,
  type BrokerEntryContext,
  useBrokerSummary,
} from '@/features/brokers';
import { MarketSessionSummary } from '@/features/markets/client';
import {
  formatKycSubmissionError,
  readKyc,
  validateBirthDateAge,
} from '@/features/registration';
import { fetchWalletBalance } from '@/features/wallet';
import {
  ApiError,
  QUERY_STALE_TIMES,
  queryKeys,
  subscribeSessionExpired,
} from '@/lib/api';
import { formatPersonName } from '@/lib/format-person-name';
import { formatUsd } from '@/lib/formatters';
import { useLocale } from '@/lib/i18n';
import {
  hasAdministrationWorkspace,
  isAdministrationOnly,
  hasInvestmentWorkspace,
} from '@/lib/workspace-access';
import { Icon } from '@/components/ui/Icon';
import { LanguageToggle } from '@/components/ui/LanguageToggle';
import { AccountProfilePanel } from './components/AccountProfilePanel';
import { toggleDocumentTheme } from '@/lib/theme';
import { DashboardHeader } from './components/DashboardHeader';
import { DashboardOverviewSection } from './components/DashboardOverviewSection';
import { DashboardSidebar } from './components/DashboardSidebar';
import { ProfileKycDialog } from './components/ProfileKycDialog';
import {
  getGuideServerSnapshot,
  getGuideSnapshot,
  isPersonalInvestmentSection,
  subscribeGuideStore,
  type DashboardSection,
} from './dashboard-constants';
import {
  fetchKycStatus,
  getCurrentUser,
  getInterestOptions,
  interestOptionsQueryKey,
  logoutCurrentSession,
  submitKycApplication,
  updateUserInterests,
  type UserProfile,
} from './user-api';
import styles from './dashboard.module.css';

export type { DashboardSection } from './dashboard-constants';

function DashboardTabLoading() {
  const { tx } = useLocale();
  return (
    <LoadingState
      label={tx('Cargando módulo…', 'Loading workspace module…')}
      detail={tx(
        'Preparando vista y datos en tiempo real.',
        'Preparing view and real-time data.',
      )}
    />
  );
}

const DynamicMarkets = dynamic(
  () => import('@/features/markets').then((mod) => mod.Markets),
  { loading: () => <DashboardTabLoading /> },
);

const DynamicTradingTerminal = dynamic(
  () => import('@/features/trading').then((mod) => mod.TradingTerminal),
  { loading: () => <DashboardTabLoading /> },
);

const DynamicPortfolioDashboard = dynamic(
  () => import('@/features/portfolio').then((mod) => mod.PortfolioDashboard),
  { loading: () => <DashboardTabLoading /> },
);

const DynamicWalletDashboard = dynamic(
  () => import('@/features/wallet').then((mod) => mod.WalletDashboard),
  { loading: () => <DashboardTabLoading /> },
);

const DynamicPremiumPanel = dynamic(
  () => import('@/features/premium').then((mod) => mod.PremiumPanel),
  { loading: () => <DashboardTabLoading /> },
);

const DynamicNotificationsPanel = dynamic(
  () =>
    import('@/features/notifications').then((mod) => mod.NotificationsPanel),
  { loading: () => <DashboardTabLoading /> },
);

const DynamicBrokersHub = dynamic(
  () => import('@/features/brokers').then((mod) => mod.BrokersHub),
  { loading: () => <DashboardTabLoading /> },
);

const DynamicBrokerDashboardOverview = dynamic(
  () => import('@/features/brokers').then((mod) => mod.BrokerDashboardOverview),
  { loading: () => <DashboardTabLoading /> },
);

function subscribeMobile(callback: () => void) {
  const query = window.matchMedia('(max-width: 64rem)');
  query.addEventListener('change', callback);
  return () => query.removeEventListener('change', callback);
}

function isMobile() {
  return window.matchMedia('(max-width: 64rem)').matches;
}

export function Dashboard({
  initialSection = 'dashboard',
}: {
  initialSection?: DashboardSection;
} = {}) {
  const router = useRouter();
  const { tx, locale } = useLocale();
  const mobile = useSyncExternalStore(subscribeMobile, isMobile, () => false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeSection, setActiveSection] =
    useState<DashboardSection>(initialSection);
  const [brokerEntry, setBrokerEntry] = useState<BrokerEntryTab>('current');
  const [brokerEntryRole, setBrokerEntryRole] = useState<
    'broker' | 'investor' | undefined
  >(undefined);
  const [brokerPortalSeq, setBrokerPortalSeq] = useState(0);
  const [brokerEntryContext, setBrokerEntryContext] =
    useState<BrokerEntryContext>({});
  const [workspaceOverride, setWorkspaceOverride] = useState<
    'broker' | 'investor' | null
  >(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [profileTab, setProfileTab] = useState<'info' | 'edit' | 'kyc'>('info');
  const [kycModalStep, setKycModalStep] = useState(2);
  const [kycBusy, setKycBusy] = useState(false);
  const [kycMsg, setKycMsg] = useState('');
  const [kycErr, setKycErr] = useState('');
  const [overrideLevel, setOverrideLevel] = useState<
    'beginner' | 'experienced' | null
  >(null);
  const [overrideInterests, setOverrideInterests] = useState<string[] | null>(
    null,
  );
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');
  const [saveError, setSaveError] = useState('');
  const [localUser, setLocalUser] = useState<UserProfile | null>(null);
  const [orderSymbol, setOrderSymbol] = useState('AAPL');
  const [sessionClosed, setSessionClosed] = useState(false);

  const profileDialog = useRef<HTMLDialogElement>(null);
  const menu = useRef<HTMLButtonElement>(null);
  const manualLogoutRef = useRef(false);
  const hadActiveSessionRef = useRef(false);
  const activeSectionRef = useRef(activeSection);

  const guideDismissed = useSyncExternalStore(
    subscribeGuideStore,
    getGuideSnapshot,
    getGuideServerSnapshot,
  );

  const queryClient = useQueryClient();

  const userQuery = useQuery({
    queryKey: queryKeys.users.me(),
    queryFn: ({ signal }) => getCurrentUser(signal),
    staleTime: QUERY_STALE_TIMES.session,
    retry: false,
  });
  // Local profile edits must never override the roles resolved by the server.
  const user =
    localUser && userQuery.data && localUser.user_id === userQuery.data.user_id
      ? {
          ...localUser,
          roles: userQuery.data.roles,
          account_status: userQuery.data.account_status,
        }
      : userQuery.data;
  const administrationOnly = Boolean(user && isAdministrationOnly(user.roles));
  const registrationKycPending =
    useIsMutating({
      mutationKey: queryKeys.kyc.registrationSubmission(user?.user_id ?? ''),
      exact: true,
    }) > 0;
  const pendingBrokerActivation = Boolean(
    user &&
    user.account_status === 'pending_broker_activation' &&
    !hasInvestmentWorkspace(user.roles),
  );
  const isBroker = Boolean(user?.roles?.includes('broker'));
  const hasInvestorRole = Boolean(user?.roles?.includes('investor'));
  const workspaceView: 'broker' | 'investor' = isBroker
    ? hasInvestorRole &&
      (workspaceOverride === 'investor' ||
        (workspaceOverride === null &&
          isPersonalInvestmentSection(activeSection)))
      ? 'investor'
      : 'broker'
    : 'investor';
  const canLoadInvestmentData =
    hasInvestorRole &&
    workspaceView === 'investor' &&
    !administrationOnly &&
    !pendingBrokerActivation;
  const brokerSummary = useBrokerSummary(
    user?.user_id,
    isBroker && workspaceView === 'broker' && !pendingBrokerActivation,
    activeSection !== 'dashboard',
  );

  useEffect(() => {
    if (administrationOnly) router.replace('/admin');
  }, [administrationOnly, router]);

  const kycQuery = useQuery({
    queryKey: queryKeys.kyc.status(),
    queryFn: ({ signal }) => fetchKycStatus(signal),
    enabled: canLoadInvestmentData,
    staleTime: QUERY_STALE_TIMES.session,
    retry: false,
  });

  const walletQuery = useQuery({
    queryKey: queryKeys.wallet.summary(),
    queryFn: ({ signal }) => fetchWalletBalance(signal),
    enabled: canLoadInvestmentData,
    staleTime: QUERY_STALE_TIMES.realtime,
    retry: false,
  });

  const interestCatalogQuery = useQuery({
    queryKey: interestOptionsQueryKey,
    queryFn: ({ signal }) => getInterestOptions(signal),
    enabled: canLoadInvestmentData && profileTab === 'edit',
    staleTime: 300_000,
    retry: false,
  });

  const isLoadingAccount =
    userQuery.isPending ||
    (canLoadInvestmentData && (kycQuery.isPending || walletQuery.isPending));
  const realWallet = walletQuery.data;
  const hasRealAccount = Boolean(kycQuery.data?.has_account || kycMsg);
  const sessionExpired =
    sessionClosed ||
    (!loggingOut &&
      activeSection !== 'markets' &&
      userQuery.error instanceof ApiError &&
      userQuery.error.metadata.status === 401);

  useEffect(() => {
    activeSectionRef.current = activeSection;
  }, [activeSection]);

  useEffect(() => {
    if (userQuery.data || kycQuery.data || walletQuery.data) {
      hadActiveSessionRef.current = true;
    }
  }, [userQuery.data, kycQuery.data, walletQuery.data]);

  useEffect(() => {
    return subscribeSessionExpired((path) => {
      if (manualLogoutRef.current) return;
      const isPublicMarketsPath =
        path.startsWith('/api/v1/markets') ||
        path.startsWith('/api/v1/instruments') ||
        path.startsWith('/api/v1/users/me') ||
        path.startsWith('/api/v1/kyc') ||
        path.startsWith('/api/v1/wallet');
      if (
        activeSectionRef.current === 'markets' &&
        !hadActiveSessionRef.current &&
        isPublicMarketsPath
      ) {
        return;
      }
      if (
        profileDialog.current?.open &&
        typeof profileDialog.current.close === 'function'
      ) {
        profileDialog.current.close();
      }
      queryClient.clear();
      setSessionClosed(true);
    });
  }, [queryClient]);
  const headerAccountTotal =
    realWallet?.equity_usd == null ? null : formatUsd(realWallet.equity_usd);

  const editableLevel =
    overrideLevel ??
    (user?.investor_level === 'experienced' ? 'experienced' : 'beginner');
  const editableInterests = overrideInterests ?? user?.interests ?? [];

  const catalogValues = [
    ...(interestCatalogQuery.data?.markets ?? []),
    ...(interestCatalogQuery.data?.sectors ?? []),
  ];
  const catalogLower = new Set(
    catalogValues.map((value) => value.toLowerCase()),
  );
  const interestsOutsideCatalog = interestCatalogQuery.data
    ? editableInterests.filter(
        (value) => !catalogLower.has(value.toLowerCase()),
      )
    : [];

  function navigateToSection(section: DashboardSection) {
    if (isBroker && isPersonalInvestmentSection(section)) {
      if (!hasInvestorRole) return;
      setWorkspaceOverride('investor');
    }
    const brokerMode = isBroker && workspaceView === 'broker';
    setBrokerEntry(brokerMode ? 'clients' : 'current');
    setBrokerEntryRole(brokerMode ? 'broker' : 'investor');
    setBrokerEntryContext({});
    setActiveSection(section);
    if (mobile) setMobileOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function switchWorkspace(view: 'broker' | 'investor') {
    if (
      (view === 'broker' && !isBroker) ||
      (view === 'investor' && !hasInvestorRole)
    )
      return;
    profileDialog.current?.close();
    setWorkspaceOverride(view);
    setBrokerEntry(view === 'broker' ? 'clients' : 'current');
    setBrokerEntryRole(view);
    setBrokerEntryContext({});
    setActiveSection('dashboard');
    if (mobile) setMobileOpen(false);
  }

  function openBrokerPortal(
    tab: BrokerEntryTab,
    role: 'broker' | 'investor' = isBroker ? 'broker' : 'investor',
    context: BrokerEntryContext = {},
  ) {
    if (
      (role === 'broker' && !isBroker) ||
      (role === 'investor' && !hasInvestorRole)
    )
      return;
    setWorkspaceOverride(role);
    setBrokerEntry(tab);
    setBrokerEntryRole(role);
    setBrokerEntryContext(context);
    setBrokerPortalSeq((seq) => seq + 1);
    setActiveSection('advisors');
    if (mobile) setMobileOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function startOrderForSymbol(symbol: string) {
    setOrderSymbol(symbol);
    navigateToSection('orders');
  }

  function openNotificationTarget(notice: Notice) {
    const payload = notice.payload;
    const proposalId =
      typeof payload.proposal_id === 'string' ? payload.proposal_id : '';
    if (
      proposalId ||
      notice.event_type === 'proposal_updates' ||
      notice.event_type === 'proposals'
    ) {
      openBrokerPortal(
        'proposals',
        isBroker ? 'broker' : 'investor',
        proposalId ? { proposalId } : {},
      );
      return;
    }
    if (notice.event_type === 'approval_requests') {
      if (isBroker) openBrokerPortal('reviews', 'broker');
      else navigateToSection('orders');
      return;
    }
    if (notice.event_type === 'broker_link_updates') {
      openBrokerPortal(
        isBroker ? 'clients' : 'current',
        isBroker ? 'broker' : 'investor',
      );
      return;
    }
    if (notice.event_type === 'daily_summary' || payload.report_id) {
      if (isBroker) openBrokerPortal('reports', 'broker');
      else navigateToSection('portfolio');
      return;
    }
    if (
      notice.event_type === 'order_executions' ||
      notice.event_type === 'order_updates'
    ) {
      navigateToSection(hasInvestorRole ? 'orders' : 'markets');
      return;
    }
    if (notice.event_type === 'balance_changes') {
      navigateToSection(hasInvestorRole ? 'funds' : 'dashboard');
      return;
    }
    if (
      notice.event_type === 'price_changes' ||
      notice.event_type.startsWith('market_')
    ) {
      navigateToSection('markets');
      return;
    }
    navigateToSection('dashboard');
  }

  function toggleInterest(value: string) {
    const current = editableInterests;
    const normalized = value.toLowerCase();
    const isSelected = current.some(
      (interest) => interest.toLowerCase() === normalized,
    );
    const next = isSelected
      ? current.filter((interest) => interest.toLowerCase() !== normalized)
      : current.length < 20
        ? [...current, value]
        : current;
    setOverrideInterests(next);
  }

  async function handleSavePreferences(e: FormEvent) {
    e.preventDefault();
    if (editableInterests.length === 0) {
      setSaveError(
        tx(
          'Selecciona al menos un interés bursátil.',
          'Select at least one market interest.',
        ),
      );
      return;
    }
    setSavingPreferences(true);
    setSaveSuccess('');
    setSaveError('');
    try {
      const saved = await updateUserInterests({
        interests: editableInterests,
        level: editableLevel,
      });
      setSaveSuccess(
        tx(
          '¡Preferencias e intereses actualizados con éxito en tu cuenta!',
          'Your preferences and interests have been updated!',
        ),
      );
      setOverrideInterests(saved.interests);
      if (user) {
        setLocalUser({
          ...user,
          investor_level: saved.level,
          interests: saved.interests,
        });
      }
    } catch (cause) {
      if (cause instanceof ApiError && cause.metadata.status === 422) {
        setSaveError(
          interestsOutsideCatalog.length > 0
            ? tx(
                `El catálogo activo no reconoce ${interestsOutsideCatalog.length === 1 ? 'este interés guardado' : 'estos intereses guardados'}: ${interestsOutsideCatalog.join(', ')}. Desmárcalos de tu selección y guarda de nuevo.`,
                `The active catalog does not recognize ${interestsOutsideCatalog.length === 1 ? 'this saved interest' : 'these saved interests'}: ${interestsOutsideCatalog.join(', ')}. Unselect them and save again.`,
              )
            : tx(
                'No se pudieron guardar los intereses. Revisa tu selección e inténtalo de nuevo.',
                'Could not save the interests. Review your selection and try again.',
              ),
        );
      } else {
        setSaveError(
          tx(
            'No se pudieron guardar las preferencias en este momento. Inténtalo de nuevo.',
            'Could not save preferences right now. Please try again.',
          ),
        );
      }
    } finally {
      setSavingPreferences(false);
    }
  }

  async function handleDashboardKycSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (kycBusy || registrationKycPending || !user) return;
    setKycErr('');
    setKycMsg('');
    const form = e.currentTarget;
    for (const control of form.querySelectorAll<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >('input,select,textarea')) {
      if (!control.closest('[hidden]') && !control.checkValidity()) {
        setKycErr(
          control.name === 'customer_agreement'
            ? tx(
                'Acepta el Acuerdo de Cliente de Corretaje para radicar la solicitud. Los otros acuerdos son opcionales.',
                'Accept the Brokerage Customer Agreement to submit your application. The other agreements are optional.',
              )
            : tx(
                'Completa todos los campos obligatorios de este paso antes de continuar.',
                'Please fill in all required fields for this step before continuing.',
              ),
        );
        return;
      }
    }
    const data = new FormData(form);
    if (kycModalStep === 2) {
      const dobError = validateBirthDateAge(
        String(data.get('date_of_birth') ?? ''),
        locale,
      );
      if (dobError) {
        setKycErr(dobError);
        return;
      }
      if (!data.get('state') || !data.get('city')) {
        setKycErr(
          tx(
            'Selecciona tu departamento/estado y ciudad.',
            'Select your state/region and city.',
          ),
        );
        return;
      }
      setKycModalStep(3);
      return;
    }

    const baseInfo = {
      first_names: formatPersonName(user.first_names),
      last_names: formatPersonName(user.last_names),
      email: user.email,
      phone: user.phone,
      country: user.country,
      password: '',
      terms_accepted: true,
      monthly_report: false,
      interests: user.interests,
      investor_level: user.investor_level,
      broker_requested: Boolean(user.broker_requested),
      premium_requested: user.is_premium,
    };

    if (kycModalStep === 3) {
      try {
        readKyc(data, baseInfo, locale);
      } catch (cause) {
        setKycErr(
          cause instanceof Error
            ? cause.message
            : tx(
                'Revisa tu perfil financiero.',
                'Review your financial profile.',
              ),
        );
        return;
      }
      setKycModalStep(4);
      return;
    }

    let payload: Record<string, unknown>;
    try {
      payload = readKyc(data, baseInfo, locale);
    } catch (cause) {
      setKycErr(
        cause instanceof Error
          ? cause.message
          : tx('Revisa los datos del trámite KYC.', 'Review your KYC details.'),
      );
      return;
    }

    setKycBusy(true);
    try {
      const res = await submitKycApplication(payload);
      setKycMsg(
        tx(
          '¡Trámite KYC radicado exitosamente! Tu solicitud quedó registrada y en proceso de validación.',
          'KYC application submitted! Your verification is now registered and pending review.',
        ),
      );
      setLocalUser((prev) =>
        prev ? { ...prev, kyc_status: res.status } : null,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.kyc.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.users.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.wallet.all }),
      ]);
      await Promise.all([
        kycQuery.refetch(),
        userQuery.refetch(),
        walletQuery.refetch(),
      ]);
    } catch (cause) {
      setKycErr(
        cause instanceof ApiError
          ? formatKycSubmissionError(
              cause.message,
              cause.metadata.invalidFields,
              locale,
            )
          : tx(
              'No se pudo enviar la solicitud KYC al servidor.',
              'Could not submit the KYC application to the server.',
            ),
      );
    } finally {
      setKycBusy(false);
    }
  }

  async function handleLogout() {
    manualLogoutRef.current = true;
    setLoggingOut(true);
    try {
      await logoutCurrentSession();
    } catch {
      /* Redirigir aun si falla la revocación en servidor. */
    }
    queryClient.clear();
    router.push('/login');
  }

  function toggleTheme() {
    toggleDocumentTheme();
  }

  function closeMenu() {
    setMobileOpen(false);
    menu.current?.focus();
  }

  const normalizedFirstNames = user ? formatPersonName(user.first_names) : '';
  const normalizedLastNames = user ? formatPersonName(user.last_names) : '';

  const userInitials = user
    ? `${normalizedFirstNames[0] ?? ''}${normalizedLastNames[0] ?? ''}`.toUpperCase()
    : '—';

  const displayName = user
    ? `${normalizedFirstNames} ${normalizedLastNames}`.trim()
    : tx('Mi cuenta', 'My account');

  if (sessionExpired) {
    return (
      <SessionClosedOverlay
        onBeforeNavigate={() => {
          queryClient.clear();
        }}
      />
    );
  }

  if (userQuery.isPending || administrationOnly) {
    return (
      <LoadingState
        label={tx('Abriendo tu espacio…', 'Opening your workspace…')}
      />
    );
  }

  if (!user && activeSection !== 'markets') {
    return (
      <section className={styles.content} role="alert">
        <p>
          {tx(
            'No pudimos verificar tu cuenta.',
            'Could not verify your account.',
          )}
        </p>
        <button
          type="button"
          className={styles.secondary}
          onClick={() => void userQuery.refetch()}
        >
          {tx('Reintentar', 'Retry')}
        </button>
      </section>
    );
  }

  if (pendingBrokerActivation && user) {
    return (
      <div className={styles.pendingAccountShell}>
        <header className={styles.pendingAccountHeader}>
          <div className={styles.pendingBrand}>
            <span className={styles.pendingBrandBadge}>
              <Icon name="shield" size={18} />
            </span>
            <div>
              <strong>Acciones UD</strong>
              <span>
                {tx(
                  'Portal de comisionistas · Estado de cuenta',
                  'Broker portal · Account status',
                )}
              </span>
            </div>
          </div>
          <div className={styles.pendingAccountActions}>
            <LanguageToggle />
            <button
              type="button"
              className={styles.secondary}
              onClick={toggleTheme}
              aria-label={tx('Cambiar tema de color', 'Toggle color theme')}
            >
              <Icon name="sun" size={16} />
              <span>{tx('Tema', 'Theme')}</span>
            </button>
            <button
              type="button"
              className={styles.primary}
              disabled={userQuery.isFetching}
              onClick={() => void userQuery.refetch()}
            >
              <Icon name="exchange" size={16} />
              <span>
                {userQuery.isFetching
                  ? tx('Consultando…', 'Checking…')
                  : tx('Actualizar estado', 'Refresh status')}
              </span>
            </button>
          </div>
        </header>

        <main id="dashboard-content" className={styles.pendingAccountMain}>
          <DashboardRecoveryCodes />
          <section className={styles.pendingActivationCard} role="status">
            <div className={styles.pendingActivationIcon}>
              <Icon name="shield" size={24} />
            </div>
            <div className={styles.pendingActivationCopy}>
              <span className={styles.pendingActivationEyebrow}>
                {tx(
                  'Verificación 2FA confirmada',
                  '2FA verification confirmed',
                )}
              </span>
              <h1>
                {tx(
                  'Tu cuenta de comisionista está pendiente de activación',
                  'Your broker account is pending activation',
                )}
              </h1>
              <p>
                {tx(
                  'Tu registro y tu autenticador en dos pasos ya quedaron guardados. Un administrador debe aprobar tu activación para habilitar las herramientas de comisionista. Cuando la aprueben, pulsa «Actualizar estado» o vuelve a iniciar sesión.',
                  'Your registration and two-factor authentication are now set up. An administrator must approve your activation to unlock broker tools. Once approved, click “Refresh status” or sign in again.',
                )}
              </p>
            </div>
            <div className={styles.pendingActivationButtons}>
              <button
                type="button"
                className={styles.secondary}
                disabled={loggingOut}
                onClick={() => void handleLogout()}
              >
                <Icon name="arrow" size={16} />
                <span>
                  {loggingOut
                    ? tx('Saliendo…', 'Signing out…')
                    : tx('Ir a iniciar sesión', 'Go to sign in')}
                </span>
              </button>
            </div>
          </section>

          <AccountProfilePanel
            user={user}
            onSaved={(profile) => {
              const updated = { ...user, ...profile };
              setLocalUser(updated);
              queryClient.setQueryData(queryKeys.users.me(), updated);
            }}
            onLogout={() => void handleLogout()}
            loggingOut={loggingOut}
          />
        </main>
      </div>
    );
  }

  return (
    <div className={`${styles.dashboard} ${collapsed ? styles.collapsed : ''}`}>
      <a className={styles.skip} href="#dashboard-content">
        {tx('Saltar al contenido', 'Skip to content')}
      </a>
      {user && !loggingOut && (
        <LiveNotifications
          userId={user.user_id}
          onOpen={() => navigateToSection('notifications')}
        />
      )}
      {mobileOpen && (
        <button
          className={styles.backdrop}
          aria-label={tx('Cerrar navegación', 'Close navigation')}
          onClick={closeMenu}
        />
      )}

      <DashboardSidebar
        activeSection={activeSection}
        activeBrokerTab={brokerEntry}
        collapsed={collapsed}
        mobile={mobile}
        mobileOpen={mobileOpen}
        isAdmin={hasAdministrationWorkspace(user?.roles ?? [])}
        isBroker={isBroker}
        workspaceView={workspaceView}
        canSwitchWorkspace={isBroker && hasInvestorRole}
        onSwitchWorkspace={() =>
          switchWorkspace(workspaceView === 'broker' ? 'investor' : 'broker')
        }
        loggingOut={loggingOut}
        onNavigate={navigateToSection}
        onOpenBrokerTab={(tab) => openBrokerPortal(tab, 'broker')}
        onNewProposal={() => openBrokerPortal('create', 'broker')}
        onToggleCollapse={() => {
          if (window.matchMedia('(max-width: 64rem)').matches) {
            setMobileOpen(false);
          } else {
            setCollapsed(!collapsed);
          }
        }}
        onCloseMobile={closeMenu}
        onOpenProfile={() => profileDialog.current?.showModal()}
        onLogout={handleLogout}
      />

      <div className={styles.workspace}>
        <DashboardHeader
          menuRef={menu}
          activeSection={activeSection}
          activeBrokerTab={brokerEntry}
          mobile={mobile}
          mobileOpen={mobileOpen}
          collapsed={collapsed}
          isBroker={isBroker}
          workspaceView={workspaceView}
          {...(brokerSummary.clientsCount !== undefined
            ? { brokerClientsCount: brokerSummary.clientsCount }
            : {})}
          brokerPendingCount={brokerSummary.pendingRequestsCount}
          isLoadingBroker={brokerSummary.isLoading}
          brokerSummaryUnavailable={brokerSummary.isError}
          isLoadingAccount={isLoadingAccount}
          headerAccountTotal={headerAccountTotal}
          displayName={displayName}
          userInitials={userInitials}
          onToggleMobileMenu={() => setMobileOpen(!mobileOpen)}
          onOpenProfile={() => profileDialog.current?.showModal()}
          onToggleTheme={toggleTheme}
          onOpenNotifications={() => navigateToSection('notifications')}
        />

        <main id="dashboard-content" className={styles.content}>
          <DashboardRecoveryCodes />

          {isBroker &&
            !hasInvestorRole &&
            isPersonalInvestmentSection(activeSection) && (
              <section className={styles.brokerSpaceBanner} role="status">
                <span>
                  {tx(
                    'Esta sección requiere un espacio personal de inversión habilitado. Tu portal profesional sigue disponible.',
                    'This section requires an enabled personal investment workspace. Your professional portal remains available.',
                  )}
                </span>
                <button
                  type="button"
                  className={styles.brokerSpaceReturnBtn}
                  onClick={() => switchWorkspace('broker')}
                >
                  {tx(
                    'Volver al resumen profesional',
                    'Return to professional overview',
                  )}
                </button>
              </section>
            )}

          {activeSection === 'dashboard' &&
            isBroker &&
            workspaceView === 'broker' &&
            user && (
              <DynamicBrokerDashboardOverview
                userId={user.user_id}
                firstName={normalizedFirstNames.split(/\s+/)[0] || displayName}
                fullName={displayName}
                userEmail={user.email}
                userPhone={user.phone}
                mfaEnrolled={user.mfa_enrolled}
                canSwitchToInvestor={hasInvestorRole}
                workspaceView={workspaceView}
                marketSessionSlot={<MarketSessionSummary />}
                onSwitchWorkspace={switchWorkspace}
                onOpenBrokerTab={(tab, context) =>
                  openBrokerPortal(tab, 'broker', context)
                }
                onNavigateSection={navigateToSection}
                onOpenAccountProfile={() => profileDialog.current?.showModal()}
              />
            )}

          {activeSection === 'dashboard' &&
            !(isBroker && workspaceView === 'broker') && (
              <>
                {isBroker && (
                  <div className={styles.brokerSpaceBanner}>
                    <span>
                      {tx(
                        'Estás viendo tu cuenta personal de inversión. Tu panel principal operativo sigue disponible en el Portal Comisionista.',
                        'You are viewing your personal investor space. Your main operational cockpit remains available in the Broker Portal.',
                      )}
                    </span>
                    <button
                      type="button"
                      className={styles.brokerSpaceReturnBtn}
                      onClick={() => switchWorkspace('broker')}
                    >
                      {tx(
                        '← Volver a Portal Comisionista',
                        '← Return to Broker Portal',
                      )}
                    </button>
                  </div>
                )}
                <DashboardOverviewSection
                  user={user}
                  realWallet={realWallet}
                  hasRealAccount={hasRealAccount}
                  registrationKycPending={registrationKycPending}
                  isLoadingData={isLoadingAccount}
                  guideDismissed={guideDismissed}
                  onNavigate={navigateToSection}
                  onExploreAdvisors={() =>
                    openBrokerPortal('directory', 'investor')
                  }
                  onStartOrderForSymbol={startOrderForSymbol}
                  onOpenKycModal={() => {
                    setProfileTab('kyc');
                    setKycModalStep(2);
                    profileDialog.current?.showModal();
                  }}
                />
              </>
            )}

          {activeSection === 'markets' && <DynamicMarkets />}

          {activeSection === 'orders' && canLoadInvestmentData && (
            <DynamicTradingTerminal initialSymbol={orderSymbol} />
          )}

          {activeSection === 'portfolio' && canLoadInvestmentData && (
            <DynamicPortfolioDashboard
              onNavigateToOrder={startOrderForSymbol}
            />
          )}

          {activeSection === 'premium' && canLoadInvestmentData && (
            <DynamicPremiumPanel />
          )}
          {activeSection === 'notifications' && user && (
            <DynamicNotificationsPanel
              userId={user.user_id}
              liveUpdates
              isBroker={isBroker && workspaceView === 'broker'}
              onOpenNotice={openNotificationTarget}
            />
          )}
          {activeSection === 'funds' && canLoadInvestmentData && (
            <DynamicWalletDashboard />
          )}

          {activeSection === 'advisors' && (
            <div>
              <div className={styles.sectionSpacing}>
                <DynamicBrokersHub
                  key={`${brokerEntry}-${brokerEntryRole ?? 'auto'}-${brokerPortalSeq}`}
                  initialTab={brokerEntry}
                  lockRole
                  initialContext={brokerEntryContext}
                  onTabChange={setBrokerEntry}
                  {...(brokerEntryRole ? { initialRole: brokerEntryRole } : {})}
                  {...(user?.user_id ? { userId: user.user_id } : {})}
                  {...(user?.roles ? { userRoles: user.roles } : {})}
                  onNavigateToOrder={
                    workspaceView === 'investor'
                      ? startOrderForSymbol
                      : undefined
                  }
                />
              </div>
            </div>
          )}
        </main>
      </div>

      <ProfileKycDialog
        professionalMode={isBroker && workspaceView === 'broker'}
        loggingOut={loggingOut}
        dialogRef={profileDialog}
        user={user}
        kycData={kycQuery.data}
        hasRealAccount={hasRealAccount}
        userInitials={userInitials}
        displayName={displayName}
        profileTab={profileTab}
        editableLevel={editableLevel}
        editableInterests={editableInterests}
        interestOptions={interestCatalogQuery.data}
        interestOptionsPending={interestCatalogQuery.isPending}
        interestOptionsError={interestCatalogQuery.isError}
        onRetryInterestOptions={() => void interestCatalogQuery.refetch()}
        savingPreferences={savingPreferences}
        saveSuccess={saveSuccess}
        saveError={saveError}
        kycModalStep={kycModalStep}
        kycBusy={kycBusy || registrationKycPending}
        kycMsg={kycMsg}
        kycErr={kycErr}
        onChangeProfileTab={setProfileTab}
        onChangeEditableLevel={setOverrideLevel}
        onToggleInterest={toggleInterest}
        onSavePreferences={handleSavePreferences}
        onChangeKycStep={setKycModalStep}
        onClearKycError={() => setKycErr('')}
        onSubmitKyc={handleDashboardKycSubmit}
        onPersonalProfileSaved={(profile) => {
          if (user) {
            const updated = { ...user, ...profile };
            setLocalUser(updated);
            queryClient.setQueryData(queryKeys.users.me(), updated);
          }
        }}
        onLogout={handleLogout}
      />
    </div>
  );
}
