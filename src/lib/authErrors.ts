/** Respostas do sistema de contas (vêm em inglês) ditas em português simples, para quem está entrando. */
const NETWORK = "Sem conexão com o Flora. Confira a internet e tente de novo.";
const WAIT = "Muitas tentativas seguidas. Espere um minuto e tente de novo.";
const HAS_ACCOUNT = "Este e-mail já tem conta. Toque em Entrar.";
const EXPIRED = "Este link venceu ou já foi usado. Peça outro em “Esqueci minha senha”.";

const BY_CODE: Record<string, string> = {
  invalid_credentials: "E-mail ou senha não conferem. Confira os dois e tente de novo.",
  email_not_confirmed: "Falta confirmar o e-mail: abra a mensagem que enviamos e toque no link.",
  user_already_exists: HAS_ACCOUNT,
  email_exists: HAS_ACCOUNT,
  email_address_invalid: "Este e-mail não parece certo. Confira e tente de novo.",
  weak_password: "Senha fácil demais. Use mais de 6 caracteres, uma letra maiúscula e um símbolo.",
  same_password: "A senha nova precisa ser diferente da antiga.",
  signup_disabled: "A criação de contas está fechada no momento.",
  over_email_send_rate_limit: "Já enviamos e-mails demais agora há pouco. Espere alguns minutos e tente de novo.",
  over_request_rate_limit: WAIT,
  otp_expired: EXPIRED,
  session_not_found: EXPIRED,
};

/** Para respostas sem código: o começo da frase em inglês diz qual é o caso. */
const BY_TEXT: [RegExp, string][] = [
  [/invalid login credentials/i, BY_CODE.invalid_credentials],
  [/email not confirmed/i, BY_CODE.email_not_confirmed],
  [/already (been )?registered/i, HAS_ACCOUNT],
  [/session missing|link is invalid|has expired/i, EXPIRED],
  [/should be different from the old/i, BY_CODE.same_password],
  [/rate limit|only request this after/i, WAIT],
  [/failed to fetch|load failed|networkerror|network request failed/i, NETWORK],
];

export function authErrorMessage(error: unknown, fallback: string) {
  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown };
  if (typeof code === "string" && BY_CODE[code]) return BY_CODE[code];
  const text = typeof message === "string" ? message : "";
  return BY_TEXT.find(([rule]) => rule.test(text))?.[1] ?? fallback;
}

/** O link do e-mail que já não vale volta com o motivo escrito no endereço. */
export const isExpiredLink = (hash: string) => /error_code=otp_expired|error=access_denied/.test(hash);
