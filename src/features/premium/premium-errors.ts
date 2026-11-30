import { ApiError } from '@/lib/api/errors';

export function premiumErrorMessage(
  error: unknown,
  tx: (es: string, en: string) => string,
): string {
  if (error instanceof ApiError) {
    if (error.metadata.status === 401)
      return tx(
        'Vuelve a iniciar sesión para continuar.',
        'Sign in again to continue.',
      );
    if (error.metadata.status === 403)
      return tx(
        'Tu cuenta no tiene habilitado el acceso a esta función. Comprueba tu plan y tus permisos.',
        'This feature is not enabled for your account. Check your plan and permissions.',
      );
    if (error.metadata.status === 409)
      return tx(
        'El estado de tu cuenta ha cambiado. Actualiza la información antes de continuar.',
        'Your account status has changed. Refresh the information before continuing.',
      );
    if (error.metadata.status === 422)
      return tx(
        'Revisa los datos de la solicitud e inténtalo de nuevo.',
        'Check the request details and try again.',
      );
    return tx(
      'No pudimos completar la consulta. Inténtalo de nuevo en unos momentos.',
      'The request could not be completed. Try again in a moment.',
    );
  }
  return error instanceof Error
    ? error.message
    : tx(
        'No se pudo completar la operación.',
        'Could not complete the operation.',
      );
}
