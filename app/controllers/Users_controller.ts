import type { HttpContext } from '@adonisjs/core/http'
import User from '#models/user'

export default class UsersController {
  async create({ view }: HttpContext) {
    return view.render('pages/Users/create')
  }

  async store({ request, response, session }: HttpContext) {
    const data = request.only(['name', 'email', 'password', 'birth_date'])
    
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
    const data = request.only(['name', 'email', 'birth_date'])

    if (!data.birth_date) {
      data.birth_date = null
    }

    user.merge(data)

    const newPassword = request.input('password')
    if (newPassword && newPassword.trim() !== '') {
      user.password = newPassword
    }
    
    try {
      await user.save()
      session.flash('success', 'User updated successfully')
      return response.redirect().toRoute('users.index')
    } catch (error) {
      session.flash('error', 'Failed to update user')
      return response.redirect().back()
    }
  }

  async edit({ params, view }: HttpContext) {
    const user = await User.findOrFail(params.id)
    return view.render('pages/Users/edit', { user })
  }

  async destroy({ params, response }: HttpContext) {
    const user = await User.findOrFail(params.id)
    await user.delete()
    return response.redirect().toRoute('users.index')
  }
}