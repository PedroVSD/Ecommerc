/**
 * Limite simples de tentativas de login, em memória.
 * Bloqueia por 15 minutos após 5 falhas para o mesmo IP + e-mail.
 *
 * Fica em memória do processo: zera ao reiniciar o servidor e não é
 * compartilhado entre instâncias. Suficiente para um servidor único.
 */
const MAX_ATTEMPTS = 5
const WINDOW_MS = 15 * 60 * 1000

type Entry = { count: number; resetAt: number }
const attempts = new Map<string, Entry>()

function keyFor(ip: string, email: string) {
  return `${ip}|${email.trim().toLowerCase()}`
}

function current(key: string): Entry | null {
  const entry = attempts.get(key)
  if (!entry) return null
  if (entry.resetAt <= Date.now()) {
    attempts.delete(key)
    return null
  }
  return entry
}

export default class LoginThrottle {
  /** Minutos restantes de bloqueio, ou 0 se pode tentar. */
  static blockedFor(ip: string, email: string): number {
    const entry = current(keyFor(ip, email))
    if (!entry || entry.count < MAX_ATTEMPTS) return 0
    return Math.ceil((entry.resetAt - Date.now()) / 60000)
  }

  static fail(ip: string, email: string) {
    const key = keyFor(ip, email)
    const entry = current(key)
    if (entry) entry.count += 1
    else attempts.set(key, { count: 1, resetAt: Date.now() + WINDOW_MS })

    // Evita que o mapa cresça sem limite
    if (attempts.size > 10_000) {
      for (const [k] of attempts) {
        if (!current(k)) attempts.delete(k)
      }
    }
  }

  static reset(ip: string, email: string) {
    attempts.delete(keyFor(ip, email))
  }
}
