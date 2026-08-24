import type { HttpContext } from '@adonisjs/core/http'
import User from '#models/user'
import { createUserValidator } from '#validators/create_user_validator'
import { updateUserValidator } from '#validators/update_user_validator'
import { DateTime } from 'luxon'

export default class UsersController {
  async create({ view }: HttpContext) {
    return view.render('pages/Users/create')
  }

  async store({ request, response, session }: HttpContext) {
    const payload = await request.validateUsing(createUserValidator)
    
    try {
      await User.create({
        name: payload.name,
        email: payload.email,
        password: payload.password,
        birthDate: DateTime.fromJSDate(payload.birth_date)
      })
      
      session.flash('success', 'Conta criada com sucesso!')
      return response.redirect().toRoute('auth.showLogin')

    } catch (error) {
      console.log(error)
      session.flash('error', 'Erro ao criar conta. Tente novamente.')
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

    if (currentUser.id !== user.id && !currentUser.is_admin) {
      session.flash('error', 'Você não tem permissão para editar este perfil.')
      return response.redirect().back()
    }

    const payload = await request.validateUsing(updateUserValidator)

    // Verifica email único ignorando o próprio usuário
    const emailExists = await User.query()
      .where('email', payload.email)
      .whereNot('id', user.id)
      .first()
    if (emailExists) {
      session.flash('error', 'Este e-mail já está em uso.')
      return response.redirect().back()
    }

    user.name = payload.name
    user.email = payload.email

    if (payload.birth_date) {
      user.birthDate = DateTime.fromJSDate(payload.birth_date)
    } else if (payload.birth_date === null) {
      user.birthDate = null
    }

    if (payload.password && payload.password.trim() !== '') {
      user.password = payload.password
    }

    try {
      await user.save()
      session.flash('success', 'Usuário atualizado com sucesso')

      if (auth.user?.is_admin && auth.user.id !== user.id) {
        return response.redirect().toRoute('users.index')
      }

      return response.redirect().toRoute('home')
    } catch (error) {
      session.flash('error', 'Falha ao atualizar usuário.')
      return response.redirect().back()
    }
  }

  async edit({ params, view, auth, session, response }: HttpContext) {
    const user = await User.findOrFail(params.id)

    const currentUser = auth.user!

    if (currentUser.id !== user.id && !currentUser.is_admin) {
        session.flash('error', 'Você não tem permissão para ver este perfil.')
        return response.redirect().toRoute('home')
    }
    return view.render('pages/Users/edit', { user })
  }

  async destroy({ params, response, session, auth }: HttpContext) {
    const user = await User.findOrFail(params.id)
    const currentUser = auth.user!

    if (currentUser.id !== user.id && !currentUser.is_admin) {
      session.flash('error', 'Você não tem permissão para excluir este usuário.')
      return response.redirect().back()
    }

    try {
      await user.delete()

      if (currentUser.id === user.id) {
        await auth.use('web').logout()
        session.flash('success', 'Sua conta foi excluída. Sentiremos sua falta!')
        return response.redirect().toRoute('home')
      }

      session.flash('success', 'Usuário excluído com sucesso.')
      return response.redirect().toRoute('users.index')

      } catch (error) {
        session.flash('error', 'Erro ao excluir usuário.')
        return response.redirect().back()
      }
    }
  }