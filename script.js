// =========================================================================
// 1. MODELO DE DADOS (ES6+ Class & Desestruturação - Open Library API)
// =========================================================================
class Curso {
    constructor(dadosApi) {
        // Desestruturação dos campos retornados pelo objeto dentro de 'docs' na Open Library
        const {
            key,
            title,
            author_name,
            first_publish_year,
            cover_i,
            subject,
            edition_count
        } = dadosApi;

        this.id = key; // Ex: "/works/OL45804W"
        this.titulo = title || "Material de Estudo sem título";
        this.instrutor = Array.isArray(author_name) && author_name.length > 0
            ? author_name[0]
            : "Autor não informado";
        this.duracao = first_publish_year
            ? `Publ. ${first_publish_year}`
            : `${edition_count || 1} edições`;
        this.descricao = Array.isArray(subject) && subject.length > 0
            ? `Tópicos abordados: ${subject.slice(0, 5).join(", ")}.`
            : "Bibliografia recomendada para formação e desenvolvimento profissional.";

        // Monta a URL da capa oficial usando o ID 'cover_i' ou usa uma imagem padrão
        this.imagem = cover_i
            ? `https://covers.openlibrary.org/b/id/${cover_i}-M.jpg`
            : "https://openlibrary.org/images/icons/avatar_book-sm.png";

        this.link = `https://openlibrary.org${key}`;
        this.tags = Array.isArray(subject) ? subject.slice(0, 3) : ["Estudo", "Carreira"];
    }
}

// =========================================================================
// 2. ESTADO DA APLICAÇÃO E SELETORES DO DOM
// =========================================================================
const CHAVE_STORAGE = "learnin_livros_favoritos";
let cursosAtuais = [];

const formBusca = document.getElementById("form-busca");
const inputBusca = document.getElementById("input-busca");
const searchWrapper = document.querySelector(".search-input-wrapper");
const mensagemErro = document.getElementById("mensagem-erro");
const statusApi = document.getElementById("status-api");
const gridCursos = document.getElementById("grid-cursos");
const gridSalvos = document.getElementById("grid-salvos");
const contadorSalvos = document.getElementById("contador-salvos");
const botoesCategorias = document.querySelectorAll(".pill-btn");

// Seletores de Navegação SPA
const tabExplorar = document.getElementById("tab-explorar");
const tabSalvos = document.getElementById("tab-salvos");
const areaCursos = document.getElementById("area-cursos");
const areaSalvos = document.getElementById("area-salvos");
const secaoHero = document.getElementById("secao-hero");
const btnLimparFavoritos = document.getElementById("btn-limpar-favoritos");

// =========================================================================
// 3. PERSISTÊNCIA NO FRONT-END (localStorage)
// =========================================================================
function obterFavoritos() {
    const dadosSalvos = localStorage.getItem(CHAVE_STORAGE);
    return dadosSalvos ? JSON.parse(dadosSalvos) : [];
}

function salvarFavoritosNoStorage(listaFavoritos) {
    localStorage.setItem(CHAVE_STORAGE, JSON.stringify(listaFavoritos));
    atualizarContadorFavoritos();
}

function atualizarContadorFavoritos() {
    const favoritos = obterFavoritos();
    contadorSalvos.textContent = favoritos.length;
}

function alternarFavorito(cursoId) {
    const favoritos = obterFavoritos();
    const indiceExistente = favoritos.findIndex(item => item.id === cursoId);

    if (indiceExistente !== -1) {
        favoritos.splice(indiceExistente, 1);
    } else {
        const cursoSelecionado = cursosAtuais.find(item => item.id === cursoId);
        if (cursoSelecionado) {
            favoritos.push(cursoSelecionado);
        }
    }

    salvarFavoritosNoStorage(favoritos);
    renderizarCursos(cursosAtuais, gridCursos);
    renderizarFavoritos();
}

// =========================================================================
// 4. VALIDAÇÃO DE ENTRADA EM JAVASCRIPT (Mínimo 3 caracteres / Não vazio)
// =========================================================================
function validarCampoBusca(valor) {
    const termoLimpo = valor.trim();

    if (termoLimpo === "") {
        exibirErroValidacao("O campo de busca não pode ficar vazio. Digite um tema ou livro para pesquisar.");
        return false;
    }

    if (termoLimpo.length < 3) {
        exibirErroValidacao("Digite pelo menos 3 caracteres para realizar a busca na biblioteca.");
        return false;
    }

    limparErroValidacao();
    return true;
}

function exibirErroValidacao(textoErro) {
    mensagemErro.textContent = textoErro;
    searchWrapper.classList.add("input-invalido");
    inputBusca.focus();
}

function limparErroValidacao() {
    mensagemErro.textContent = "";
    searchWrapper.classList.remove("input-invalido");
}

