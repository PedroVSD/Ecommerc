import type { HttpContext } from '@adonisjs/core/http'
import User from '#models/user'

export default class UsersController {
  async create({ view }: HttpContext) {
    return view.render('pages/Users/create')
  }

  async store({ request, response, session }: HttpContext) {
    const data = request.only(['name', 'email', 'password'])
    
    // Basic validation (expand as needed)
    if (!data.name || !data.email || !data.password) {
      session.flash('error', 'All fields are required')
      return response.redirect().back()
    }

    try {
      await User.create(data)
      session.flash('success', 'User created successfully')
      return response.redirect('/login')
    } catch (error) {
      session.flash('error', 'Failed to create user')
      return response.redirect().back()
    }
  }

  async index({ view }: HttpContext) {
    const users = await User.all()
    return view.render('pages/Users/list', { users })
  }

  async update({ request, response, params, session }: HttpContext) {
    const user = await User.findOrFail(params.id)
    const data = request.only(['name', 'email', 'password'])
    
    try {
      user.merge(data)
      await user.save()
      session.flash('success', 'User updated successfully')
      return response.redirect('/contas')
    } catch (error) {
      session.flash('error', 'Failed to update user')
      return response.redirect().back()
    }
  }
}