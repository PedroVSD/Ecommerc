import { DateTime } from 'luxon'
import { BaseModel, column, hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import CouponUsage from '#models/coupon_usage'

export default class Coupon extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare code: string

  @column()
  declare discountType: 'percent' | 'fixed'

  @column()
  declare discountValue: number

  @column()
  declare minPurchase: number | null

  @column()
  declare maxUses: number | null

  @column()
  declare usedCount: number

  @column.dateTime()
  declare expiresAt: DateTime | null

  @column()
  declare isActive: boolean

  @hasMany(() => CouponUsage)
  declare usages: HasMany<typeof CouponUsage>

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime

  isExpired(): boolean {
    if (!this.expiresAt) return false
    return DateTime.now() > this.expiresAt
  }

  isUsable(): boolean {
    if (!this.isActive) return false
    if (this.isExpired()) return false
    if (this.maxUses !== null && this.usedCount >= this.maxUses) return false
    return true
  }

  /** Valor do desconto em reais; nunca passa do subtotal. */
  calculateDiscount(subtotal: number): number {
    if (subtotal <= 0 || subtotal < (this.minPurchase || 0)) return 0
    const discount =
      this.discountType === 'percent'
        ? Math.round(((subtotal * Math.min(this.discountValue, 100)) / 100) * 100) / 100
        : this.discountValue
    return Math.min(discount, subtotal)
  }

  /** Regra da loja: cada usuário pode usar um cupom só uma vez. */
  async wasUsedBy(userId: number): Promise<boolean> {
    const usage = await CouponUsage.query()
      .where('coupon_id', this.id)
      .where('user_id', userId)
      .first()
    return !!usage
  }
}
