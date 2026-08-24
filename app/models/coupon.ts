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

  calculateDiscount(subtotal: number): number {
    if (subtotal < (this.minPurchase || 0)) return 0
    if (this.discountType === 'percent') {
      return Math.round((subtotal * this.discountValue) / 100 * 100) / 100
    }
    return Math.min(this.discountValue, subtotal)
  }
}
