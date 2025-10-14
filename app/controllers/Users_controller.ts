import type { HttpContext } from '@adonisjs/core/http'

import User from '#models/user'

import { createUserValiator } from '#validators/post'

export default class UsersController {
    public async create({view}: HttpContext){
        return view.render('Users/criarconta.edge')
    }
}