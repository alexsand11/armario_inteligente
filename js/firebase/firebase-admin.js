// js/firebase/firebase-admin.js
console.log("👑 firebase-admin.js carregando...");

class FirebaseAdmin {
    constructor() {
        console.log("🔧 Inicializando FirebaseAdmin...");
        
        // Aguarda Firebase estar pronto
        setTimeout(() => {
            this.inicializar();
        }, 1000);
    }
    
    inicializar() {
        // Verifica se Firebase está disponível
        if (!window.firebaseDb || !window.firebaseAuth) {
            console.error("❌ Firebase não está disponível!");
            console.error("Database:", !!window.firebaseDb);
            console.error("Auth:", !!window.firebaseAuth);
            this.disponivel = false;
            return;
        }
        
        this.db = window.firebaseDb;
        this.auth = window.firebaseAuth;
        this.usuarioAtual = null;
        this.disponivel = true;
        
        console.log("✅ FirebaseAdmin inicializado com sucesso!");
        console.log("   - Database:", !!this.db);
        console.log("   - Auth:", !!this.auth);
    }
    
    // ========== LOGIN AUTOMÁTICO ==========
    
   async loginAutomatico() {
    console.log("🔑 LOGIN AUTOMÁTICO iniciado...");
    
    // SENHA COM 12 CARACTERES (mínimo exigido: 6)
    const email = "admin@armario.com";
    const senha = "admin123456"; // ← SENHA FORTE E VÁLIDA
    
    try {
        console.log(`   Tentando login com: ${email}`);
        
        // PRIMEIRO: Tenta fazer login
        const userCredential = await this.auth.signInWithEmailAndPassword(email, senha);
        console.log("✅ LOGIN REALIZADO com sucesso!");
        console.log("   User ID:", userCredential.user.uid);
        console.log("   Email:", userCredential.user.email);
        
        return userCredential.user;
        
    } catch (error) {
        console.warn("⚠️ Login falhou:", error.message);
        console.log("🔄 Tentando CRIAR usuário admin...");
        
        // SE FALHAR: Tenta criar o usuário
        try {
            const userCredential = await this.auth.createUserWithEmailAndPassword(email, senha);
            console.log("✅ USUÁRIO CRIADO com sucesso!");
            console.log("   Novo User ID:", userCredential.user.uid);
            
            // Salva dados no banco
            await this.salvarDadosUsuario(userCredential.user);
            
            return userCredential.user;
            
        } catch (createError) {
            console.error("❌ ERRO ao criar usuário:", createError.message);
            console.error("Código:", createError.code);
            
            // Se o erro for "usuário já existe", tenta fazer login novamente
            if (createError.code === 'auth/email-already-in-use') {
                console.log("🔄 Usuário já existe, tentando login novamente...");
                try {
                    const userCredential = await this.auth.signInWithEmailAndPassword(email, senha);
                    return userCredential.user;
                } catch (finalError) {
                    throw new Error("Falha final: " + finalError.message);
                }
            }
            
            throw createError;
        }
    }
}
    
    async salvarDadosUsuario(user) {
        console.log("💾 Salvando dados do usuário no banco...");
        
        const dadosUsuario = {
            nome: "Administrador",
            email: user.email,
            tipo: "admin",
            criadoEm: Date.now(),
            status: "ativo",
            criadoPor: "sistema"
        };
        
        await this.db.ref('UsuariosWeb/' + user.uid).set(dadosUsuario);
        console.log("✅ Dados salvos no banco!");
    }
    
    // ========== VERIFICAÇÃO DE ADMIN ==========
    
