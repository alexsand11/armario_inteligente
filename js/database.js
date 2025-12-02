class Database {
    constructor() {
        this.init();
    }

    init() {
        // Inicializar dados padrão se não existirem
        if (!localStorage.getItem('sistema_armario_inicializado')) {
            this.inicializarDadosPadrao();
        }
    }

    inicializarDadosPadrao() {
        const dadosPadrao = {
            usuarios: [
                {
                    id: 1,
                    nome: 'Admin',
                    senha: '1234', // Senha em texto puro para simplicidade
                    tipo: 'admin',
                    criadoEm: new Date().toISOString()
                },
                {
                    id: 2,
                    nome: 'Crachá',
                    senha: '0000',
                    tipo: 'usuario',
                    criadoEm: new Date().toISOString()
                }
            ],
            ferramentas: [
                { id: 1, nome: 'Micrômetro', quantidade_disponivel: 5, criadoEm: new Date().toISOString() },
                { id: 2, nome: 'Paquímetro', quantidade_disponivel: 5, criadoEm: new Date().toISOString() },
                { id: 3, nome: 'Paquímetro Digital', quantidade_disponivel: 5, criadoEm: new Date().toISOString() },
                { id: 4, nome: 'Tacômetro', quantidade_disponivel: 5, criadoEm: new Date().toISOString() }
            ],
            movimentacoes: [],
            config: {
                ultimo_backup: null,
                contador_operacoes: 0
            }
        };

        this.salvarTodosDados(dadosPadrao);
        localStorage.setItem('sistema_armario_inicializado', 'true');
    }

    // ===== USUÁRIOS =====
    getUsuarios() {
        return this.getDados().usuarios || [];
    }

    getUsuarioPorId(id) {
        return this.getUsuarios().find(u => u.id === id);
    }

    getUsuarioPorNome(nome) {
        return this.getUsuarios().find(u => u.nome.toLowerCase() === nome.toLowerCase());
    }

    adicionarUsuario(usuario) {
        const dados = this.getDados();
        usuario.id = this.gerarNovoId(dados.usuarios);
        usuario.criadoEm = new Date().toISOString();
        dados.usuarios.push(usuario);
        this.salvarTodosDados(dados);
        this.registrarOperacao();
        return usuario;
    }

    // ===== FERRAMENTAS =====
    getFerramentas() {
        return this.getDados().ferramentas || [];
    }

    getFerramentaPorId(id) {
        return this.getFerramentas().find(f => f.id === id);
    }

    adicionarFerramenta(ferramenta) {
        const dados = this.getDados();
        ferramenta.id = this.gerarNovoId(dados.ferramentas);
        ferramenta.criadoEm = new Date().toISOString();
        dados.ferramentas.push(ferramenta);
        this.salvarTodosDados(dados);
        this.registrarOperacao();
        return ferramenta;
    }

    atualizarFerramenta(id, updates) {
        const dados = this.getDados();
        const index = dados.ferramentas.findIndex(f => f.id === id);
        if (index !== -1) {
            dados.ferramentas[index] = { ...dados.ferramentas[index], ...updates };
            this.salvarTodosDados(dados);
            this.registrarOperacao();
            return true;
        }
        return false;
    }

    // ===== MOVIMENTAÇÕES =====
    getMovimentacoes() {
        return this.getDados().movimentacoes || [];
    }

    getMovimentacoesPorUsuario(usuarioId) {
        return this.getMovimentacoes().filter(m => m.usuario_id === usuarioId);
    }

    getMovimentacoesPorFerramenta(ferramentaId) {
        return this.getMovimentacoes().filter(m => m.ferramenta_id === ferramentaId);
    }

    adicionarMovimentacao(movimentacao) {
        const dados = this.getDados();
        movimentacao.id = this.gerarNovoId(dados.movimentacoes);
        movimentacao.data_movimentacao = new Date().toISOString();
        movimentacao.criadoEm = new Date().toISOString();
        dados.movimentacoes.push(movimentacao);
        this.salvarTodosDados(dados);
        this.registrarOperacao();
        return movimentacao;
    }

    // ===== BACKUP =====
    getUltimoBackup() {
        return this.getDados().config?.ultimo_backup;
    }

    setUltimoBackup() {
        const dados = this.getDados();
        dados.config.ultimo_backup = Date.now();
        this.salvarTodosDados(dados);
    }

    // ===== OPERAÇÕES =====
    registrarOperacao() {
        const dados = this.getDados();
        dados.config.contador_operacoes = (dados.config.contador_operacoes || 0) + 1;
        
        // Backup automático a cada 50 operações
        if (dados.config.contador_operacoes % 50 === 0) {
            this.backupAutomatico();
        }
        
        this.salvarTodosDados(dados);
    }

    // ===== DADOS COMPLETOS =====
    getDados() {
        const dados = localStorage.getItem('sistema_armario');
        return dados ? JSON.parse(dados) : { usuarios: [], ferramentas: [], movimentacoes: [], config: {} };
    }

    salvarTodosDados(dados) {
        localStorage.setItem('sistema_armario', JSON.stringify(dados));
    }

    exportarDados() {
        const dados = this.getDados();
        dados.metadata = {
            exportado_em: new Date().toISOString(),
            versao: '1.0',
            total_usuarios: dados.usuarios.length,
            total_ferramentas: dados.ferramentas.length,
            total_movimentacoes: dados.movimentacoes.length
        };
        return JSON.stringify(dados, null, 2);
    }

    importarDados(jsonString) {
        try {
            const dados = JSON.parse(jsonString);
            
            // Validar estrutura básica
            if (!dados.usuarios || !dados.ferramentas || !dados.movimentacoes) {
                throw new Error('Arquivo de backup inválido');
            }
            
            this.salvarTodosDados(dados);
            this.setUltimoBackup();
            return true;
        } catch (error) {
            console.error('Erro ao importar dados:', error);
            return false;
        }
    }

    // ===== UTILITÁRIOS =====
    gerarNovoId(array) {
        return array.length > 0 ? Math.max(...array.map(item => item.id)) + 1 : 1;
    }

    backupAutomatico() {
        // Backup silencioso - não interrompe o usuário
        const dados = this.exportarDados();
        const blob = new Blob([dados], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        // Criar link de download invisível
        const a = document.createElement('a');
        a.href = url;
        a.download = `backup_auto_${Date.now()}.json`;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        this.setUltimoBackup();
        console.log('Backup automático realizado');
    }

    // ===== LIMPEZA =====
    limparTodosDados() {
        localStorage.removeItem('sistema_armario');
        localStorage.removeItem('sistema_armario_inicializado');
        this.inicializarDadosPadrao();
    }
}

// Funções globais para facilitar o uso
function loginRapido() {
    const db = new Database();
    const usuario = db.getUsuarioPorNome('Crachá');
    if (usuario) {
        localStorage.setItem('usuario_logado', JSON.stringify(usuario));
        return true;
    }
    return false;
}

function inicializarSistema() {
    const db = new Database();
    return db;
}