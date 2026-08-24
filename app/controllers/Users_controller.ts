import type { HttpContext } from '@adonisjs/core/http'
import User from '#models/user'
import { createUserValidator } from '#validators/create_user_validator'
import { updateUserValidator } from '#validators/update_user_validator'
import { DateTime } from 'luxon'
import EmailService from '#services/email_service'
import hash from '@adonisjs/core/services/hash'
import app from '@adonisjs/core/services/app'
import { cuid } from '@adonisjs/core/helpers'

export default class UsersController {
  async create({ view }: HttpContext) {
    return view.render('pages/Users/create')
  }

  async store({ request, response, session, auth }: HttpContext) {
    const payload = await request.validateUsing(createUserValidator)

    let user: User | null = null
    try {
      user = await User.create({
        name: payload.name,
        email: payload.email,
        password: payload.password,
        birthDate: DateTime.fromJSDate(payload.birth_date),
      })
    } catch (error) {
      console.log('[UsersController.store] User.create error', error)
      session.flash('error', 'Erro ao criar conta. Verifique os dados.')
      return response.redirect().back()
    }

    // Tenta login automático (não falha o cadastro se falhar)
    try {
      console.log('[UsersController.store] Tentando auto-login para', user!.email, 'id', user!.id)
      await auth.use('web').login(user!)
      console.log('[UsersController.store] Auto-login OK, isAuthenticated', auth.isAuthenticated, 'user', auth.user?.email)
      session.flash('success', `Bem-vindo, ${user!.name}! Conta criada com sucesso.`)
    } catch (loginError) {
      console.log('[UsersController.store] Auto-login failed', loginError)
      session.flash('success', 'Conta criada! Faça login para continuar.')
      return response.redirect().toRoute('auth.showLogin')
    }

    // Email assíncrono (não bloqueia)
    EmailService.sendWelcomeEmail({ name: user!.name, email: user!.email }).catch((e) =>
      console.warn('[UsersController] Email falhou', e)
    )

    console.log('[UsersController.store] Redirecionando para home, session', session)
    return response.redirect().toRoute('home')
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

    // Se vai trocar senha, exige senha atual
    if (payload.password && payload.password.trim() !== '') {
      if (!payload.current_password) {
        session.flash('error', 'Informe a senha atual para trocar a senha.')
        return response.redirect().back()
      }
      const ok = await hash.verify(user.password, payload.current_password)
      if (!ok) {
        session.flash('error', 'Senha atual incorreta.')
        return response.redirect().back()
      }
      user.password = payload.password
    }

    user.name = payload.name
    user.email = payload.email
    user.phone = payload.phone ?? null
    user.address = payload.address ?? null
    user.city = payload.city ?? null
    user.bio = payload.bio ?? null

    if (payload.birth_date) {
      user.birthDate = DateTime.fromJSDate(payload.birth_date)
    } else if (payload.birth_date === null) {
      user.birthDate = null
    }

    // Avatar upload
    const avatarFile = request.file('avatar', { size: '2mb', extnames: ['jpg', 'png', 'jpeg', 'webp'] })
    if (avatarFile) {
      if (!avatarFile.isValid) {
        session.flash('error', avatarFile.errors[0]?.message || 'Avatar inválido')
        return response.redirect().back()
      }
      const ext = (avatarFile.extname || 'jpg').toLowerCase()
      const name = `${cuid()}.${ext}`
      await avatarFile.move(app.makePath('public/uploads/avatars'), { name })
      user.avatar = `avatars/${name}`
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