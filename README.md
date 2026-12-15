<p align="center">
  <img src="assets/fismatvisual-logo-light.png" alt="FisMat Visual App Suite" width="520" />
</p>

<p align="center">
  <strong>Laboratório desktop gratuito e modular de visualizações interativas em Física e Matemática.</strong><br/>
  <a href="https://fismatvisual.com.br">fismatvisual.com.br</a> ·
  <a href="https://github.com/jeanjpimenta/fismatvisual/releases/latest">Releases & Instaladores</a> ·
  <a href="https://github.com/jeanjpimenta/fismatvisual/actions">GitHub Actions</a> ·
  <a href="https://github.com/jeanjpimenta/fismatvisual/issues">Sugestões & Bugs</a>
</p>

---

## Sobre o Projeto

O **FisMat Visual** é uma suíte de aplicativos desktop construída com **Tauri v2 (Rust + React + TypeScript + Three.js)** para tornar visíveis e interativos conceitos de **Física** e **Matemática**.

* **Hub Central (`FisMat Visual App Suite`):** gerencia, instala e atualiza todos os módulos do ecossistema diretamente via **GitHub Releases** (`suite-manifest.json`), com barra de progresso em MB e detecção automática de aplicativos já instalados no Windows e no Linux.
* **Abas separadas por área:** navegue entre **Todas**, **Física** e **Matemática**.
* **Conforto Visual:** modo **Claro Confortável** (tons de papel/marfim suave `#EFECE6` / `#F7F5F0`, sem branco estourado) por padrão, com alternância imediata para o **Modo Escuro** (*deep-space*).
* **Português (BR) nativo + i18n fácil:** toda a interface nasce em Português do Brasil, com dicionários JSON modulares para adicionar novos idiomas rapidamente.

---

## Downloads e Instaladores

