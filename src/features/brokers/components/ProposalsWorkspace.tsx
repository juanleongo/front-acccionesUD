'use client';

import { formatMarketDateTime, formatUsd } from '@/lib/formatters';
import { formatShareQuantity } from '@/lib/share-quantity';
import { Icon } from '@/components/ui/Icon';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n/locale';
import * as api from '../brokers-api';
import * as s from '../brokers-schemas';
import { proposalStatusLabels, formatProposalStatus } from '../broker-labels';
import { useBrokerAction } from '../use-broker-action';
import { InvestorProposalsTab } from './InvestorProposalsTab';
import { BrokerPortalNewProposalTab } from './BrokerPortalNewProposalTab';
import { BrokerConfirmDialog, type Confirmation } from './BrokerConfirmDialog';
import { HistoryFilters, Pager } from './HistoryFilters';
import styles from '../brokers.module.css';

function formatActorRole(actorRole: string, locale: Locale): string {
  const key = actorRole.toLowerCase();
  if (key === 'investor') return locale === 'es' ? 'Inversionista' : 'Investor';
  if (key === 'broker') return locale === 'es' ? 'Comisionista' : 'Broker';
  return actorRole;
}

function formatDecisionLabel(decision: string, locale: Locale): string {
  const key = decision.toLowerCase();
  if (key === 'accept') return locale === 'es' ? 'Aceptada' : 'Accepted';
  if (key === 'reject') return locale === 'es' ? 'Rechazada' : 'Rejected';
  if (key === 'approve') return locale === 'es' ? 'Aprobada' : 'Approved';
  if (key === 'decline' || key === 'declined_by_broker')
    return locale === 'es' ? 'Declinada' : 'Declined';
  if (key === 'withdraw') return locale === 'es' ? 'Retirada' : 'Withdrawn';
  return decision;
}

