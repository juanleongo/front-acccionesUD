import type { Metadata } from 'next';
import { Dashboard } from '@/features/dashboard';

export const metadata: Metadata = {
  title: 'Acciones UD',
  description: 'Gestiona tu suscripción y tus herramientas Premium.',
  robots: { index: false, follow: false },
};

export default function PremiumDashboardPage() {
  return <Dashboard initialSection="premium" />;
}
