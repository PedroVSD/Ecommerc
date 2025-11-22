import { BaseSeeder } from '@adonisjs/lucid/seeders'
import User from '#models/user'
import { DateTime } from 'luxon'

export default class extends BaseSeeder {
  async run() {
    await User.updateOrCreate(
      { email: 'admin@email.com' }, 
      {
        name: 'Administrador Ainda',
        email: 'admin@email.com',
        password: 'ademir', 
        birthDate: DateTime.fromISO('2000-01-01'),
        is_admin: true
      }
    )
  }
}