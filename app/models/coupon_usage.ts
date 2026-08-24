import { DateTime } from 'luxon'
import { BaseModel, column, belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Coupon from '#models/coupon'
import User from '#models/user'

export default class CouponUsage extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare couponId: number

  @column()
  declare userId: number

  @column()
  declare orderId: number | null

  @belongsTo(() => Coupon)
  declare coupon: BelongsTo<typeof Coupon>

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime
}
