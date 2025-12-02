// app.js - Lógica principal do sistema

class SistemaArmario {
    constructor() {
        this.db = new Database();
        this.usuarioLogado = null;
    }

    // ===== AUTENTICAÇÃO =====
    verificarAutenticacao() {
        const usuarioSalvo = localStorage.getItem('usuario_logado');
        if (!usuarioSalvo) {
            return false;
        }
        
        this.usuarioLogado = JSON.parse(usuarioSalvo);
        return true;
    }

    fazerLogin(nome, senha) {
        const usuario = this.db.getUsuarioPorNome(nome);
        if (usuario && usuario.senha === senha) {
            this.usuarioLogado = usuario;
            localStorage.setItem('usuario_logado', JSON.stringify(usuario));
            return true;
        }
        return false;
    }

    fazerLogout() {
        this.usuarioLogado = null;
        localStorage.removeItem('usuario_logado');
    }

    // ===== FERRAMENTAS =====
    retirarFerramenta(ferramentaId, quantidade) {
        if (!this.usuarioLogado) {
            throw new Error('Usuário não autenticado');
        }

        const ferramenta = this.db.getFerramentaPorId(ferramentaId);
        if (!ferramenta) {
            throw new Error('Ferramenta não encontrada');
        }

        if (ferramenta.quantidade_disponivel < quantidade) {
            throw new Error(`Quantidade indisponível! Disponível: ${ferramenta.quantidade_disponivel}`);
        }

        // Registrar movimentação
        this.db.adicionarMovimentacao({
            usuario_id: this.usuarioLogado.id,
            ferramenta_id: ferramentaId,
            quantidade: quantidade,
            tipo: 'retirada'
        });

        // Atualizar estoque
        this.db.atualizarFerramenta(ferramentaId, {
            quantidade_disponivel: ferramenta.quantidade_disponivel - quantidade
        });

        return true;
    }

    devolverFerramenta(ferramentaId, quantidade) {
        if (!this.usuarioLogado) {
            throw new Error('Usuário não autenticado');
        }

        // Verificar se usuário tem a ferramenta para devolver
        const saldo = this.calcularSaldoUsuarioFerramenta(this.usuarioLogado.id, ferramentaId);
        if (saldo < quantidade) {
            throw new Error(`Você não possui ${quantidade} unidades para devolver!`);
        }

        const ferramenta = this.db.getFerramentaPorId(ferramentaId);

        // Registrar movimentação
        this.db.adicionarMovimentacao({
            usuario_id: this.usuarioLogado.id,
            ferramenta_id: ferramentaId,
            quantidade: quantidade,
            tipo: 'devolucao'
        });

        // Atualizar estoque
        this.db.atualizarFerramenta(ferramentaId, {
            quantidade_disponivel: ferramenta.quantidade_disponivel + quantidade
        });

        return true;
    }

    // ===== RELATÓRIOS =====
    calcularSaldoUsuarioFerramenta(usuarioId, ferramentaId) {
        const movimentacoes = this.db.getMovimentacoes().filter(m => 
            m.usuario_id === usuarioId && m.ferramenta_id === ferramentaId
        );
        
        let saldo = 0;
        movimentacoes.forEach(mov => {
            if (mov.tipo === 'retirada') {
                saldo += mov.quantidade;
            } else {
                saldo -= mov.quantidade;
            }
        });
        
        return saldo;
    }

    getMinhasFerramentas() {
        if (!this.usuarioLogado) return [];
        
        const movimentacoes = this.db.getMovimentacoesPorUsuario(this.usuarioLogado.id);
        const saldoPorFerramenta = {};
        
        movimentacoes.forEach(mov => {
            if (!saldoPorFerramenta[mov.ferramenta_id]) {
                saldoPorFerramenta[mov.ferramenta_id] = 0;
            }
            
            if (mov.tipo === 'retirada') {
                saldoPorFerramenta[mov.ferramenta_id] += mov.quantidade;
            } else {
                saldoPorFerramenta[mov.ferramenta_id] -= mov.quantidade;
            }
        });
        
        // Filtrar apenas ferramentas com saldo positivo
        const ferramentasComSaldo = [];
        Object.keys(saldoPorFerramenta).forEach(ferramentaId => {
            const saldo = saldoPorFerramenta[ferramentaId];
            if (saldo > 0) {
                const ferramenta = this.db.getFerramentaPorId(parseInt(ferramentaId));
                if (ferramenta) {
                    ferramentasComSaldo.push({
                        ...ferramenta,
                        saldo: saldo
                    });
                }
            }
        });
        
        return ferramentasComSaldo;
    }

