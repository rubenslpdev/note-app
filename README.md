# A Simple Note App

> Small moments. Lasting words.

![Apresentação do A Simple Note App](assets/imgs/note-app_presentation.jpg)

Um bloco de notas minimalista para o dia a dia. Escreva, organize com tags, fixe o que importa e encontre qualquer coisa em segundos — tudo direto no navegador, sem cadastro e sem depender de conexão depois da primeira visita.

**Acesse:** https://www.rubenslp.com.br/note-app/

---

## Por que usar

- **Sem conta, sem burocracia.** Abriu, escreveu, salvou.
- **Funciona offline.** Depois do primeiro carregamento, o app fica disponível mesmo sem internet.
- **Suas notas ficam no seu aparelho.** O conteúdo é gravado localmente no navegador (IndexedDB), não em um servidor.
- **Rápido e leve.** Interface enxuta, pensada para telas de celular.
- **Instalável.** Pode ser adicionado à tela inicial e aberto como um app comum, em tela cheia.

---

## As telas

### Estado vazio
Na primeira vez que você abre o app, ou quando ainda não há notas, aparece uma ilustração de boas-vindas com o botão **New note** — o ponto de partida para a primeira anotação.

### Suas notas
A tela inicial reúne tudo o que você escreveu:

- Barra de busca instantânea, que filtra enquanto você digita.
- Contador de notas em **All notes (NN)**.
- Cartões com número, data de criação, título e as duas primeiras linhas do texto.
- Notas fixadas aparecem primeiro; as demais seguem da mais recente para a mais antiga.

Tocar em um cartão abre a nota. Também é possível navegar pelo teclado (Tab e Enter/Espaço).

### Escrevendo uma nota
O editor tem campo de **tag**, **título** e um espaço de escrita com linhas guia. Enquanto você escreve, o contador de palavras é atualizado e o conteúdo é salvo automaticamente — não existe botão de "salvar" obrigatório, embora ele também esteja disponível.

Se você sair de uma nota nova ainda vazia, ela é descartada. Ao editar uma nota existente, os campos já vêm preenchidos.

### Lendo uma nota
A visualização mostra a data de criação, o título, a tag, o texto completo e a contagem de palavras. Nessa tela você pode:

- **Fixar/desafixar** a nota, mantendo-a no topo da lista.
- **Compartilhar** pelo menu nativo do sistema (WhatsApp, e-mail, mensagens etc.).
- **Editar** o conteúdo.
- **Excluir** a nota.

![Telas do app: estado vazio, lista de notas, editor e visualização](assets/imgs/note-app_presentation2.jpg)

---

## Gestos e atalhos

| Ação | Como fazer |
|---|---|
| Criar nota | Botão **New note** no rodapé |
| Abrir nota | Tocar no cartão |
| Buscar | Digitar na barra de busca |
| Excluir | Arrastar o cartão para a **direita** (badge vermelho) |
| Fixar/desafixar | Arrastar o cartão para a **esquerda** (badge azul) |
| Compartilhar | Ícone de compartilhar na tela da nota |
| Voltar | Botão de voltar no cabeçalho |

Os gestos de arrastar foram desenhados para não atrapalhar a rolagem vertical da lista. Ao arrastar, o ícone cresce conforme o movimento; solte depois do limite para confirmar ou antes para cancelar.

---

## Busca inteligente

A busca acontece em memória, sobre as notas já carregadas — por isso é instantânea. Ela ignora maiúsculas/minúsculas e acentos, então `cafe` encontra `café`. A consulta é aplicada ao título, ao corpo inteiro e à tag. Em buscas com várias palavras, todas precisam aparecer em algum desses campos.

---

## Seus dados

As notas são armazenadas no **IndexedDB do próprio navegador**, no seu aparelho. Não há login, sincronização entre dispositivos nem envio do conteúdo para servidores.

Alguns pontos importantes:

- Limpar os dados do site no navegador apaga as notas.
- O conteúdo não é compartilhado entre navegadores ou aparelhos diferentes.
- O app não substitui um backup: para guardar um texto importante em outro lugar, use o botão de compartilhar.

---

## Instalação

O app é um **PWA (Progressive Web App)**: você o acessa por uma URL e pode instalá-lo na tela inicial, sem loja de aplicativos.

**Link:** https://www.rubenslp.com.br/note-app/

> Requer HTTPS (o link acima já atende) e a primeira visita precisa ser feita com internet. Depois disso, o app abre offline.

### Android (Chrome, Edge, Samsung Internet)

1. Abra o link no navegador.
2. Toque no menu **⋮** (três pontos).
3. Escolha **Instalar app** ou **Adicionar à tela inicial**.
4. Confirme. O ícone do app aparece junto aos demais aplicativos.

