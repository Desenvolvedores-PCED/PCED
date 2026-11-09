import { ApiError, firstErrorMessage } from "@/lib/api/ApiClient";

/** Mensagem de erro para a pessoa, a partir do erro da API. */
export function errorMessage(err: unknown, notFound = "Publicação não encontrada."): string {
  if (err instanceof ApiError) {
    if (err.status === 404) return notFound;
    if (err.status >= 500) return "O servidor não respondeu agora. Tente novamente em instantes.";
    return firstErrorMessage(err.body) ?? err.message;
  }
  return "Não foi possível concluir agora. Tente novamente.";
}