    async verificarAdmin() {
        console.log("🔍 VERIFICANDO ADMIN...");
        
        // 1. Verifica disponibilidade
        if (!this.disponivel) {
            throw new Error("Firebase não está disponível");
        }
        
        // 2. Faz login automático (cria se não existir)
        console.log("   Passo 1: Login automático");
        const user = await this.loginAutomatico();
        
        // 3. Busca dados no banco
        console.log("   Passo 2: Buscando dados no banco");
        const snapshot = await this.db.ref('UsuariosWeb/' + user.uid).once('value');
        
        let dadosUsuario;
        
        if (!snapshot.exists()) {
            console.log("   ⚠️ Usuário não encontrado no banco, criando...");
            await this.salvarDadosUsuario(user);
            
            // Busca novamente
            const newSnapshot = await this.db.ref('UsuariosWeb/' + user.uid).once('value');
            dadosUsuario = newSnapshot.val();
        } else {
            dadosUsuario = snapshot.val();
        }
        
        // 4. Verifica se é admin
        console.log("   Passo 3: Verificando tipo de usuário");
        if (dadosUsuario.tipo !== 'admin') {
            console.error("❌ Usuário não é administrador!");
            console.log("   Tipo encontrado:", dadosUsuario.tipo);
            throw new Error("Acesso permitido apenas para administradores");
        }
        
        // 5. Salva e retorna
        this.usuarioAtual = {
            uid: user.uid,
            email: user.email,
            ...dadosUsuario
        };
        
        console.log("✅ ADMIN VERIFICADO com sucesso!");
        console.log("   Nome:", this.usuarioAtual.nome);
        console.log("   Email:", this.usuarioAtual.email);
        console.log("   Tipo:", this.usuarioAtual.tipo);
        
        return this.usuarioAtual;
    }
    
    // ========== GERENCIAMENTO DE USUÁRIOS ==========
    
   async adicionarUsuario(nome, email, senha, tipo = 'usuario') {
    console.log(`📝 Adicionando usuário: ${nome}, Email: ${email}, Tipo: ${tipo}`);
    
    try {
        // ========== VALIDAÇÕES ==========
        if (!nome || nome.trim().length < 2) {
            throw new Error("Nome deve ter pelo menos 2 caracteres");
        }
        
        if (!email || !email.includes('@')) {
            throw new Error("Email inválido");
        }
        
        // Valida senha baseado no tipo
        if (tipo === 'usuario') {
            if (!/^\d{4}$/.test(senha)) {
                throw new Error("Senha de usuário deve ter exatamente 4 dígitos");
            }
        } else if (tipo === 'admin') {
            if (senha.length < 6) {
                throw new Error("Senha de admin deve ter pelo menos 6 caracteres");
            }
        }
        
        console.log(`   Validações passadas ✓`);
        
        // ========== SENHA PARA FIREBASE ==========
        // Firebase requer mínimo 6 caracteres
        // Para usuários (4 dígitos), completamos com "ab"
        const senhaFirebase = tipo === 'usuario' ? senha + "ab" : senha;
        console.log(`   Senha Firebase: ${senhaFirebase} (${senhaFirebase.length} chars)`);
        
        // ========== CRIA NO FIREBASE AUTH ==========
        console.log(`   Criando no Firebase Auth...`);
        
        let userCredential;
        try {
            userCredential = await this.auth.createUserWithEmailAndPassword(email, senhaFirebase);
        } catch (authError) {
            console.error(`❌ Erro no Auth:`, authError);
            
            // Se usuário já existe, usa ele
            if (authError.code === 'auth/email-already-in-use') {
                throw new Error(`Email ${email} já está em uso`);
            } else if (authError.code === 'auth/invalid-email') {
                throw new Error("Email inválido");
            } else if (authError.code === 'auth/weak-password') {
                throw new Error("Senha muito fraca");
            } else {
                throw new Error(`Erro no cadastro: ${authError.message}`);
            }
        }
        
        const userId = userCredential.user.uid;
        console.log(`✅ Usuário criado no Auth, ID: ${userId}`);
        
        // ========== PREPARA DADOS ==========
        const dadosUsuario = {
            id: userId,
            nome: nome.trim(),
            email: email,
            tipo: tipo,
            senhaUsuario: senha, // Senha real para mostrar ao usuário
            criadoEm: Date.now(),
            atualizadoEm: Date.now(),
            status: 'ativo',
            criadoPor: this.usuarioAtual?.uid || 'sistema'
        };
        
        console.log(`   Dados preparados:`, dadosUsuario);
        
        // ========== SALVA NO REALTIME DATABASE ==========
        console.log(`   Salvando no Realtime Database...`);
        
        await this.db.ref('UsuariosWeb/' + userId).set(dadosUsuario);
        
        console.log(`✅ Dados salvos no banco!`);
        
        // ========== RETORNA RESULTADO ==========
        return {
            success: true,
            id: userId,
            nome: nome,
            email: email,
            tipo: tipo,
            senhaParaUsuario: senha,
            mensagem: `Usuário ${nome} cadastrado com sucesso!`
        };
        
    } catch (error) {
        console.error(`❌ ERRO em adicionarUsuario:`, error);
        throw error; // Re-lança o erro para ser tratado no formulário
    }
}