    getHistoricoUsuario(limite = 10) {
        if (!this.usuarioLogado) return [];
        
        return this.db.getMovimentacoesPorUsuario(this.usuarioLogado.id)
            .sort((a, b) => new Date(b.data_movimentacao) - new Date(a.data_movimentacao))
            .slice(0, limite);
    }

    // ===== ADMIN =====
    cadastrarUsuario(nome, senha, tipo) {
        if (!this.usuarioLogado || this.usuarioLogado.tipo !== 'admin') {
            throw new Error('Acesso negado');
        }

        if (!nome || !senha || !tipo) {
            throw new Error('Todos os campos são obrigatórios');
        }

        if (!/^\d{4}$/.test(senha)) {
            throw new Error('Senha deve ter 4 dígitos');
        }

        // Verificar se usuário já existe
        const usuarioExistente = this.db.getUsuarioPorNome(nome);
        if (usuarioExistente) {
            throw new Error('Já existe um usuário com este nome');
        }

        return this.db.adicionarUsuario({ nome, senha, tipo });
    }

    cadastrarFerramenta(nome, quantidade) {
        if (!this.usuarioLogado || this.usuarioLogado.tipo !== 'admin') {
            throw new Error('Acesso negado');
        }

        if (!nome || !quantidade || quantidade <= 0) {
            throw new Error('Todos os campos são obrigatórios');
        }

        // Verificar se ferramenta já existe
        const ferramentaExistente = this.db.getFerramentas().find(f => 
            f.nome.toLowerCase() === nome.toLowerCase()
        );
        
        if (ferramentaExistente) {
            throw new Error('Já existe uma ferramenta com este nome');
        }

        return this.db.adicionarFerramenta({
            nome,
            quantidade_disponivel: quantidade
        });
    }

    // ===== ESTATÍSTICAS =====
    getEstatisticas() {
        const usuarios = this.db.getUsuarios();
        const ferramentas = this.db.getFerramentas();
        const movimentacoes = this.db.getMovimentacoes();
        
        const retiradas = movimentacoes.filter(m => m.tipo === 'retirada')
            .reduce((sum, m) => sum + m.quantidade, 0);
            
        const devolucoes = movimentacoes.filter(m => m.tipo === 'devolucao')
            .reduce((sum, m) => sum + m.quantidade, 0);
        
        return {
            totalUsuarios: usuarios.length,
            totalFerramentas: ferramentas.length,
            totalMovimentacoes: movimentacoes.length,
            totalRetiradas: retiradas,
            totalDevolucoes: devolucoes,
            saldoUso: retiradas - devolucoes
        };
    }

    // ===== BACKUP =====
    exportarDados() {
        return this.db.exportarDados();
    }

    importarDados(jsonString) {
        return this.db.importarDados(jsonString);
    }
}

// Instância global do sistema
let sistemaArmario = null;

function inicializarSistema() {
    if (!sistemaArmario) {
        sistemaArmario = new SistemaArmario();
    }
    return sistemaArmario;
}

// Funções globais para compatibilidade
function loginRapido() {
    const sistema = inicializarSistema();
    return sistema.fazerLogin('Crachá', '0000');
}

function verificarPermissoesAdmin() {
    const sistema = inicializarSistema();
    if (!sistema.verificarAutenticacao()) {
        window.location.href = 'login.html';
        return false;
    }
    
    if (sistema.usuarioLogado.tipo !== 'admin') {
        return false;
    }
    
    return true;
}