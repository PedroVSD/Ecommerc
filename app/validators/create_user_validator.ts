import vine from '@vinejs/vine'
import { DateTime } from 'luxon'

export const createUserValidator = vine.compile(
  vine.object({
    name: vine.string().trim().minLength(3),
    email: vine
      .string()
      .trim()
      .email()
      .toLowerCase()
      .unique(async (db, value) => {
        // Verifica se o email já existe na tabela 'users'
        const user = await db.from('users').where('email', value).first()
        return !user
      }),
    password: vine.string().minLength(3).confirmed(), // Exige 'password_confirmation'
    birth_date: vine
      .date({ formats: ['YYYY-MM-DD'] })
      .before(DateTime.now().minus({ years: 18 }).toISODate()!),
  })
)
