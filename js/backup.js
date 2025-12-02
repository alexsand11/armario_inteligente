// backup.js - Sistema avançado de backup e restauração

class BackupManager {
    constructor() {
        this.db = new Database();
        this.config = {
            backupAutoInterval: 50, // Operações entre backups automáticos
            maxBackupsAuto: 10,     // Máximo de backups automáticos guardados
            backupDiario: true      // Backup diário automático
        };
        
        this.carregarConfig();
    }

    // ===== BACKUP MANUAL =====
    criarBackup(nomePersonalizado = null) {
        const dados = this.db.exportarDados();
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const nomeArquivo = nomePersonalizado || `backup_armario_${timestamp}.json`;
        
        this.downloadArquivo(dados, nomeArquivo, 'application/json');
        this.db.setUltimoBackup();
        
        // Registrar no histórico de backups
        this.registrarBackup(nomeArquivo, 'manual');
        
        return nomeArquivo;
    }

    // ===== BACKUP AUTOMÁTICO =====
    backupAutomatico() {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const nomeArquivo = `backup_auto_${timestamp}.json`;
        const dados = this.db.exportarDados();
        
        // Salvar no localStorage como backup automático
        const backups = this.getBackupsAutomaticos();
        backups.push({
            nome: nomeArquivo,
            dados: dados,
            timestamp: Date.now(),
            tamanho: new Blob([dados]).size
        });
        
        // Manter apenas os últimos X backups
        if (backups.length > this.config.maxBackupsAuto) {
            backups.shift(); // Remove o mais antigo
        }
        
        localStorage.setItem('backups_automaticos', JSON.stringify(backups));
        this.db.setUltimoBackup();
        
        console.log('Backup automático realizado:', nomeArquivo);
        return nomeArquivo;
    }

    getBackupsAutomaticos() {
        const backups = localStorage.getItem('backups_automaticos');
        return backups ? JSON.parse(backups) : [];
    }

    restaurarBackupAutomatico(nomeBackup) {
        const backups = this.getBackupsAutomaticos();
        const backup = backups.find(b => b.nome === nomeBackup);
        
        if (!backup) {
            throw new Error('Backup automático não encontrado');
        }
        
        return this.db.importarDados(backup.dados);
    }

    // ===== BACKUP DIÁRIO =====
    verificarBackupDiario() {
        const ultimoBackupDiario = localStorage.getItem('ultimo_backup_diario');
        const hoje = new Date().toDateString();
        
        if (!ultimoBackupDiario || ultimoBackupDiario !== hoje) {
            if (this.config.backupDiario) {
                this.criarBackup(`backup_diario_${new Date().toISOString().split('T')[0]}.json`);
                localStorage.setItem('ultimo_backup_diario', hoje);
            }
        }
    }

    // ===== IMPORT/EXPORT =====
    importarBackup(arquivo) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            
            reader.onload = (e) => {
                try {
                    const sucesso = this.db.importarDados(e.target.result);
                    if (sucesso) {
                        this.db.setUltimoBackup();
                        this.registrarBackup(arquivo.name, 'importado');
                        resolve(true);
                    } else {
                        reject(new Error('Arquivo de backup inválido ou corrompido'));
                    }
                } catch (error) {
                    reject(new Error('Erro ao processar arquivo de backup'));
                }
            };
            
