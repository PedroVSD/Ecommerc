import type { HttpContext } from '@adonisjs/core/http'
import User from '#models/user'
import { createUserValidator } from '#validators/create_user_validator'
import { updateUserValidator } from '#validators/update_user_validator'
import { DateTime } from 'luxon'
import EmailService from '#services/email_service'
import hash from '@adonisjs/core/services/hash'
import app from '@adonisjs/core/services/app'
import { cuid } from '@adonisjs/core/helpers'
import fs from 'node:fs/promises'
import Order from '#models/order'
import CartService from '#services/cart_service'
import db from '@adonisjs/lucid/services/db'

/** Sufixo do e-mail das contas excluídas que foram anonimizadas (ver destroy). */
export const DELETED_EMAIL_DOMAIN = '@conta-excluida.invalid'

/** Apaga um avatar enviado antes (ignora se o arquivo não existir). */
async function removeAvatarFile(avatar: string | null) {
  if (!avatar || avatar.startsWith('http')) return
  try {
    await fs.unlink(app.makePath('public/uploads', avatar))
  } catch {}
}

export default class UsersController {
  async create({ view }: HttpContext) {
    return view.render('pages/Users/create')
  }

  async store({ request, response, session, auth }: HttpContext) {
    const payload = await request.validateUsing(createUserValidator)

    const user = await User.create({
      name: payload.name,
      email: payload.email,
      password: payload.password,
      birthDate: DateTime.fromJSDate(payload.birth_date),
    })

    EmailService.sendWelcomeEmail({ name: user.name, email: user.email }).catch(() => {})

    await auth.use('web').login(user)
    await CartService.mergeGuestCart(session, user.id)
    return response.redirect().toRoute('home')
  }

  async index({ view, request }: HttpContext) {
    const q = String(request.input('q') || '')
      .trim()
      .slice(0, 100)
    let page = Number(request.input('page', 1))
    if (!Number.isFinite(page) || page < 1) page = 1

    const query = User.query().orderBy('created_at', 'desc')
    if (q) {
      const escaped = q.replace(/[%_\\]/g, '\\$&')
      query.where((b) => b.whereLike('name', `%${escaped}%`).orWhereLike('email', `%${escaped}%`))
    }
    const users = await query.paginate(page, 20)

    // Pedidos e total gasto de cada usuário da página
    const ids = users.all().map((u) => u.id)
    const rows = ids.length
      ? await db
          .from('orders')
          .whereIn('user_id', ids)
          .where('status', 'paid')
          .groupBy('user_id')
          .select('user_id')
          .count('* as orders')
          .sum('total_amount as spent')
      : []
    const purchases: Record<number, { orders: number; spent: number }> = {}
    for (const row of rows) {
      purchases[row.user_id] = { orders: Number(row.orders), spent: Number(row.spent) || 0 }
    }

    const since = DateTime.now().minus({ days: 30 }).toSQL({ includeOffset: false })!
    const [total, admins, recent, buyers] = await Promise.all([
      db.from('users').count('* as n').first(),
      db.from('users').where('is_admin', true).count('* as n').first(),
      db.from('users').where('created_at', '>=', since).count('* as n').first(),
      db.from('orders').where('status', 'paid').countDistinct('user_id as n').first(),
    ])
    const stats = {
      total: Number(total?.n ?? 0),
      admins: Number(admins?.n ?? 0),
      recent: Number(recent?.n ?? 0),
      buyers: Number(buyers?.n ?? 0),
    }

    return view.render('pages/Users/list', {
      users,
      q,
      purchases,
      stats,
      deletedDomain: DELETED_EMAIL_DOMAIN,
    })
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

    // Para trocar a própria senha é preciso a senha atual; o admin editando
    // outra conta não sabe a senha dela, então não é exigida.
    const editingOther = currentUser.id !== user.id && currentUser.is_admin
    if (payload.password && payload.password.trim() !== '') {
      if (!editingOther) {
        if (!payload.current_password) {
          session.flash('error', 'Informe a senha atual para trocar a senha.')
          return response.redirect().back()
        }
        const ok = await hash.verify(user.password, payload.current_password)
        if (!ok) {
          session.flash('error', 'Senha atual incorreta.')
          return response.redirect().back()
        }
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
    const avatarFile = request.file('avatar', {
      size: '2mb',
      extnames: ['jpg', 'png', 'jpeg', 'webp'],
    })
    if (avatarFile) {
      if (!avatarFile.isValid) {
        session.flash('error', avatarFile.errors[0]?.message || 'Avatar inválido')
        return response.redirect().back()
      }
      const ext = (avatarFile.extname || 'jpg').toLowerCase()
      const name = `${cuid()}.${ext}`
      await avatarFile.move(app.makePath('public/uploads/avatars'), { name })
      await removeAvatarFile(user.avatar)
      user.avatar = `avatars/${name}`
    }

    try {
      await user.save()
      session.flash('success', 'Perfil atualizado com sucesso.')

      if (auth.user?.is_admin && auth.user.id !== user.id) {
        return response.redirect().toRoute('users.index')
      }

      return response.redirect().toRoute('users.edit', { id: user.id })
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
    const [orders, wishlist, reviews] = await Promise.all([
      db
        .from('orders')
        .where('user_id', user.id)
        .where('status', 'paid')
        .count('* as n')
        .sum('total_amount as spent')
        .first(),
      db.from('wishlists').where('user_id', user.id).count('* as n').first(),
      db.from('reviews').where('user_id', user.id).count('* as n').first(),
    ])
    const summary = {
      orders: Number(orders?.n ?? 0),
      spent: Number(orders?.spent) || 0,
      wishlist: Number(wishlist?.n ?? 0),
      reviews: Number(reviews?.n ?? 0),
    }

    return view.render('pages/Users/edit', { user, summary, isSelf: currentUser.id === user.id })
  }

  async destroy({ params, response, session, auth }: HttpContext) {
    const user = await User.findOrFail(params.id)
    const currentUser = auth.user!

    if (currentUser.id !== user.id && !currentUser.is_admin) {
      session.flash('error', 'Você não tem permissão para excluir este usuário.')
      return response.redirect().back()
    }

    try {
      const hasOrders = await Order.query().where('user_id', user.id).first()
      const avatar = user.avatar

      if (hasOrders) {
        // Quem já comprou não é apagado de vez, senão os pedidos somem junto
        // (o banco apaga em cascata). Os dados pessoais são removidos e a
        // conta deixa de ser acessível.
        user.merge({
          name: 'Conta excluída',
          email: `excluido-${user.id}-${cuid()}${DELETED_EMAIL_DOMAIN}`,
          password: cuid() + cuid(),
          birthDate: null,
          phone: null,
          address: null,
          city: null,
          bio: null,
          avatar: null,
          is_admin: false,
        })
        await user.save()
      } else {
        await user.delete()
      }
      await removeAvatarFile(avatar)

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
