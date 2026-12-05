/**
 * Campanhas e eventos (Fase 6 — P2-4): regras puras de apresentação —
 * contagem regressiva até o fim e rótulo do resultado. O progresso e o
 * resultado oficial vêm do backend (só apoios confirmados somam).
 */

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  ended: boolean;
}

export function campaignStatus(endsAt: string | Date, now: Date = new Date()): "active" | "ended" {
  return new Date(endsAt).getTime() > now.getTime() ? "active" : "ended";
}

export function countdownParts(endsAt: string | Date, now: Date = new Date()): CountdownParts {
  const diffMs = new Date(endsAt).getTime() - now.getTime();
  if (diffMs <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, ended: true };
  const totalSeconds = Math.floor(diffMs / 1000);
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    ended: false,
  };
}

export function countdownLabel(parts: CountdownParts): string {
  if (parts.ended) return "Campanha encerrada";
  if (parts.days > 0) return `${parts.days} ${parts.days === 1 ? "dia" : "dias"} e ${parts.hours}h restantes`;
  if (parts.hours > 0) return `${parts.hours}h ${parts.minutes}min restantes`;
  if (parts.minutes > 0) return `${parts.minutes}min restantes`;
  return `${parts.seconds}s restantes`;
}

export function campaignResultLabel(result: "reached" | "not_reached" | null): string | null {
  if (result === "reached") return "Campanha batida! Meta atingida.";
  if (result === "not_reached") return "Campanha encerrada sem atingir a meta.";
  return null;
}