    // ========== GERENCIAMENTO DE FERRAMENTAS ==========
    
    async adicionarFerramenta(nome, quantidade) {
        console.log(`🔧 Adicionando ferramenta: ${nome}`);
        
        const novaRef = this.db.ref('FerramentasWeb').push();
        const ferramentaId = novaRef.key;
        
        await novaRef.set({
            id: ferramentaId,
            nome: nome.trim(),
            quantidade_disponivel: parseInt(quantidade),
            quantidade_total: parseInt(quantidade),
            criadoEm: Date.now(),
            status: 'ativo',
            criadoPor: this.usuarioAtual?.uid || 'sistema'
        });
        
        console.log(`✅ Ferramenta ${nome} adicionada!`);
        return { id: ferramentaId, nome: nome, quantidade: quantidade };
    }
    
    async listarFerramentas() {
        console.log("🛠️ Buscando lista de ferramentas...");
        
        const snapshot = await this.db.ref('FerramentasWeb').once('value');
        const dados = snapshot.val();
        const ferramentas = [];
        
        if (dados) {
            for (const ferramentaId in dados) {
                ferramentas.push({
                    id: ferramentaId,
                    ...dados[ferramentaId]
                });
            }
        }
        
        console.log(`✅ Encontradas ${ferramentas.length} ferramentas`);
        return ferramentas;
    }
    
    // ========== ESTATÍSTICAS ==========
    
    async obterEstatisticas() {
        console.log("📊 Obtendo estatísticas...");
        
        const [usuarios, ferramentas, historico] = await Promise.all([
            this.contarRegistros('UsuariosWeb'),
            this.contarRegistros('FerramentasWeb'),
            this.contarRegistros('Historico')
        ]);
        
        console.log(`✅ Estatísticas: ${usuarios} usuários, ${ferramentas} ferramentas, ${historico} movimentações`);
        
        return {
            totalUsuarios: usuarios,
            totalFerramentas: ferramentas,
            totalMovimentacoes: historico,
            ultimaAtualizacao: Date.now()
        };
    }
    
    async contarRegistros(caminho) {
        try {
            const snapshot = await this.db.ref(caminho).once('value');
            return snapshot.exists() ? Object.keys(snapshot.val()).length : 0;
        } catch (error) {
            console.error(`Erro ao contar ${caminho}:`, error);
            return 0;
        }
    }
    
    // ========== FUNÇÕES UTILITÁRIAS ==========
    
    criarEmail(nome) {
        const nomeLimpo = nome.toLowerCase()
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, '.')
            .replace(/[^a-z0-9.]/g, '');
        
        return `${nomeLimpo}@armario.local`;
    }
    
    // ========== DEBUG ==========
    
    debug() {
        console.log("=== DEBUG FIREBASEADMIN ===");
        console.log("Disponível:", this.disponivel);
        console.log("Auth disponível:", !!this.auth);
        console.log("Database disponível:", !!this.db);
        console.log("Usuário atual Auth:", this.auth?.currentUser?.email || "Nenhum");
        console.log("Usuário atual interno:", this.usuarioAtual?.nome || "Nenhum");
        console.log("============================");
    }
}

// Cria instância global
console.log("🔄 Criando instância FirebaseAdmin...");
window.FirebaseAdmin = new FirebaseAdmin();

// Expor métodos de debug
setTimeout(() => {
    if (window.FirebaseAdmin && window.FirebaseAdmin.debug) {
        window.FirebaseAdmin.debug();
    }
}, 2000);

console.log("👑 firebase-admin.js carregado!");