/**
 * Aviso fixo quando o conteúdo não pôde ser carregado do servidor de dados (Django).
 * O detalhe técnico vai para o log do servidor, não para a tela.
 */

export function ApiErrorNotice() {
  return (
    <div className="api-error-notice" role="alert">
      Não foi possível carregar os dados do servidor. Verifique se o back-end está em execução e recarregue a
      página.
    </div>
  );
}
