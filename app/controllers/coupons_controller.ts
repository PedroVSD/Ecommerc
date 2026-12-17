import type { HttpContext } from '@adonisjs/core/http'
import Coupon from '#models/coupon'
import vine from '@vinejs/vine'
import { DateTime } from 'luxon'

const couponValidator = vine.compile(
  vine.object({
    code: vine.string().trim().minLength(3).maxLength(20).toUpperCase(),
    discount_type: vine.enum(['percent', 'fixed']),
    discount_value: vine.number().positive(),
    min_purchase: vine.number().min(0).optional(),
    max_uses: vine.number().positive().optional(),
    expires_at: vine.date().optional(),
    is_active: vine.boolean().optional(),
  })
)

export default class CouponsController {
  async index({ view }: HttpContext) {
    const coupons = await Coupon.query().orderBy('created_at', 'desc')
    return view.render('pages/coupons/list', { coupons })
  }

  async create({ view }: HttpContext) {
    return view.render('pages/coupons/create')
  }

  async store({ request, response, session }: HttpContext) {
    const payload = await request.validateUsing(couponValidator)

    if (payload.discount_type === 'percent' && payload.discount_value > 100) {
      session.flash('error', 'Desconto percentual não pode passar de 100%.')
      return response.redirect().back()
    }

    const exists = await Coupon.findBy('code', payload.code)
    if (exists) {
      session.flash('error', 'Código já existe.')
      return response.redirect().back()
    }

    await Coupon.create({
      code: payload.code,
      discountType: payload.discount_type,
      discountValue: payload.discount_value,
      minPurchase: payload.min_purchase ?? 0,
      maxUses: payload.max_uses ?? null,
      expiresAt: payload.expires_at ? DateTime.fromJSDate(payload.expires_at) : null,
      isActive: payload.is_active ?? true,
    })

    session.flash('success', `Cupom ${payload.code} criado!`)
    return response.redirect().toRoute('coupons.index')
  }

  async destroy({ params, response, session }: HttpContext) {
    const coupon = await Coupon.findOrFail(params.id)
    await coupon.delete()
    session.flash('success', 'Cupom removido.')
    return response.redirect().back()
  }

  // API para validar e aplicar no carrinho
  async apply({ request, response, session, auth }: HttpContext) {
    const code = String(request.input('code') || '')
      .trim()
      .toUpperCase()
    if (!code) {
      session.flash('error', 'Informe o código do cupom.')
      return response.redirect().back()
    }

    const coupon = await Coupon.findBy('code', code)
    if (!coupon || !coupon.isUsable()) {
      session.flash('error', 'Cupom inválido, expirado ou esgotado.')
      return response.redirect().back()
    }

    // Verifica se usuário já usou (regra 1 uso por usuário)
    if (auth.user) {
      if (await coupon.wasUsedBy(auth.user.id)) {
        session.flash('error', 'Você já usou este cupom.')
        return response.redirect().back()
      }
    }

    session.put('applied_coupon', { id: coupon.id, code: coupon.code })
    session.flash('success', `Cupom ${coupon.code} aplicado!`)
    return response.redirect().back()
  }

  async remove({ session, response }: HttpContext) {
    session.forget('applied_coupon')
    session.flash('success', 'Cupom removido.')
    return response.redirect().back()
  }
}
