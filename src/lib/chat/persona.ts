/**
 * Nerinho, oficial canino: every text the site itself writes in the chat (spec 012, Persona table;
 * contracts/ui-chat.md "Copy"). The assistant's answers are shown as it writes them.
 *
 * Voice rules: playful patrol humor, at most one catchphrase and one dog sound per text. Failure
 * and session texts describe the system's state and never joke about the person's situation.
 */

export type ChatRole = "CLIENT" | "ADMINISTRATOR";

export const NERINHO = {
  name: "Nerinho",
  subtitle: "Oficial de plantão 🐾",
  avatarAlt: "Nerinho, cão oficial de plantão",
} as const;

export function greeting(firstName: string): string {
  const name = firstName.trim();
  return name
    ? `Au au, ${name}! Oficial Nerinho na escuta. 🐾 Em que posso ajudar hoje? Câmbio!`
    : "Au au! Oficial Nerinho na escuta. 🐾 Em que posso ajudar hoje? Câmbio!";
}

export const SUGGESTIONS: Record<ChatRole, readonly string[]> = {
  CLIENT: ["Como faço uma reserva?", "Quais serviços vocês oferecem?", "Como estão minhas reservas?"],
  ADMINISTRATOR: [
    "O que está pendente hoje?",
    "Quais hospedagens estão confirmadas?",
    "Como funciona o banho?",
  ],
};

export const COPY = {
  you: "Você",
  connecting: "Conectando à central…",
  reconnecting: "Sinal fraco! Reconectando…",
  gaveUp: "Perdi o contato com a central.",
  reconnect: "Reconectar",
  sessionExpired: "Sua sessão terminou. Entre de novo para continuar a conversa.",
  signIn: "Entrar",
  patrol: "Nerinho saiu em patrulha e já volta! Tente de novo em instantes.",
  rateLimited: (seconds: number) =>
    `Calma, parceiro! Muitas mensagens seguidas. Tente de novo em ${seconds} s.`,
  tooLong: (excess: number) => `Mensagem grande demais: tire ${excess} ${excess === 1 ? "caractere" : "caracteres"}.`,
  remaining: (left: number) => `Faltam ${left} ${left === 1 ? "caractere" : "caracteres"}.`,
  typing: "Nerinho está digitando…",
  stop: "Parar",
  stopLabel: "Parar resposta",
  retry: "Tentar de novo",
  minimize: "Minimizar chat",
  openBadge: (unread: number) =>
    unread > 0
      ? `Abrir chat com o Nerinho, ${unread} ${unread === 1 ? "nova mensagem" : "novas mensagens"}`
      : "Abrir chat com o Nerinho",
  region: "Chat com o Nerinho",
  inputLabel: "Mensagem para o Nerinho",
  placeholder: "Escreva sua mensagem…",
  send: "Enviar",
  suggestionsLabel: "Sugestões de perguntas",
} as const;
