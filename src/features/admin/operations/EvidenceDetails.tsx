'use client';

import { AdminDetailsButton } from '../components/AdminDetailsDialog';

/** Keep the evidence contract stable while opening the full detail above the page. */
export function Evidence({
  value,
  title,
  dialogTitle,
  description,
  unit,
  context,
}: {
  value: Record<string, unknown>;
  title: string;
  dialogTitle?: string;
  description?: string;
  unit?: string;
  context?: Record<string, unknown>;
}) {
  return (
    <AdminDetailsButton
      value={value}
      title={title}
      dialogTitle={dialogTitle}
      description={description}
      unit={unit}
      context={context}
    />
  );
}
