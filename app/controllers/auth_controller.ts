import type { HttpContext } from '@adonisjs/core/http'
//import hash from '@adonisjs/core/services/hash'
import User from '#models/user'
import { loginValidator } from '#validators/login'

export default class AuthController {

    async showLogin({ view }: HttpContext) {
        return view.render('pages/Users/login.edge')
        
    }
    
    async login({ request, auth, response, session }: HttpContext) {
        // Validate request and extract credentials
        const { email, password } = await request.validateUsing(loginValidator)

        try {
            //Tenta verificar as credenciais
            const user = await User.verifyCredentials(email, password)

            //SE DER CERTO: Loga e redireciona
            await auth.use('web').login(user)
            return response.redirect().toRoute('home')

        } catch (error) {
            //SE DER ERRADO: Volta para a página anterior
            session.flash('error', 'E-mail ou senha inválidos.')
            return response.redirect().back() // <-- FOI ISSO QUE ACONTECEU
        }
    }

    async logout({ auth, response }: HttpContext) {
        await auth.use('web').logout()
        return response.redirect().toRoute('auth.showLogin')
    }
}