            reader.onerror = () => reject(new Error('Erro ao ler arquivo'));
            reader.readAsText(arquivo);
        });
    }

    validarBackup(arquivo) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            
            reader.onload = (e) => {
                try {
                    const dados = JSON.parse(e.target.result);
                    
                    // Validar estrutura básica
                    const valido = dados.usuarios && 
                                  dados.ferramentas && 
                                  dados.movimentacoes !== undefined;
                    
                    if (valido) {
                        resolve({
                            valido: true,
                            usuarios: dados.usuarios.length,
                            ferramentas: dados.ferramentas.length,
                            movimentacoes: dados.movimentacoes.length,
                            exportadoEm: dados.metadata?.exportado_em
                        });
                    } else {
                        resolve({ valido: false });
                    }
                } catch (error) {
                    resolve({ valido: false });
                }
            };
            
            reader.readAsText(arquivo);
        });
    }

    // ===== HISTÓRICO DE BACKUPS =====
    registrarBackup(nome, tipo) {
        const historico = this.getHistoricoBackups();
        historico.push({
            nome: nome,
            tipo: tipo,
            timestamp: Date.now(),
            data: new Date().toLocaleString('pt-BR')
        });
        
        // Manter apenas últimos 50 registros
        if (historico.length > 50) {
            historico.shift();
        }
        
        localStorage.setItem('historico_backups', JSON.stringify(historico));
    }

    getHistoricoBackups() {
        const historico = localStorage.getItem('historico_backups');
        return historico ? JSON.parse(historico) : [];
    }

    // ===== EXPORTAÇÕES ESPECIALIZADAS =====
    exportarRelatorioCSV(movimentacoes) {
        let csv = 'Data,Hora,Tipo,Usuário,Ferramenta,Quantidade,Estoque\n';
        
        movimentacoes.forEach(mov => {
            const db = new Database();
            const usuario = db.getUsuarioPorId(mov.usuario_id);
            const ferramenta = db.getFerramentaPorId(mov.ferramenta_id);
            const data = new Date(mov.data_movimentacao);
            
            const linha = [
                data.toLocaleDateString('pt-BR'),
                data.toLocaleTimeString('pt-BR'),
                mov.tipo.toUpperCase(),
                `"${usuario.nome}"`,
                `"${ferramenta.nome}"`,
                mov.quantidade,
                ferramenta.quantidade_disponivel
            ].join(',');
            
            csv += linha + '\n';
        });
        
        return csv;
    }

    exportarRelatorioJSON(movimentacoes) {
        const db = new Database();
        const relatorio = {
            metadata: {
                exportado_em: new Date().toISOString(),
                tipo: 'relatorio_movimentacoes',
                total_registros: movimentacoes.length
            },
            movimentacoes: movimentacoes.map(mov => {
                const usuario = db.getUsuarioPorId(mov.usuario_id);
                const ferramenta = db.getFerramentaPorId(mov.ferramenta_id);
                
                return {
                    ...mov,
                    usuario_nome: usuario.nome,
                    ferramenta_nome: ferramenta.nome,
                    data_formatada: new Date(mov.data_movimentacao).toLocaleString('pt-BR')
                };
            })
        };
        
        return JSON.stringify(relatorio, null, 2);
    }

    // ===== UTILITÁRIOS =====
    downloadArquivo(conteudo, nomeArquivo, tipoMime) {
        const blob = new Blob([conteudo], { type: tipoMime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        
        a.href = url;
        a.download = nomeArquivo;
        a.style.display = 'none';
        
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        
        URL.revokeObjectURL(url);
    }

    getInfoBackup() {
        const dados = this.db.getDados();
        const ultimoBackup = this.db.getUltimoBackup();
        const historico = this.getHistoricoBackups();
        const backupsAuto = this.getBackupsAutomaticos();
        
        return {
            totalUsuarios: dados.usuarios.length,
            totalFerramentas: dados.ferramentas.length,
            totalMovimentacoes: dados.movimentacoes.length,
            ultimoBackup: ultimoBackup ? new Date(ultimoBackup).toLocaleString('pt-BR') : 'Nunca',
            totalBackupsManuais: historico.filter(b => b.tipo === 'manual').length,
            totalBackupsAuto: backupsAuto.length,
            espacoOcupado: new Blob([JSON.stringify(dados)]).size
        };
    }

    limparBackupsAntigos() {
        if (confirm('Isso irá remover todos os backups automáticos antigos. Continuar?')) {
            localStorage.removeItem('backups_automaticos');
            return true;
        }
        return false;
    }

    // ===== CONFIGURAÇÃO =====
    carregarConfig() {
        const configSalva = localStorage.getItem('config_backup');
        if (configSalva) {
            this.config = { ...this.config, ...JSON.parse(configSalva) };
        }
    }

    salvarConfig() {
        localStorage.setItem('config_backup', JSON.stringify(this.config));
    }

    atualizarConfig(novaConfig) {
        this.config = { ...this.config, ...novaConfig };
        this.salvarConfig();
    }
}

// Instância global do gerenciador de backup
let backupManager = null;

function getBackupManager() {
    if (!backupManager) {
        backupManager = new BackupManager();
    }
    return backupManager;
}

// Funções globais para facilitar o uso
function fazerBackup() {
    const backupManager = getBackupManager();
    return backupManager.criarBackup();
}

function importarBackup(arquivo) {
    const backupManager = getBackupManager();
    return backupManager.importarBackup(arquivo);
}

function exportarRelatorio(movimentacoes, formato = 'csv') {
    const backupManager = getBackupManager();
    
    if (formato === 'csv') {
        const csv = backupManager.exportarRelatorioCSV(movimentacoes);
        backupManager.downloadArquivo(csv, `relatorio_${Date.now()}.csv`, 'text/csv');
    } else {
        const json = backupManager.exportarRelatorioJSON(movimentacoes);
        backupManager.downloadArquivo(json, `relatorio_${Date.now()}.json`, 'application/json');
    }
}