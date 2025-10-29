/*
 * script.js
 * Atividade Prática - Dashboard de Suporte Técnico
 * * Este script irá:
 * 1. Esperar o DOM estar pronto.
 * 2. Buscar o arquivo CSV (usando 'fetch').
 * 3. Processar o CSV (usando 'PapaParse').
 * 4. Calcular os KPIs (métricas).
 * 5. Gerar os gráficos (usando 'Chart.js').
 * 6. Preencher a tabela.
 * 7. Gerar os insights (Desafio Extra).
 */

// 1. Executa o script quando o HTML estiver totalmente carregado
document.addEventListener('DOMContentLoaded', () => {

    // 2. Define o caminho para o seu arquivo CSV
    const csvFilePath = 'chamados_suporte_tecnico.xlsx - Sheet1.csv';

    // 3. Usa a API 'fetch' para buscar o arquivo
    fetch(csvFilePath)
        .then(response => {
            if (!response.ok) {
                // Lança um erro se o arquivo não for encontrado
                throw new Error(`Erro ao carregar o arquivo CSV: ${response.status} ${response.statusText}`);
            }
            return response.text();
        })
        .then(csvText => {
            // 4. Usa o PapaParse para processar o texto do CSV
            Papa.parse(csvText, {
                header: true,       // Trata a primeira linha como cabeçalho
                skipEmptyLines: true, // Pula linhas em branco
                complete: (results) => {
                    // Envia os dados processados para nossa função principal
                    processarDados(results.data);
                }
            });
        })
        .catch(error => {
            // Exibe um erro amigável caso o 'fetch' ou 'PapaParse' falhe
            console.error('Erro ao buscar ou processar o CSV:', error);
            alert('Falha ao carregar os dados do dashboard. Verifique o console (F12) para mais detalhes.');
        });
});

/**
 * Função principal que recebe os dados processados e constrói o dashboard.
 * @param {Array<Object>} dados - Um array de objetos, onde cada objeto é um chamado.
 */
function processarDados(dados) {
    if (!dados || dados.length === 0) {
        console.warn('Nenhum dado válido foi processado.');
        return;
    }
    
    // 5. Cálculo dos KPIs
    calcularKPIs(dados);
    
    // 6. Geração dos Gráficos
    // Agregamos os dados para os gráficos
    const chamadosPorTecnico = agregarContagem(dados, 'Agente Responsável');
    const chamadosPorCategoria = agregarContagem(dados, 'Motivo');
    
    // Renderizamos os gráficos
    renderizarGraficoTecnicos(chamadosPorTecnico);
    renderizarGraficoCategorias(chamadosPorCategoria);
    
    // 7. Preenchimento da Tabela
    renderizarTabela(dados);

    // 8. (Desafio Extra) Geração dos Insights
    gerarInsights(chamadosPorTecnico, chamadosPorCategoria);
}

// --- Funções de Cálculo e Renderização ---

function calcularKPIs(dados) {
    const totalChamados = dados.length;

    // Filtra por status que indicam "não resolvido"
    const chamadosAbertos = dados.filter(d => 
        d.Status === 'Aberto' || d.Status === 'Em Andamento' || d.Status === 'Pendente'
    ).length;

    // Calcula o TMA (Tempo Médio de Atendimento)
    // Usamos 'parseFloat' para converter o texto em número
    const totalTMA = dados.reduce((acc, d) => acc + (parseFloat(d['TMA (minutos)']) || 0), 0);
    const tempoMedio = (totalTMA / totalChamados).toFixed(0);

    // Mapeia a satisfação textual para um valor numérico
    const satisfacaoMap = { 'Excelente': 5, 'Bom': 4, 'Médio': 3, 'Regular': 2, 'Ruim': 1 };
    let totalSatisfacao = 0;
    let countSatisfacao = 0;
    
    dados.forEach(d => {
        const valor = satisfacaoMap[d['Satisfação do Cliente']];
        if (valor) {
            totalSatisfacao += valor;
            countSatisfacao++;
        }
    });
    // Calcula a média apenas dos chamados que têm avaliação
    const satisfacaoMedia = (totalSatisfacao / countSatisfacao).toFixed(1);

    // Atualiza os cards no HTML
    document.getElementById('total-chamados').innerText = totalChamados;
    document.getElementById('tempo-medio').innerText = `${tempoMedio} min`;
    document.getElementById('chamados-abertos').innerText = chamadosAbertos;
    document.getElementById('satisfacao-media').innerText = `${satisfacaoMedia} / 5`;
}

