// app/validators/product_validator.ts

import vine from '@vinejs/vine'

export const productValidator = vine.compile(
  vine.object({
    name: vine.string().trim().minLength(3),
    price: vine.number().positive(),
    platform: vine.array(
      vine.string().in(['PC', 'Playstation 5', 'Xbox Series X/S', 'Nintendo Switch'])
    ),
    description: vine.string().trim().optional(),
  })
)