// =========================================================================
// 5. CONSUMO DA API JSON OPEN LIBRARY COM FETCH E ASYNC/AWAIT
// =========================================================================
async function buscarCursosNaAPI(termoBusca) {
    const queryFormatada = encodeURIComponent(termoBusca.trim());
    // Endpoint oficial de busca da Open Library com parâmetros 'q' e 'limit'
    const urlEndpoint = `https://openlibrary.org/search.json?q=${queryFormatada}&limit=9`;

    statusApi.textContent = `Buscando materiais e livros sobre "${termoBusca}"...`;
    gridCursos.innerHTML = "";

    try {
        const resposta = await fetch(urlEndpoint);

        if (!resposta.ok) {
            throw new Error(`Falha na comunicação com a Open Library (Status: ${resposta.status})`);
        }

        const dadosJson = await resposta.json();

        // Na Open Library, o array de resultados fica dentro da propriedade 'docs'
        const listaResultados = dadosJson.docs || [];
        cursosAtuais = listaResultados.map(item => new Curso(item));

        if (cursosAtuais.length === 0) {
            statusApi.textContent = `Nenhum material encontrado para "${termoBusca}". Tente outro tema (ex: javascript, python, leadership).`;
            return;
        }

        statusApi.textContent = `Exibindo ${cursosAtuais.length} materiais recomendados para "${termoBusca}":`;
        renderizarCursos(cursosAtuais, gridCursos);

    } catch (erro) {
        statusApi.textContent = `Erro ao carregar dados da API: ${erro.message}`;
    }
}

// =========================================================================
// 6. MANIPULAÇÃO DO DOM E RENDERIZAÇÃO DOS CARDS
// =========================================================================
function renderizarCursos(listaCursos, containerDestino) {
    containerDestino.innerHTML = "";
    const favoritos = obterFavoritos();

    listaCursos.forEach(curso => {
        const jaEstaSalvo = favoritos.some(fav => fav.id === curso.id);

        const card = document.createElement("article");
        card.className = "curso-card";

        const tagsHtml = curso.tags
            .map(tag => `<span class="tag-badge">${tag}</span>`)
            .join("");

        card.innerHTML = `
            <img src="${curso.imagem}" alt="Capa de ${curso.titulo}" class="curso-capa" loading="lazy">
            <div class="curso-corpo">
                <div class="curso-meta">
                    <span><i class="fa-solid fa-user-tie"></i> ${curso.instrutor}</span>
                    <span><i class="fa-regular fa-calendar"></i> ${curso.duracao}</span>
                </div>
                <h3 class="curso-titulo">${curso.titulo}</h3>
                <p class="curso-descricao">${curso.descricao}</p>
                <div class="curso-tags">${tagsHtml}</div>
            </div>
            <div class="curso-rodape">
                <button type="button" class="btn-card btn-salvar ${jaEstaSalvo ? "salvo" : ""}" data-id="${curso.id}">
                    <i class="fa-solid ${jaEstaSalvo ? "fa-check" : "fa-bookmark"}"></i>
                    ${jaEstaSalvo ? "Salvo" : "Favoritar"}
                </button>
                <a href="${curso.link}" target="_blank" rel="noopener noreferrer" class="btn-card btn-acessar">
                    Ver material <i class="fa-solid fa-arrow-up-right-from-square"></i>
                </a>
            </div>
        `;

        const btnFavoritar = card.querySelector(".btn-salvar");
        btnFavoritar.addEventListener("click", () => {
            alternarFavorito(curso.id);
        });

        containerDestino.appendChild(card);
    });
}

function renderizarFavoritos() {
    const favoritos = obterFavoritos();

    if (favoritos.length === 0) {
        gridSalvos.innerHTML = `
            <p class="terms-text" style="grid-column: 1 / -1; font-size: 16px;">
                Você ainda não salvou nenhum material nos favoritos. Volte para "Explorar Cursos" e clique em <strong>Favoritar</strong>.
            </p>
        `;
        return;
    }

    renderizarCursos(favoritos, gridSalvos);
}

// =========================================================================
// 7. CONTROLE DE ABAS SPA E EVENTOS DA INTERFACE
// =========================================================================
function mostrarAba(abaSelecionada) {
    if (abaSelecionada === "explorar") {
        areaCursos.classList.remove("escondido");
        secaoHero.classList.remove("escondido");
        areaSalvos.classList.add("escondido");

        tabExplorar.classList.add("ativo");
        tabSalvos.classList.remove("ativo");
    } else if (abaSelecionada === "salvos") {
        areaCursos.classList.add("escondido");
        secaoHero.classList.add("escondido");
        areaSalvos.classList.remove("escondido");

        tabSalvos.classList.add("ativo");
        tabExplorar.classList.remove("ativo");

        renderizarFavoritos();
    }
}

formBusca.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const termoDigitado = inputBusca.value;

    if (validarCampoBusca(termoDigitado)) {
        botoesCategorias.forEach(btn => btn.classList.remove("ativo"));
        buscarCursosNaAPI(termoDigitado);
    }
});

inputBusca.addEventListener("input", () => {
    if (inputBusca.value.trim().length >= 3) {
        limparErroValidacao();
    }
});

botoesCategorias.forEach(botao => {
    botao.addEventListener("click", () => {
        botoesCategorias.forEach(btn => btn.classList.remove("ativo"));
        botao.classList.add("ativo");

        const tagSelecionada = botao.getAttribute("data-tag");
        inputBusca.value = tagSelecionada;
        limparErroValidacao();
        buscarCursosNaAPI(tagSelecionada);
    });
});

tabExplorar.addEventListener("click", (e) => {
    e.preventDefault();
    mostrarAba("explorar");
});

tabSalvos.addEventListener("click", (e) => {
    e.preventDefault();
    mostrarAba("salvos");
});

btnLimparFavoritos.addEventListener("click", () => {
    localStorage.removeItem(CHAVE_STORAGE);
    atualizarContadorFavoritos();
    renderizarFavoritos();
    renderizarCursos(cursosAtuais, gridCursos);
});

// =========================================================================
// 8. INICIALIZAÇÃO AUTOMÁTICA
// =========================================================================
atualizarContadorFavoritos();
buscarCursosNaAPI("javascript");