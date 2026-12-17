import { test } from '@japa/runner'
import LoginThrottle from '#services/login_throttle'

test.group('LoginThrottle', () => {
  test('bloqueia depois de 5 falhas e libera após sucesso', ({ assert }) => {
    const ip = '10.0.0.1'
    const email = 'Alguem@Teste.com'

    for (let i = 0; i < 4; i++) LoginThrottle.fail(ip, email)
    assert.equal(LoginThrottle.blockedFor(ip, email), 0)

    LoginThrottle.fail(ip, 'alguem@teste.com ')
    assert.isAbove(LoginThrottle.blockedFor(ip, email), 0)
    assert.equal(LoginThrottle.blockedFor('10.0.0.2', email), 0)

    LoginThrottle.reset(ip, email)
    assert.equal(LoginThrottle.blockedFor(ip, email), 0)
  })
})
