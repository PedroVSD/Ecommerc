import { DateTime } from 'luxon'
import { BaseModel, column } from '@adonisjs/lucid/orm'
import Review from '#models/review'
import { hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'

export default class Product extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare name: string

  @column()
  declare price: number

  @column()
  declare description: string | null

  @column()
  declare image: string | null

  @column()
  declare genre: string | null

  @column({
    // Quando salvar no banco: Converte o Array ['PC', 'PS5'] para String '["PC","PS5"]'
    prepare: (value: string[]) => JSON.stringify(value),

    // Quando ler do banco: Converte a String '["PC","PS5"]' de volta para Array com fallback seguro
    consume: (value: string | null) => {
      if (!value) return []
      try {
        const parsed = JSON.parse(value)
        return Array.isArray(parsed) ? parsed : []
      } catch {
        return []
      }
    },
  })
  declare platform: string[]

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime

  @hasMany(() => Review)
  declare reviews: HasMany<typeof Review>
}
