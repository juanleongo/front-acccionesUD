'use client';

import { AdminDetailsButton } from '../components/AdminDetailsDialog';

/** Keep the evidence contract stable while opening the full detail above the page. */
export function Evidence({
  value,
  title,
  description,
  unit,
  context,
}: {
  value: Record<string, unknown>;
  title: string;
  description?: string;
  unit?: string;
  context?: Record<string, unknown>;
}) {
  return (
    <AdminDetailsButton
      value={value}
      title={title}
      description={description}
      unit={unit}
      context={context}
    />
  );
}
