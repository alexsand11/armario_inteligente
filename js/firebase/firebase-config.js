// js/firebase/firebase-config.js
console.log("🔥 firebase-config.js carregando...");

// === SUAS CREDENCIAIS REAIS DO FIREBASE ===
// SUBSTITUA ESTES VALORES PELOS SEUS DO FIREBASE CONSOLE
const firebaseConfig = {
    apiKey: "AIzaSyBccpprc9EFBa99baq8b_VP8krwAU3KCpo", // ← OBRIGATÓRIO: Cole sua API key real
    authDomain: "inventarioautomatizado-e0039.firebaseapp.com",
    databaseURL: "https://inventarioautomatizado-e0039-default-rtdb.firebaseio.com",
    projectId: "inventarioautomatizado-e0039",
    storageBucket: "inventarioautomatizado-e0039.appspot.com",
    messagingSenderId: "181734038890", // ← Cole seu sender ID real
    appId: "1:181734038890:web:6ececbe22e29b1f6e05913" // ← Cole seu App ID real
};

// === VERIFICAÇÃO DAS CREDENCIAIS ===
function verificarCredenciais() {
    console.log("🔍 Verificando credenciais Firebase...");
    
    const problemas = [];
    
    // Verifica cada campo
    if (!firebaseConfig.apiKey || firebaseConfig.apiKey.includes("EXAMPLE")) {
        problemas.push("❌ API Key inválida ou de exemplo");
    }
    
    if (!firebaseConfig.authDomain || !firebaseConfig.authDomain.includes("firebaseapp.com")) {
        problemas.push("❌ Auth Domain inválido");
    }
    
    if (!firebaseConfig.databaseURL || !firebaseConfig.databaseURL.includes("firebaseio.com")) {
        problemas.push("❌ Database URL inválido");
    }
    
    if (!firebaseConfig.projectId) {
        problemas.push("❌ Project ID inválido");
    }
    
    if (problemas.length > 0) {
        console.error("⚠️ PROBLEMAS NAS CREDENCIAIS:");
        problemas.forEach(p => console.error("   " + p));
        console.error("💡 SOLUÇÃO: Obtenha credenciais reais em:");
        console.error("   https://console.firebase.google.com/");
        console.error("   Projeto: inventarioautomatizado-e0039");
        return false;
    }
    
    console.log("✅ Credenciais Firebase verificadas");
    return true;
}

// === INICIALIZAÇÃO DO FIREBASE ===
try {
    // Verifica credenciais primeiro
    if (!verificarCredenciais()) {
        throw new Error("Credenciais Firebase inválidas");
    }
    
    console.log("🔄 Inicializando Firebase...");
    
    // Verifica se Firebase já foi inicializado
    if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
        console.log("✅ Firebase App inicializado com sucesso!");
    } else {
        firebase.app(); // Já está inicializado
        console.log("⚠️ Firebase já estava inicializado");
    }
    
    // Cria referências globais
    window.firebaseDb = firebase.database();
    window.firebaseAuth = firebase.auth();
    
    console.log("✅ Referências Firebase criadas:");
    console.log("   - Database:", !!window.firebaseDb);
    console.log("   - Auth:", !!window.firebaseAuth);
    
} catch (error) {
    console.error("❌ ERRO CRÍTICO ao inicializar Firebase:", error.message);
    console.error("Código do erro:", error.code);
    
    // Mostra instruções detalhadas
    console.error("\n💡 COMO RESOLVER:");
    console.error("1. Acesse: https://console.firebase.google.com/");
    console.error("2. Selecione seu projeto: inventarioautomatizado-e0039");
    console.error("3. Clique em ⚙️ → Configurações do projeto");
    console.error("4. Clique em 'Configurações gerais'");
    console.error("5. Role até 'Seus aplicativos'");
    console.error("6. Copie as credenciais e cole no firebase-config.js");
}

// === FUNÇÃO DE TESTE DE CONEXÃO ===
window.testarConexaoFirebase = function() {
    console.log("🧪 Testando conexão Firebase...");
    
    if (!window.firebaseDb) {
        console.error("❌ Database não disponível");
        return false;
    }
    
    const connectedRef = window.firebaseDb.ref('.info/connected');
    connectedRef.on('value', function(snap) {
        if (snap.val() === true) {
            console.log("✅ CONECTADO ao Firebase Realtime Database");
        } else {
            console.log("❌ DESCONECTADO do Firebase");
        }
    });
    
    return true;
};

// Testa automaticamente quando carrega
setTimeout(() => {
    if (window.firebaseDb) {
        window.testarConexaoFirebase();
    }
}, 2000);

console.log("🔥 firebase-config.js carregado!");