function decisionBadgeClass(decision: string): string | undefined {
  const key = decision.toLowerCase();
  if (key === 'accept' || key === 'approve') return styles.badgeSuccess;
  if (
    key === 'reject' ||
    key === 'decline' ||
    key === 'declined_by_broker' ||
    key === 'withdraw'
  )
    return styles.badgeError;
  return styles.badgeWarning;
}
export function ProposalsWorkspace({
  role,
  userId,
  onNavigateToOrder,
  initialProposalId,
  initialStatus,
}: {
  role: api.BrokerRole;
  userId: string;
  initialProposalId?: string | undefined;
  initialStatus?: string | undefined;
  onNavigateToOrder?: ((symbol: string) => void) | undefined;
}) {
  const { tx, locale } = useLocale();
  const action = useBrokerAction();
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<api.Filters>(
    initialStatus ? { status: initialStatus } : {},
  );
  const [cursors, setCursors] = useState(['']);
  const [selected, setSelected] = useState(initialProposalId ?? '');
  const [entrySelected, setEntrySelected] = useState(
    Boolean(initialProposalId),
  );
  const [messageCursors, setMessageCursors] = useState(['']);
  const [editing, setEditing] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const page = useQuery({
    queryKey: ['brokers', userId, role, 'proposals', filters, cursors.at(-1)],
    queryFn: ({ signal }) =>
      api.fetchProposals(
        role,
        { ...filters, ...(cursors.at(-1) ? { cursor: cursors.at(-1)! } : {}) },
        signal,
      ),
    retry: false,
    refetchInterval: 3000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  const id =
    (entrySelected
      ? selected
      : page.data?.items.find((p) => p.id === selected)?.id) ??
    page.data?.items[0]?.id ??
    '';
  const detail = useQuery({
    queryKey: ['brokers', userId, role, 'proposal', id],
    queryFn: ({ signal }) => api.fetchProposalDetail(role, id, signal),
    enabled: Boolean(id),
    retry: false,
    refetchInterval: 3000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  const threadKey = ['brokers', userId, role, 'messages', id];
  const messagesKey = [...threadKey, messageCursors.at(-1)];
  const messages = useQuery({
    queryKey: messagesKey,
    queryFn: ({ signal }) =>
      api.fetchMessages(
        role,
        id,
        {
          page_size: '10',
          ...(messageCursors.at(-1) ? { cursor: messageCursors.at(-1)! } : {}),
        },
        signal,
      ),
    enabled: Boolean(id),
    retry: false,
    refetchInterval: 3000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  const proposal = detail.data ? api.proposalView(detail.data) : null;
  async function sendMessage(body: string) {
    const message = await api.sendProposalMessage(role, id, body);
    // Insert the confirmed message only if the visible page is the end of the thread
    // and it still has room. The server remains responsible for cursor boundaries.
    const page = messages.data;
    if (page && !page.next_cursor && page.items.length < 10) {
      await queryClient.cancelQueries({ queryKey: messagesKey, exact: true });
      queryClient.setQueryData<typeof page>(messagesKey, (current) =>
        current &&
        !current.next_cursor &&
        current.items.length < 10 &&
        !current.items.some((item) => item.id === message.id)
          ? { ...current, items: [...current.items, message] }
          : current,
      );
    }
    void queryClient.invalidateQueries({ queryKey: threadKey });
  }

  return (
    <div className={styles.liveFields}>
      <HistoryFilters
        initialStatus={initialStatus}
        states={Object.fromEntries(
          Object.keys(proposalStatusLabels).map((status) => [
            status,
            formatProposalStatus(status, locale),
          ]),
        )}
        onApply={(value) => {
          setFilters(value);
          setCursors(['']);
          setSelected('');
          setEntrySelected(false);
          setMessageCursors(['']);
          setEditing(false);
        }}
      />
      {action.error && !confirmation && (
        <p role="alert" className={styles.formError}>
          {action.error}
        </p>
      )}
      {action.notice && (
        <p role="status" className={styles.statusToast}>
          {action.notice}
        </p>
      )}
      {[page, detail]
        .filter((q) => q.isError)
        .map((q, index) => (
          <div key={index} role="alert" className={styles.formError}>
            {q.error?.message}
            <button
              className={styles.secondaryBtn}
              onClick={() => void q.refetch()}
            >
              {tx('Reintentar', 'Retry')}
            </button>
          </div>
        ))}
      {page.isPending && (
        <p className={styles.emptyNotice}>
          {tx('Cargando propuestas…', 'Loading proposals…')}
        </p>
      )}
      {page.isSuccess && (
        <fieldset
          className={styles.liveFields}
          disabled={action.busy || (Boolean(id) && detail.isPending)}
        >
          <InvestorProposalsTab
            key={id}
            proposals={page.data.items}
            selectedProposal={proposal}
            messages={messages.data?.items ?? []}
            brokerMode={role === 'broker'}
            onSelectProposal={(next) => {
              setSelected(next);
              setEntrySelected(false);
              setEditing(false);
              setMessageCursors(['']);
            }}
            onDecision={(decision, comment, totp) =>
              proposal
                ? action.run(() =>
                    api.decideProposal(
                      proposal.id,
                      proposal.current_version,
                      decision,
                      comment,
                      totp,
                    ),
                  )
                : Promise.resolve(false)
            }
            onSendMessage={sendMessage}
            messagesLoading={messages.isPending}
            messagesError={messages.isError}
            onRetryMessages={() => void messages.refetch()}
            messagePager={
              messages.data &&
              (messages.data.next_cursor || messageCursors.length > 1) ? (
                <Pager
                  index={messageCursors.length - 1}
                  hasNext={Boolean(messages.data.next_cursor)}
                  onPrevious={() => setMessageCursors((c) => c.slice(0, -1))}
                  onNext={() => {
                    const next = messages.data?.next_cursor;
                    if (next) setMessageCursors((c) => [...c, next]);
                  }}
                />
              ) : null
            }
            onNavigateToOrder={
              role === 'investor' ? onNavigateToOrder : undefined
            }
          />
          {proposal &&
            (proposal.order_id ||
              proposal.failure_code ||
              proposal.status_reason) && (
              <div
                className={
                  proposal.failure_code
                    ? `${styles.orderLinkedBanner} ${styles.orderLinkedBannerWarn}`
                    : styles.orderLinkedBanner
                }
              >
                {proposal.order_id && (
                  <div className={styles.orderLinkedTitle}>
                    <Icon name="check" size={16} />
                    <span>{tx('Orden creada', 'Order created')}</span>
                    <span
                      className={styles.orderIdChip}
                      title={proposal.order_id}
                    >
                      #{proposal.order_id.slice(0, 8).toUpperCase()}
                    </span>
                  </div>
                )}
                {(proposal.failure_code || proposal.status_reason) && (
                  <span className={styles.versionMeta}>
                    {proposal.failure_code || proposal.status_reason}
                  </span>
                )}
              </div>
            )}
          {role === 'broker' &&
            proposal &&
            ['sent', 'accepted'].includes(proposal.status) && (
              <div className={styles.card}>
                <h3 className={styles.cardTitle}>
                  {tx('Gestionar propuesta', 'Manage proposal')}
                </h3>
                <div className={styles.btnRow}>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() => setEditing(!editing)}
                  >
                    {tx('Modificar propuesta', 'Edit proposal')}
                  </button>
                  <button
                    type="button"
                    className={styles.dangerBtn}
                    onClick={() =>
                      setConfirmation({
                        title: tx('Retirar propuesta', 'Withdraw proposal'),
                        description: tx(
                          'La propuesta dejará de estar disponible para aceptación.',
                          'The proposal will no longer be available for acceptance.',
                        ),
                        reason: true,
                        action: (reason) =>
                          api.brokerRequest(
                            `broker/proposals/${id}/withdraw`,
                            s.proposalDetailSchema,
                            'POST',
                            {
                              version: proposal.current_version,
                              reason,
                              confirmed: true,
                            },
                          ),
                      })
                    }
                  >
                    {tx('Retirar propuesta', 'Withdraw proposal')}
                  </button>
                  {proposal.status === 'accepted' &&
                    (['approve', 'decline'] as const).map((decision) => (
                      <button
                        key={decision}
                        type="button"
                        className={
                          decision === 'approve'
                            ? styles.primaryBtn
                            : styles.dangerBtn
                        }
                        onClick={() =>
                          setConfirmation({
                            title:
                              decision === 'approve'
                                ? tx(
                                    'Aprobar y crear orden',
                                    'Approve and create order',
                                  )
                                : tx('Declinar propuesta', 'Decline proposal'),
                            description: tx(
                              'Registra la evidencia que respalda tu decisión. La API verificará la autorización vigente del inversionista.',
                              'Record evidence supporting your decision. The API will verify the investor’s current authorization.',
                            ),
                            reason: true,
                            action: (evidence_text) =>
                              api.brokerRequest(
                                `broker/proposals/${id}/decision`,
                                s.proposalDetailSchema,
                                'POST',
                                {
                                  version: proposal.current_version,
                                  decision,
                                  evidence_text,
                                  evidence_message_ids: [],
                                },
                              ),
                          })
                        }
                      >
                        {decision === 'approve'
                          ? tx(
                              'Aprobar y crear orden',
                              'Approve and create order',
                            )
                          : tx('Declinar propuesta', 'Decline proposal')}
                      </button>
                    ))}
                </div>
                {editing && (
                  <>
                    <p className={styles.fieldHint}>
                      {tx(
                        'Una nueva versión anula la aceptación anterior y debe volver a firmarse.',
                        'A new version cancels the previous acceptance and requires a new signature.',
                      )}
                    </p>
                    <BrokerPortalNewProposalTab
                      key={`${id}-${proposal.current_version}`}
                      brokerClients={[
                        {
                          investor_id: proposal.investor.id,
                          name: proposal.investor.name,
                          link_id: proposal.link_id,
                          since: '',
                          trading_authorized: false,
                          order_review_enabled: false,
                        },
                      ]}
                      initialDraft={{
                        clientId: proposal.investor.id,
                        symbol: proposal.symbol,
                        side: proposal.side,
                        qty: proposal.qty,
                        type: proposal.type,
                        limitPrice: proposal.limit_price ?? '',
                      }}
                      mode="edit"
                      onCreateProposal={(draft) => {
                        return action
                          .run(() =>
                            api.brokerRequest(
                              `broker/proposals/${id}`,
                              s.proposalDetailSchema,
                              'PUT',
                              {
                                version: proposal.current_version,
                                symbol: draft.symbol,
                                side: draft.side,
                                qty: draft.qty,
                                type: draft.type,
                                ...(draft.type === 'limit'
                                  ? { limit_price: draft.limitPrice }
                                  : {}),
                              },
                            ),
                          )
                          .then((ok) => {
                            if (ok) setEditing(false);
                            return ok;
                          });
                      }}
                    />
                  </>
                )}
              </div>
            )}
          {detail.data && (
            <details className={styles.historyAccordion}>
              <summary className={styles.historySummary}>
                <span className={styles.historySummaryTitle}>
                  <Icon name="file" size={16} />
                  <span>
                    {tx('Versiones y decisiones', 'Versions and decisions')}
                  </span>
                </span>
                <span className={styles.historySummaryMeta}>
                  {tx(
                    `${detail.data.versions.length} ${detail.data.versions.length === 1 ? 'versión' : 'versiones'} · ${detail.data.decisions.length} ${detail.data.decisions.length === 1 ? 'decisión' : 'decisiones'}`,
                    `${detail.data.versions.length} ${detail.data.versions.length === 1 ? 'version' : 'versions'} · ${detail.data.decisions.length} ${detail.data.decisions.length === 1 ? 'decision' : 'decisions'}`,
                  )}
                </span>
              </summary>
              <div className={styles.historyBody}>
                <div className={styles.historySection}>
                  <h4 className={styles.historySectionTitle}>
                    {tx('Historial de versiones', 'Version history')}
                  </h4>
                  <div className={styles.versionList}>
                    {detail.data.versions.map((v) => (
                      <div key={v.version} className={styles.versionCard}>
                        <div className={styles.versionMain}>
                          <span className={styles.versionPill}>
                            v{v.version}
                          </span>
                          <span className={styles.versionSymbol}>
                            {v.symbol}
                          </span>
                          <span className={styles.badge}>
                            {v.side === 'buy'
                              ? tx('Compra', 'Buy')
                              : tx('Venta', 'Sell')}
                            {' · '}
                            {v.type === 'limit'
                              ? tx('Límite', 'Limit')
                              : tx('Mercado', 'Market')}
                          </span>
                          <span className={styles.versionNumbers}>
                            {formatShareQuantity(v.qty, locale)}{' '}
                            {tx('acc.', 'sh.')} ·{' '}
                            {formatUsd(v.estimated_cost, {
                              withCode: true,
                            })}
                          </span>
                        </div>
                        <time
                          dateTime={v.created_at}
                          className={styles.versionMeta}
                        >
                          {formatMarketDateTime(v.created_at, locale, {
                            timeZone: 'America/Bogota',
                          })}
                        </time>
                      </div>
                    ))}
                  </div>
                </div>
                {detail.data.decisions.length > 0 && (
                  <div className={styles.historySection}>
                    <h4 className={styles.historySectionTitle}>
                      {tx('Registro de decisiones', 'Decision log')}
                    </h4>
                    <div className={styles.decisionList}>
                      {detail.data.decisions.map((d) => {
                        const note = d.comment || d.evidence_text;
                        return (
                          <div key={d.id} className={styles.decisionCard}>
                            <div className={styles.decisionHeader}>
                              <div className={styles.decisionBadges}>
                                <span className={styles.actorBadge}>
                                  {formatActorRole(d.actor_role, locale)}
                                </span>
                                <span
                                  className={`${styles.badge} ${decisionBadgeClass(d.decision) ?? ''}`}
                                >
                                  {formatDecisionLabel(d.decision, locale)}
                                </span>
                                <span className={styles.versionPill}>
                                  v{d.version}
                                </span>
                              </div>
                              <time
                                dateTime={d.at}
                                className={styles.versionMeta}
                              >
                                {formatMarketDateTime(d.at, locale, {
                                  timeZone: 'America/Bogota',
                                })}
                              </time>
                            </div>
                            {note && (
                              <blockquote className={styles.decisionQuote}>
                                {note}
                              </blockquote>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </details>
          )}
        </fieldset>
      )}
      <Pager
        index={cursors.length - 1}
        hasNext={Boolean(page.data?.next_cursor) && !page.isFetching}
        onPrevious={() => {
          setEntrySelected(false);
          setCursors((c) => c.slice(0, -1));
          setSelected('');
          setEditing(false);
          setMessageCursors(['']);
        }}
        onNext={() => {
          setEntrySelected(false);
          setCursors((c) => [...c, page.data!.next_cursor!]);
          setSelected('');
          setEditing(false);
          setMessageCursors(['']);
        }}
      />
      {confirmation && (
        <BrokerConfirmDialog
          key={confirmation.title}
          confirmation={confirmation}
          busy={action.busy}
          error={action.error}
          onClose={() => setConfirmation(null)}
          onConfirm={(reason) => action.run(() => confirmation.action(reason))}
        />
      )}
    </div>
  );
}
