import vine from '@vinejs/vine'

export const createUserValiator = vine.compile(
    vine.object({
        email: vine.string().email(),
        name: vine.string().minLength(5).maxLength(50).trim(),
        password: vine.string().minLength(8).maxLength(50),
        date: vine.date({formats: ['DD/MM/YYYY', 'YYYY-MM-DD']})
    })
)