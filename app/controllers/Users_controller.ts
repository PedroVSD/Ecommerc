import type { HttpContext } from '@adonisjs/core/http'

import User from '#models/user'

import { createUserValiator } from '#validators/post'

export default class UsersController {
    public async create({view}: HttpContext){
        return view.render('pages/Users/criarconta.edge')
    }

    public async store({ request, response }: HttpContext) {
        const payload = await request.validateUsing(createUserValiator)
        // Verificação da senha
        if (payload.password !== request.input('password_confirmation')) {
            return response.badRequest('As senhas não conferem.')
        }
        const user = await User.create({
            email: payload.email,
            fullName: payload.name,
            password: payload.password,
            createdAt: DateTime.fromJSDate(payload.date) // Se quiser salvar a data de nascimento, ajuste o model
        })
        return response.redirect('/login')
    }
}