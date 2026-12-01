import type { Metadata } from 'next';
import { PasswordRecoveryRequest } from '@/features/login';

export const metadata: Metadata = {
  title: 'Recuperar contraseña | Acciones UD',
  description:
    'Solicita un enlace seguro para restablecer la contraseña de tu cuenta de Acciones UD.',
};

export default function Page() {
  return <PasswordRecoveryRequest />;
}