/**
 * Função auxiliar para contar ocorrências de uma coluna.
 * @param {Array} dados - Array de dados.
 * @param {string} coluna - O nome da coluna (ex: 'Agente Responsável').
 * @returns {Object} - Objeto com a contagem (ex: {'Ana': 10, 'Bruno': 15}).
 */
function agregarContagem(dados, coluna) {
    return dados.reduce((acc, d) => {
        const chave = d[coluna];
        if (chave) { // Ignora valores vazios
            acc[chave] = (acc[chave] || 0) + 1;
        }
        return acc;
    }, {});
}

/**
 * Renderiza o Gráfico de Barras (Técnicos)
 */
function renderizarGraficoTecnicos(dadosAgregados) {
    // Ordena os dados para mostrar os técnicos mais produtivos
    const topTecnicos = Object.entries(dadosAgregados)
                             .sort(([,a], [,b]) => b - a) // Ordena decrescente
                             .slice(0, 10); // Pega o Top 10

    const labels = topTecnicos.map(item => item[0]);
    const data = topTecnicos.map(item => item[1]);

    const ctx = document.getElementById('grafico-tecnicos').getContext('2d');
    new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Nº de Chamados',
                data: data,
                backgroundColor: 'rgba(0, 82, 204, 0.7)', // Cor primária (azul)
                borderColor: 'rgba(0, 82, 204, 1)',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            // Gráfico horizontal (indexAxis: 'y') é melhor para ler nomes
            indexAxis: 'y', 
            scales: {
                x: { beginAtZero: true }
            },
            plugins: {
                legend: { display: false } // Oculta a legenda, pois é óbvio
            }
        }
    });
}

/**
 * Renderiza o Gráfico de Pizza (Categorias)
 */
function renderizarGraficoCategorias(dadosAgregados) {
    // Pega as 6 categorias mais comuns
    const topCategorias = Object.entries(dadosAgregados)
                               .sort(([,a], [,b]) => b - a)
                               .slice(0, 6);

    const labels = topCategorias.map(item => item[0]);
    const data = topCategorias.map(item => item[1]);

    const ctx = document.getElementById('grafico-categorias').getContext('2d');
    new Chart(ctx, {
        type: 'pie', // Gráfico de Pizza
        data: {
            labels: labels,
            datasets: [{
                label: 'Chamados por Categoria',
                data: data,
                // Paleta de cores agradável e coerente
                backgroundColor: [
                    '#0052CC', '#34D399', '#FFAB00', '#FF5630', '#6554C0', '#00B8D9'
                ],
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { position: 'top' } // Legenda no topo
            }
        }
    });
}

/**
 * Preenche a tabela com os dados principais
 */
function renderizarTabela(dados) {
    const tbody = document.getElementById('tabela-chamados');
    tbody.innerHTML = ''; // Limpa a tabela antes de preencher
    
    // Limita aos primeiros 50 chamados para não travar o navegador
    const dadosTabela = dados.slice(0, 50); 
    
    dadosTabela.forEach(d => {
        const tr = document.createElement('tr');
        // Insere as colunas pedidas (Status e Satisfação)
        tr.innerHTML = `
            <td>${d['ID do Chamado']}</td>
            <td>${d['Status']}</td>
            <td>${d['Agente Responsável']}</td>
            <td>${d['Satisfação do Cliente']}</td>
        `;
        tbody.appendChild(tr);
    });
}

/**
 * (DESAFIO EXTRA) Gera insights automáticos abaixo dos gráficos.
 */
function gerarInsights(dadosTecnicos, dadosCategorias) {
    // Encontra o técnico com mais chamados
    const [topTecnicoNome, topTecnicoCount] = Object.entries(dadosTecnicos)
                                                    .sort(([,a], [,b]) => b - a)[0];
    
    // Encontra a categoria mais comum
    const [topCategoriaNome, topCategoriaCount] = Object.entries(dadosCategorias)
                                                        .sort(([,a], [,b]) => b - a)[0];

    // Atualiza o texto no HTML
    document.getElementById('insight-tecnico').innerText = 
        `Insight: O técnico mais produtivo é ${topTecnicoNome}, com ${topTecnicoCount} chamados atendidos.`;
    
    document.getElementById('insight-categoria').innerText = 
        `Insight: A categoria mais recorrente é "${topCategoriaNome}", com ${topCategoriaCount} incidentes reportados.`;
}