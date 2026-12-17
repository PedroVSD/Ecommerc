import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import Coupon from '#models/coupon'

function makeCoupon(attrs: Partial<Coupon>) {
  const coupon = new Coupon()
  coupon.merge({
    code: 'TESTE',
    discountType: 'percent',
    discountValue: 10,
    minPurchase: 0,
    maxUses: null,
    usedCount: 0,
    expiresAt: null,
    isActive: true,
    ...attrs,
  })
  return coupon
}

test.group('Coupon.calculateDiscount', () => {
  test('percentual sobre o subtotal', ({ assert }) => {
    assert.equal(makeCoupon({ discountValue: 10 }).calculateDiscount(200), 20)
  })

  test('percentual acima de 100% nunca passa do subtotal', ({ assert }) => {
    assert.equal(makeCoupon({ discountValue: 150 }).calculateDiscount(80), 80)
  })

  test('valor fixo limitado ao subtotal', ({ assert }) => {
    const coupon = makeCoupon({ discountType: 'fixed', discountValue: 50 })
    assert.equal(coupon.calculateDiscount(200), 50)
    assert.equal(coupon.calculateDiscount(30), 30)
  })

  test('sem desconto abaixo da compra mínima', ({ assert }) => {
    assert.equal(makeCoupon({ minPurchase: 100 }).calculateDiscount(99.9), 0)
  })
})

test.group('Coupon.isUsable', () => {
  test('inativo, expirado ou esgotado não pode ser usado', ({ assert }) => {
    assert.isTrue(makeCoupon({}).isUsable())
    assert.isFalse(makeCoupon({ isActive: false }).isUsable())
    assert.isFalse(makeCoupon({ expiresAt: DateTime.now().minus({ days: 1 }) }).isUsable())
    assert.isFalse(makeCoupon({ maxUses: 3, usedCount: 3 }).isUsable())
  })
})
