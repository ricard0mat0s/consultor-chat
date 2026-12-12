# Consultor de Consórcio — onboarding Nocorp

Projeto de treinamento para os trainees da Nocorp.

## O que vamos construir

Um chat onde o cliente conversa com uma IA sobre consórcio de motos. A IA tira dúvidas, descobre que tipo de moto a pessoa quer e quanto ela pode pagar por mês, e no fim sugere uma moto do nosso catálogo.

## O que você vai praticar

- Criar uma API com NestJS e Prisma
- Subir banco de dados e Redis com Docker
- Processar tarefas em segundo plano com uma fila (BullMQ)
- Montar um fluxo de IA no n8n
- Ligar um frontend a tudo isso

## Como funciona, em resumo

1. O cliente manda uma mensagem pelo chat.
2. A API salva a mensagem e responde **na hora**, sem esperar a IA.
3. Um trabalho entra na fila para gerar a resposta.
4. O n8n processa esse trabalho: lê a conversa, consulta as motos e chama a IA.
5. A resposta da IA é salva no banco.
6. O frontend pergunta de tempos em tempos se chegou resposta nova e mostra no chat.

Os detalhes de cada passo (quem chama quem, o que acontece quando algo falha) são o que vocês vão desenhar na [primeira entrega](#primeira-entrega-fluxo-e-der).

## Conceitos importantes

**Fila e processamento em segundo plano.** Uma IA pode levar vários segundos para responder. Em vez de deixar o cliente esperando, a API coloca um pedido de trabalho numa fila e responde na hora. Outro processo, o *worker*, pega os pedidos da fila e executa. Aqui a fila é o BullMQ, que guarda os pedidos no Redis.

**Run.** Cada vez que o sistema vai gerar uma resposta da IA, ele cria um *run*: um registro no banco que representa aquela execução e guarda em que pé ela está (por exemplo: na fila, processando, concluído, falhou). Os estados exatos são vocês que definem.

**Idempotência.** Uma operação é idempotente quando fazer duas vezes dá o mesmo resultado que fazer uma vez. Pense no botão do elevador: apertar cinco vezes não chama cinco elevadores. Aqui isso importa porque o mesmo run pode ser processado mais de uma vez, seja porque a fila tentou de novo depois de um erro, seja porque alguém reexecutou o fluxo no n8n. Mesmo assim, o cliente tem que receber **uma resposta só**.

**Polling.** O frontend pergunta para a API, a cada poucos segundos, se tem mensagem nova. É simples e resolve bem para começar.

## O que precisa existir

### Docker

- [x] Um `docker-compose.yml` que sobe Postgres, Redis e n8n com um comando
- [x] Os dados não somem quando os containers são recriados
- [x] Senhas e chaves ficam no `.env`, fora do Git. O `.env.example` mostra quais variáveis existem

### Backend (NestJS + Prisma)

- [x] Cadastro e login, com a senha salva como hash (nunca em texto)
- [x] As rotas do chat só funcionam para quem está logado, e cada cliente só vê a própria conversa
- [x] Tabelas para usuários, mensagens e runs (o resto do modelo é com vocês)
- [ ] A lista de motos fica num arquivo JSON fixo, como um `products.json` na raiz do repositório ou dentro da `api/`. São pelo menos 10 motos fictícias de categorias diferentes (street, trail, scooter...), cada uma com nome, categoria, prazo e valor da parcela
- [x] Uma rota que recebe a mensagem do cliente, salva, coloca o trabalho na fila e responde **201 na hora**
- [ ] Se o processamento der erro, a fila tenta de novo algumas vezes. Se continuar falhando, o run fica como "falhou" e o cliente vê isso no chat

### n8n

- [ ] Um fluxo que recebe um run e gera a resposta da IA
- [ ] Rodar o mesmo run duas vezes **não** gera duas respostas
- [ ] O fluxo exportado (JSON) fica salvo na pasta `n8n/` do repositório
- [ ] A chave da IA, entregue no início do onboarding, fica cadastrada como credencial no n8n e não vai para o Git

### Frontend

- [ ] Páginas de cadastro, login e chat
- [ ] O chat mostra o histórico ao abrir
- [ ] Polling para buscar respostas novas, sem duplicar mensagens na tela
- [ ] O chat mostra quando a IA está "pensando" e quando deu erro

### O que a IA deve perguntar e fazer

Vocês não precisam entender de consórcio. O conhecimento sobre o assunto vem do próprio modelo de IA, orientado pelo prompt que vocês escreverem. O que importa é que a IA siga estas regras.

**Antes de recomendar, a IA precisa saber:**

1. Que tipo de moto o cliente quer (ex.: street, trail, scooter)
2. Quanto ele pode pagar por mês

Se o cliente ainda não disse uma dessas coisas, a IA pergunta.

**Ao recomendar, a IA:**

- Sugere uma ou mais motos da lista que combinem com o tipo e caibam no valor
- Informa nome, prazo e valor da parcela exatamente como estão na lista
- Se nenhuma moto cabe no valor, avisa e mostra a opção mais próxima

**Durante toda a conversa, a IA:**

- Responde dúvidas simples sobre consórcio
- Nunca inventa moto nem valor
- Nunca promete quando o cliente vai ser sorteado ou conseguir a moto
- Se o assunto não for consórcio ou moto, puxa a conversa de volta

## Primeira entrega: fluxo e DER

Antes de programar, vocês entregam dois desenhos. Os dois são apresentados e revisados antes de começar o código.

### Desenho do fluxo

Feito no [Excalidraw](https://excalidraw.com). Ele precisa mostrar:

- Todas as partes (frontend, API, banco, fila, worker e n8n) e como elas se comunicam
- O caminho de uma mensagem, do clique em "enviar" até a resposta aparecer na tela
- Os estados de um run e quando ele passa de um para outro
- O que acontece quando algo dá errado

E precisa responder a estas perguntas:

1. Quando a API responde 200, o que já foi salvo e o que ainda não aconteceu?
2. Se o n8n estiver fora do ar, o que acontece com a mensagem do cliente?
3. Se o mesmo run for processado duas vezes, o que impede o cliente de receber duas respostas?
4. O cliente mandou duas mensagens seguidas antes de a IA responder. O que acontece?
5. Como o frontend sabe que chegou resposta nova?

Salvem o arquivo como `docs/fluxo.excalidraw` e exportem uma imagem em `docs/fluxo.png`.

### DER do banco

O DER (diagrama entidade-relacionamento) mostra as tabelas do banco, os campos principais de cada uma e como elas se relacionam. Pode ser feito no Excalidraw ou na ferramenta que vocês preferirem, como dbdiagram.io ou draw.io. Exportem uma imagem em `docs/der.png`.

No fim do projeto, atualizem os dois desenhos para eles ficarem iguais ao que foi construído.

## Decisões

Toda escolha que não está definida aqui vai em `docs/decisoes.md`, com uma ou duas frases explicando o porquê. Por exemplo: JWT ou cookie, React ou Next, worker junto da API ou separado.

## Como saber que está pronto

- [ ] Alguém que nunca viu o projeto consegue subir tudo seguindo o "Como rodar"
- [ ] Cadastro e login funcionam, e sem login não dá para acessar o chat
- [ ] Com o n8n desligado, a API continua respondendo 200 ao receber mensagens
- [ ] Ao religar o n8n, as mensagens pendentes são respondidas, ou aparecem como erro se passou do limite de tentativas
- [ ] Processar o mesmo run duas vezes gera uma resposta só
- [ ] A IA recomenda uma moto da lista com os valores certos
- [ ] Com um orçamento baixo demais, a IA avisa e mostra a opção mais próxima
- [ ] Com duas abas abertas, nenhuma mensagem aparece duplicada

## Extras (por etapa)

Cada extra parte do anterior, então a ordem importa.

### Extra 1: motos no banco

- [ ] A lista de motos sai do arquivo JSON e passa para uma tabela no banco
- [ ] Um seed preenche a tabela com as mesmas motos do JSON
- [ ] A IA passa a usar as motos do banco, e o JSON deixa de ser usado
- [ ] O DER ganha a nova tabela

### Extra 2: admin das motos

- [ ] Um usuário administrador é criado pelo seed
- [ ] O admin tem uma tela para listar, cadastrar, editar e excluir motos
- [ ] Só o admin acessa essas rotas. Um cliente comum recebe erro, mesmo chamando a API direto
- [ ] Uma moto alterada pelo admin já aparece atualizada na próxima resposta da IA

### Extra 3: guardrail da IA

Guardrail é uma verificação feita na resposta da IA antes de ela chegar ao cliente.

- [ ] Toda resposta da IA passa por uma verificação: se citar uma moto que não está cadastrada no banco, a resposta é barrada
- [ ] Uma resposta barrada não chega ao cliente. O que aparece no lugar dela é decisão de vocês, registrada em `docs/decisoes.md`
- [ ] O desenho do fluxo mostra onde essa verificação acontece
- [ ] Dá para demonstrar: forçar a IA a citar uma moto que não existe e mostrar que a resposta foi barrada

## Estrutura do repositório

```
.
├── api/                 # NestJS + Prisma
├── web/                 # frontend
├── n8n/                 # fluxos exportados
├── docs/
│   ├── fluxo.excalidraw
│   ├── fluxo.png
│   ├── der.png
│   └── decisoes.md
├── products.json        # lista de motos (pode ficar dentro da api/)
├── docker-compose.yml
├── .env.example
└── README.md
```

## Como rodar

### Pré-requisitos

- [Node.js](https://nodejs.org) (v20+ LTS) e npm
- [Docker](https://www.docker.com) e Docker Compose
- *(Opcional)* [Hurl](https://hurl.dev) para executar as requisições em `api/requests/`

### 1. Configurar variáveis de ambiente

Copie os arquivos de exemplo e preencha os valores necessários:

```bash
cp .env.example .env
cp api/.env.example api/.env
cp web/.env.example web/.env
```

- **`.env` (raiz / Docker Compose):** defina senhas e segredos (`POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `N8N_ENCRYPTION_KEY`, `N8N_WEBHOOK_SECRET`).
- **`api/.env`:** ajuste `DATABASE_URL` e `REDIS_PASSWORD` para baterem com o `.env` da raiz, gere um `JWT_SECRET` aleatório (32+ bytes) e configure `N8N_WEBHOOK_URL` com a URL do webhook do fluxo no n8n.
- **`web/.env`:** mantenha `VITE_API_BASE_URL=/api` em desenvolvimento local para usar o proxy do Vite para `http://localhost:3000`.

### 2. Subir infraestrutura (PostgreSQL, Redis e n8n)

Na raiz do repositório:

```bash
docker compose up -d
```

Verifique se os containers estão de pé:

```bash
docker compose ps
```

### 3. Configurar o fluxo no n8n

1. Acesse [http://localhost:5678](http://localhost:5678) e conclua o setup inicial (primeira execução).
2. Importe o fluxo salvo em `n8n/workflow.json`.
3. Configure a credencial da IA (ex.: OpenAI) no nó de modelo de chat.
4. Ative (publique) o fluxo e confirme que `N8N_WEBHOOK_URL` em `api/.env` aponta para a URL do nó **Webhook**.

### 4. Subir a API e o Worker (`api/`)

O worker do BullMQ roda integrado à API NestJS.

```bash
cd api
npm install
npm run prisma:generate
npm run prisma:migrate
npm run start:dev
```

A API ficará disponível em `http://localhost:3000` (usando o catálogo de motos em `api/products.json`).

### 5. Subir o Frontend (`web/`)

Em outro terminal:

```bash
cd web
npm install
npm run dev
```

O frontend ficará disponível em `http://localhost:5173`.

### 6. Rodar testes

```bash
# Testes unitários da API
cd api && npm test

# Testes E2E da API (requer PostgreSQL e Redis rodando)
cd api && npm run test:e2e

# Testes do frontend
cd web && npm test
```

*(Opcional)* Testar endpoints manualmente com Hurl (com a API rodando):

```bash
hurl --variables-file api/requests/dev.env api/requests/auth.hurl
hurl --variables-file api/requests/dev.env api/requests/message.hurl
```

## Links úteis

- [NestJS](https://docs.nestjs.com)
- [Filas no NestJS](https://docs.nestjs.com/techniques/queues)
- [Prisma](https://www.prisma.io/docs)
- [BullMQ](https://docs.bullmq.io)
- [n8n](https://docs.n8n.io)
- [Docker Compose](https://docs.docker.com/compose/)
- [Excalidraw](https://excalidraw.com)

## Apresentação final

Cada pessoa explica o fluxo usando o desenho e responde às perguntas da primeira entrega, sem abrir o código.
