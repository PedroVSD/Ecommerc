import Stripe from 'stripe'
import env from '#start/env'

let client: Stripe | null = null

/**
 * Retorna o cliente do Stripe (criado uma única vez).
 * Lança erro se a chave não estiver configurada no .env.
 */
export function getStripe(): Stripe {
  if (client) return client

  const key = env.get('STRIPE_SECRET_KEY')
  if (!key) {
    throw new Error('STRIPE_SECRET_KEY não configurada no .env')
  }

  client = new Stripe(key)
  return client
}

/** Valor mínimo que o Stripe aceita cobrar em BRL (R$ 0,50), em centavos. */
export const STRIPE_MIN_CHARGE_CENTS = 50
