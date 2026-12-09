/** The chat gateway's configuration (contracts/chat-ws.md "Configuration"). */

export type GatewayConfig = {
  apiBaseUrl: string;
  agentChatUrl: string;
  allowedOrigins: string[];
  port: number;
  host: string;
};

type Env = Record<string, string | undefined>;

function required(env: Env, name: string): string {
  const value = env[name]?.trim();
  if (!value) {
    throw new Error(`${name} is not set. See .env.example (Nerinho chat section).`);
  }
  return value;
}

export function loadConfig(env: Env = process.env): GatewayConfig {
  const allowedOrigins = required(env, "CHAT_ALLOWED_ORIGINS")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (allowedOrigins.length === 0) {
    throw new Error("CHAT_ALLOWED_ORIGINS has no origin. See .env.example (Nerinho chat section).");
  }

  const port = Number(env.CHAT_PORT ?? 3001);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`CHAT_PORT is not a valid port: ${env.CHAT_PORT}`);
  }

  return {
    apiBaseUrl: required(env, "API_BASE_URL").replace(/\/+$/, ""),
    agentChatUrl: required(env, "AGENT_CHAT_URL"),
    allowedOrigins,
    port,
    host: env.CHAT_HOST?.trim() || "0.0.0.0",
  };
}