Em alguns aparelhos, o próprio Chrome exibe um aviso de instalação na parte inferior da tela — basta tocar em **Instalar**.

### iPhone e iPad (Safari)

1. Abra o link no **Safari**.
2. Toque no botão **Compartilhar** (quadrado com seta para cima).
3. Escolha **Adicionar à Tela de Início**.
4. Confirme em **Adicionar**.

### Computador (Chrome ou Edge)

1. Abra o link.
2. Clique no ícone de instalação na barra de endereço (um monitor com uma seta) ou abra o menu do navegador e escolha **Instalar A Simple Note App**.
3. Confirme. O app abre em uma janela própria.

---

## Para desenvolvedores

### Stack

- HTML5, CSS3 e JavaScript puro (ES Modules) — sem frameworks.
- IndexedDB para persistência local.
- Service Worker para cache do app shell e funcionamento offline.
- Web Share API para compartilhamento nativo.
- Pointer Events para os gestos de arrastar.

### Estrutura do projeto

```text
note-app/
├── assets/
│   ├── fonts/              # Fontes locais (Bodoni Moda, DM Mono, Inter)
│   ├── icons/              # Ícones SVG e ícones PNG de instalação
│   └── imgs/               # Ilustrações e imagens do README
├── css/
│   └── style.css           # Estilos, safe areas e layout responsivo
├── docs/                   # Conceito, arquitetura, plano e status
├── js/
│   ├── app.js              # Router, controlador, autosave e gestos
│   ├── notesRepository.js  # Camada de acesso ao IndexedDB
│   ├── notesService.js     # Regras de negócio e ordenação
│   └── ui.js               # Renderização das telas
├── index.html              # Ponto de entrada
├── manifest.json           # Manifesto PWA
├── sw.js                   # Service Worker
└── README.md
```

### Arquitetura

A aplicação segue uma separação simples em três camadas:

1. **UI (`ui.js`)** — funções que montam o DOM de cada tela.
2. **Controlador (`app.js`)** — navegação entre telas, eventos, debounce de autosave, busca e gestos.
3. **Serviço e repositório (`notesService.js` / `notesRepository.js`)** — regras de negócio e acesso ao IndexedDB.

Essa divisão mantém o armazenamento isolado: trocar o IndexedDB por uma API futura exige mudanças apenas na camada de repositório.

### Modelo de dados

```json
{
  "id": "uuid",
  "content": "\n18/11/2026 - 20:40\n\n",
  "tag": "pessoal",
  "createdAt": 1795038000000,
  "updatedAt": 1795038000000,
  "pinned": false,
  "deleted": false,
  "deletedAt": null
}
```

- O campo `content` guarda o cabeçalho de data, o título e o corpo em texto puro.
- A tag é um campo separado.
- A exclusão é lógica (`deleted: true`), o que permite evolução futura sem perder dados.
- A data exibida no cartão vem de `createdAt`; a ordenação usa `updatedAt`.

### Autosave

O conteúdo é salvo 500 ms após a última tecla. Além disso, há salvamento imediato quando:

- o app vai para segundo plano (`visibilitychange`);
- a página é descarregada (`pagehide`);
- o usuário sai pelo botão de voltar;
- o botão **Save note** é acionado.

As gravações passam por uma fila serializada, evitando transações concorrentes no IndexedDB.

### Service Worker e cache

O app shell é pré-cacheado na instalação. Requisições de navegação usam rede com fallback para o cache; os demais arquivos usam cache primeiro. Ao alterar CSS, JS ou imagens, atualize a constante `CACHE_NAME` em `sw.js` para invalidar o cache antigo.

> O Service Worker só funciona em HTTPS ou em `localhost`. Abrir o projeto via `file://` não ativa o modo offline nem a instalação.

### Rodando localmente

```bash
cd note-app
python3 -m http.server 8765
```

Depois abra `http://localhost:8765`. Para testar a instalação e o comportamento offline, use um perfil de navegador persistente (o modo anônimo pode recusar a instalação).

### Verificações rápidas

- Criar uma nota, recarregar a página e confirmar que ela continua lá.
- Digitar e fechar o app antes dos 500 ms — a nota deve persistir ao voltar.
- Buscar com e sem acento, em maiúsculas e minúsculas.
- Arrastar cartões para os dois lados e conferir que a rolagem vertical segue normal.
- Desligar a rede e reabrir o app instalado.

---

## Documentação interna

- `docs/CONCEPT.md` — conceito e especificação funcional.
- `docs/ARCHITECTURE.md` — decisões técnicas e riscos.
- `docs/PLAN.md` — roadmap por fases.
- `docs/STATUS.md` — estado atual do projeto e próximos passos.
