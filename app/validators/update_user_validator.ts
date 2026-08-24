import vine from '@vinejs/vine'
import { DateTime } from 'luxon'

export const updateUserValidator = vine.compile(
  vine.object({
    name: vine.string().trim().minLength(3).maxLength(100),
    email: vine.string().trim().email().toLowerCase().maxLength(254),
    birth_date: vine
      .date({ formats: ['YYYY-MM-DD'] })
      .before(DateTime.now().minus({ years: 18 }).toISODate()!)
      .nullable()
      .optional(),
    password: vine.string().minLength(3).maxLength(100).nullable().optional(),
  })
)
