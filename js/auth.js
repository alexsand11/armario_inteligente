// auth.js - Gerenciamento de autenticação e sessões

class AuthManager {
    constructor() {
        this.usuarioLogado = null;
        this.carregarSessao();
    }

    carregarSessao() {
        const usuarioSalvo = localStorage.getItem('usuario_logado');
        if (usuarioSalvo) {
            this.usuarioLogado = JSON.parse(usuarioSalvo);
        }
    }

    salvarSessao() {
        if (this.usuarioLogado) {
            localStorage.setItem('usuario_logado', JSON.stringify(this.usuarioLogado));
        }
    }

    fazerLogin(nome, senha) {
        const db = new Database();
        const usuario = db.getUsuarioPorNome(nome);
        
        if (usuario && usuario.senha === senha) {
            this.usuarioLogado = usuario;
            this.salvarSessao();
            return true;
        }
        return false;
    }

    fazerLogout() {
        this.usuarioLogado = null;
        localStorage.removeItem('usuario_logado');
    }

    estaLogado() {
        return this.usuarioLogado !== null;
    }

    isAdmin() {
        return this.estaLogado() && this.usuarioLogado.tipo === 'admin';
    }

    getUsuarioLogado() {
        return this.usuarioLogado;
    }

    // Verificar permissões para páginas específicas
    verificarAcessoPagina(pagina) {
        if (!this.estaLogado()) {
            window.location.href = 'login.html';
            return false;
        }

        // Páginas que requerem admin
        const paginasAdmin = ['admin.html', 'relatorios.html'];
        if (paginasAdmin.includes(pagina) && !this.isAdmin()) {
            window.location.href = 'painel.html';
            return false;
        }

        return true;
    }

    // Atualizar tempo de sessão (opcional - para sessões expiráveis)
    atualizarAtividade() {
        if (this.estaLogado()) {
            localStorage.setItem('ultima_atividade', Date.now().toString());
        }
    }

    // Verificar se sessão expirou (opcional)
    verificarExpiracaoSessao() {
        const ultimaAtividade = localStorage.getItem('ultima_atividade');
        if (ultimaAtividade) {
            const tempoInatividade = Date.now() - parseInt(ultimaAtividade);
            const horasInatividade = tempoInatividade / (1000 * 3600);
            
            // Expirar após 24 horas de inatividade
            if (horasInatividade > 24) {
                this.fazerLogout();
                return true;
            }
        }
        return false;
    }
}

// Instância global do gerenciador de auth
let authManager = null;

function getAuthManager() {
    if (!authManager) {
        authManager = new AuthManager();
    }
    return authManager;
}

// Middleware para verificar autenticação em páginas
function requerAutenticacao() {
    const auth = getAuthManager();
    const paginaAtual = window.location.pathname.split('/').pop();
    
    return auth.verificarAcessoPagina(paginaAtual);
}

// Middleware para verificar se é admin
function requerAdmin() {
    const auth = getAuthManager();
    return auth.isAdmin();
}

// Função de login rápido (Crachá)
function loginAcessoRapido() {
    const auth = getAuthManager();
    return auth.fazerLogin('Crachá', '0000');
}

// Utilitários de autenticação
function getUsuarioLogado() {
    const auth = getAuthManager();
    return auth.getUsuarioLogado();
}

function fazerLogout() {
    const auth = getAuthManager();
    auth.fazerLogout();
    window.location.href = 'index.html';
}

// Inicializar verificação de sessão ao carregar a página
document.addEventListener('DOMContentLoaded', function() {
    const auth = getAuthManager();
    auth.atualizarAtividade();
    
    // Verificar expiração a cada minuto
    setInterval(() => {
        auth.verificarExpiracaoSessao();
    }, 60000);
});