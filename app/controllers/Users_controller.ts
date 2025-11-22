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

  async update({ request, response, params, session, auth }: HttpContext) {
    const user = await User.findOrFail(params.id)

    const currentUser = auth.user!

    // 3. BLOQUEIO DE SEGURANÇA (A parte que faltava)
    // Se o usuário logado NÃO for o dono da conta E NÃO for Admin...
    if (currentUser.id !== user.id && !currentUser.is_admin) {
      session.flash('error', 'Você não tem permissão para editar este perfil.')
      return response.redirect().back() // Ou para a home
    }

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
      session.flash('success', 'Usuário atualizado com sucesso')

      if (auth.user?.is_admin && auth.user.id !== user.id) {
         return response.redirect().toRoute('users.index')
      }

      return response.redirect().toRoute('home')

    } catch (error) {
      session.flash('error', 'Failed to update user')
      return response.redirect().back()
    }
  }

  async edit({ params, view, auth, session, response }: HttpContext) {
    const user = await User.findOrFail(params.id)

    const currentUser = auth.user!

    // Mesma validação: Só mostra o formulário se for dono ou admin
    if (currentUser.id !== user.id && !currentUser.is_admin) {
        session.flash('error', 'Você não tem permissão para ver este perfil.')
        return response.redirect().toRoute('home')
    }
    return view.render('pages/Users/edit', { user })
  }

  async destroy({ params, response }: HttpContext) {
    const user = await User.findOrFail(params.id)
    await user.delete()
    return response.redirect().toRoute('users.index')
  }
}