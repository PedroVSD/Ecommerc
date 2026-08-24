import type { HttpContext } from '@adonisjs/core/http'
//import hash from '@adonisjs/core/services/hash'
import User from '#models/user'
import { loginValidator } from '#validators/login'

export default class AuthController {

    async showLogin({ view }: HttpContext) {
        return view.render('pages/Users/login.edge')
        
    }
    
    async login({ request, auth, response, session }: HttpContext) {
        // Validaos requests e extrai as credenciais
        const { email, password } = await request.validateUsing(loginValidator)

        try {
            //Tenta verificar as credenciais
            const user = await User.verifyCredentials(email, password)

            // Mitigação de session fixation: regenera ID da sessão antes do login
            // @ts-ignore - regenerate pode não estar tipado em algumas versões
            if (typeof (session as any).regenerate === 'function') {
              await (session as any).regenerate()
            }

            //Loga e redireciona se der certo
            await auth.use('web').login(user)
            return response.redirect().toRoute('home')

        } catch (error) {
            //Se não for, volta para a página inicial
            session.flash('error', 'E-mail ou senha inválidos.')
            return response.redirect().back()
        }
    }

    async logout({ auth, response }: HttpContext) {
        await auth.use('web').logout()
        return response.redirect().toRoute('auth.showLogin')
    }
}