// js/firebase/firebase-auth.js
class FirebaseAuthSystem {
    constructor() {
        this.auth = firebase.auth();
        this.db = firebase.database();
    }
    
    async login(email, senha) {
        try {
            const userCredential = await this.auth.signInWithEmailAndPassword(email, senha);
            
            // Verifica se é admin
            const snapshot = await this.db.ref('UsuariosWeb/' + userCredential.user.uid).once('value');
            const userData = snapshot.val();
            
            if (!userData || userData.tipo !== 'admin') {
                await this.auth.signOut();
                throw new Error('Acesso permitido apenas para administradores');
            }
            
            return {
                success: true,
                user: { ...userCredential.user, ...userData }
            };
            
        } catch (error) {
            return {
                success: false,
                error: this.tratarErroAuth(error)
            };
        }
    }
    
    async criarAdminPadrao() {
        const email = "admin@armario.com";
        const senha = "1234";
        
        try {
            // Tenta criar o usuário
            const userCredential = await this.auth.createUserWithEmailAndPassword(email, senha);
            
            // Salva dados no banco
            await this.db.ref('UsuariosWeb/' + userCredential.user.uid).set({
                nome: "Administrador",
                email: email,
                tipo: "admin",
                criadoEm: Date.now(),
                status: "ativo"
            });
            
            console.log("✅ Admin padrão criado com sucesso!");
            return true;
            
        } catch (error) {
            // Se o usuário já existe, está tudo bem
            if (error.code === 'auth/email-already-in-use') {
                console.log("⚠️ Admin já existe");
                return true;
            }
            
            console.error("❌ Erro ao criar admin:", error);
            return false;
        }
    }
    
    tratarErroAuth(error) {
        const erros = {
            'auth/invalid-email': 'Email inválido',
            'auth/user-disabled': 'Usuário desabilitado',
            'auth/user-not-found': 'Usuário não encontrado',
            'auth/wrong-password': 'Senha incorreta',
            'auth/email-already-in-use': 'Email já está em uso',
            'auth/weak-password': 'Senha muito fraca',
            'auth/operation-not-allowed': 'Operação não permitida'
        };
        
        return erros[error.code] || error.message;
    }
}

// Cria instância global
window.FirebaseAuthSystem = new FirebaseAuthSystem();