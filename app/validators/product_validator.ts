// app/validators/product_validator.ts

import vine from '@vinejs/vine'

export const productValidator = vine.compile(
  vine.object({
    name: vine.string().trim().minLength(3).maxLength(150),
    price: vine.number().positive(),
    platform: vine
      .array(vine.string().in(['PC', 'Playstation 5', 'Xbox Series X/S', 'Nintendo Switch']))
      .minLength(1)
      .maxLength(4),
    description: vine.string().trim().maxLength(2000).optional(),
    genre: vine.string().trim().maxLength(50).nullable().optional(),
  })
)

export const reviewValidator = vine.compile(
  vine.object({
    rating: vine.number().range([1, 5]),
    comment: vine.string().trim().maxLength(1000).nullable().optional(),
  })
)