Baixe a versão mais recente diretamente na página de [**GitHub Releases**](https://github.com/jeanjpimenta/fismatvisual/releases/latest):

| Aplicativo | Windows (`.msi` / `.exe`) | Linux (`.deb` / `.AppImage`) | Status |
| :--- | :--- | :--- | :--- |
| **FisMat Visual App Suite (Hub)** | [Baixar última Release](https://github.com/jeanjpimenta/fismatvisual/releases/latest) | [Baixar última Release](https://github.com/jeanjpimenta/fismatvisual/releases/latest) | Disponível (`v1.0.0`) |
| **FisMat Explorador de Funções** | [Baixar última Release](https://github.com/jeanjpimenta/fismatvisual/releases/latest) | [Baixar última Release](https://github.com/jeanjpimenta/fismatvisual/releases/latest) | Disponível (`v0.1.0`) |

> **Dica:** Ao instalar apenas o **FisMat Visual App Suite**, você pode baixar, instalar e atualizar qualquer módulo da suíte com 1 clique diretamente dentro do Hub.

---

## O que cada aplicativo faz

### Matemática (`Matematica/`)

#### 1. FisMat Explorador de Funções (`Matematica/fismat-funcoes`) — *Disponível (`v0.1.0`)*
Laboratório 3D de cálculo multivariável para superfícies $z = f(x, y)$:
* **Motor 3D WebGL (Three.js):** triangulação em grade regular que omite pontos indefinidos (como $\sqrt{-1}$, $\ln(0)$ ou divisão por zero) sem ligar lacunas artificiais.
* **10 funções pré-configuradas:** *Gaussiana + onda*, *Colina gaussiana*, *Paraboloide*, *Sela*, *Paisagem senoidal*, *Chapéu mexicano*, *Rosenbrock*, *Himmelblau*, *Ondulação (Ripple)* e *Onda paramétrica $a\cdot\operatorname{sen}(bx)\cdot\cos(cy)$*.
* **Expressões personalizadas:** parser matemático seguro suportando `x`, `y`, parâmetros livres `a`, `b`, `c`, constantes `pi`/`π`/`e`, multiplicação implícita (`2x`, `sen(x)cos(y)`), potências `^` e funções (`sqrt`, `exp`, `ln`/`log`, `sen`/`sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `sinh`, `cosh`, `tanh`, `abs`).
* **Parâmetros animados:** controles deslizantes para `a`, `b`, `c` com animação contínua configurável (*De*, *Até*, *Velocidade*).
* **Ponto selecionado $P(x_0, y_0, f(x_0, y_0))$:** clique diretamente na superfície 3D (ou use os sliders) para mover a esfera dourada e acompanhar a projeção vertical no plano $xy$ e a leitura numérica em tempo real.
* **Camadas & Câmera:** *Cores por altura* vs. *Jade sólido*, *Superfície sólida*, *Malha (Wireframe)*, *Eixos*, *Grade no plano $xy$*, *Curvas de nível* (na superfície e projetadas no plano $xy$), presets de câmera (*Perspectiva*, *Topo*, *Lateral*, *Focar P*, *Resetar Vista*) e **Modo Apresentação (`Esc`)**.

#### Módulos de Matemática planejados
* **FisMat Hiperespaço 4D:** rotação de tesseratos e politopos 4D em tempo real, seções transversais e projeções estereográficas.
* **FisMat Variedades & Topologia:** seções de variedades de Calabi-Yau, superfícies mínimas, garrafas de Klein, fitas de Möbius e nós tóricos.
* **FisMat Fractais & Cálculo:** atratores estranhos (Lorenz, Rössler), conjuntos de Mandelbrot/Julia, gradiente, rotacional e campos vetoriais.

---

### Física (`Fisica/`)

#### Módulos de Física planejados
* **FisMat Mecânica & Órbitas:** gravitação, órbitas keplerianas, pêndulos duplos caóticos e retratos no espaço de fase.
* **FisMat Ondas & Cordas:** modos vibracionais, harmônicos, interferência de ondas, efeito Doppler e pacotes de ondas quânticas.
* **FisMat Eletromagnetismo:** linhas de campo elétrico e magnético em 3D, equipotenciais e força de Lorentz.

---

## Estrutura do Repositório

```text
fismatvisual/
├── fismatvisual-suite/          # Hub central (Tauri v2 + React + Rust)
├── Matematica/
│   └── fismat-funcoes/          # Explorador de Funções 3D (Tauri v2 + Three.js)
├── Fisica/                      # Módulos de Física
├── assets/                      # Logos 3D em PNG transparente e favicons (.ico/.png)
├── scripts/                     # Scripts utilitários (geração de ícones/assets)
├── suite-manifest.json          # Manifesto base de catálogo e versões
└── .github/workflows/
    ├── ci-verify.yml            # Verificação de build (Windows + Linux) em push/PR
    └── release-suite.yml        # Build automático (.msi, .exe, .deb, .AppImage) + Release
```

---

## Desenvolvimento Local

**Pré-requisitos:** Node.js 24+, Rust (`rustup` / `cargo`) e dependências Tauri v2 para o seu sistema operacional.

```powershell
# Rodar o Hub central em modo desenvolvimento
cd fismatvisual-suite
npm install
npx tauri dev

# Rodar o Explorador de Funções em modo desenvolvimento
cd ..\Matematica\fismat-funcoes
npm install
npx tauri dev
```

### Tradução (i18n)
Os arquivos de idioma ficam em `src/i18n/` (ex.: [pt-BR.json](Matematica/fismat-funcoes/src/i18n/pt-BR.json) e [en-US.json](Matematica/fismat-funcoes/src/i18n/en-US.json)). Para adicionar um novo idioma, basta duplicar `pt-BR.json`, traduzir os textos mantendo as chaves e registrá-lo em `src/i18n/index.ts`.

### Publicação de Releases
Sempre que uma tag `v*` é enviada para o repositório (`git tag v1.0.1 && git push origin v1.0.1`), o workflow `release-suite.yml` compila os binários para Windows e Linux, atualiza o `suite-manifest.json` com os links dos artefatos e publica a Release automaticamente.

---

## Licença

Distribuído sob a licença **GNU GPL v3.0**.
