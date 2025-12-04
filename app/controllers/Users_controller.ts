import type { HttpContext } from '@adonisjs/core/http'
import User from '#models/user'
import { createUserValidator } from '#validators/create_user_validator'
import { DateTime } from 'luxon'

export default class UsersController {
  async create({ view }: HttpContext) {
    return view.render('pages/Users/create')
  }

  async store({ request, response, session }: HttpContext) {
    const payload = await request.validateUsing(createUserValidator)
    
    try {
      // CORREÇÃO AQUI:
      // O 'payload.birth_date' vem como JS Date. O Model espera Luxon DateTime.
      // Além disso, mapeamos 'birth_date' (do form) para 'birthDate' (do model).
      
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

  async destroy({ params, response, session, auth }: HttpContext) {
    const user = await User.findOrFail(params.id)
    // 2. Pega quem está fazendo a ação
    const currentUser = auth.user!

    // 3. VERIFICAÇÃO DE SEGURANÇA
    // Se não for o dono da conta E não for Admin -> BLOQUEIA
    if (currentUser.id !== user.id && !currentUser.is_admin) {
      session.flash('error', 'Você não tem permissão para excluir este usuário.')
      return response.redirect().back()
    }

    try {
      // 4. Deleta o usuário
      await user.delete()

      // 5. LÓGICA DE REDIRECIONAMENTO
      
      // Cenário A: Usuário excluiu a própria conta
      if (currentUser.id === user.id) {
        await auth.use('web').logout() // Desloga para matar a sessão
        session.flash('success', 'Sua conta foi excluída. Sentiremos sua falta!')
        return response.redirect().toRoute('home')
      }

      // Cenário B: Admin excluiu outra pessoa
      session.flash('success', 'Usuário excluído com sucesso.')
      return response.redirect().toRoute('users.index')

      } catch (error) {
        session.flash('error', 'Erro ao excluir usuário.')
        return response.redirect().back()
      }
    }
  }