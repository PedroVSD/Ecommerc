// app/validators/product_validator.ts

import vine from '@vinejs/vine'

export const productValidator = vine.compile(
  vine.object({
    name: vine.string().trim().minLength(3),
    price: vine.number().positive(),
    platform: vine.string(),
    description: vine.string().trim().optional(),
  })
)