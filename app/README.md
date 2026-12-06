# Repair Girls — App

Aplicativo das **Repair Girls**: clientes mulheres pedem reparos domésticos e profissionais mulheres recebem, negociam e concluem as demandas. O site original continua intacto; este app vive na pasta `app/` e na branch `repair-girls-app`.

## O que já funciona

- Cadastro com dois tipos de conta: **cliente** e **profissional**, com declaração de que a usuária é mulher.
- Cliente: perfil igual ao site (nome, foto, telefone, localização, GPS).
- Profissional: foto, área de atuação, área de atendimento, anos de experiência, serviços realizados e feedbacks das clientes.
- Aba **Cursos** no perfil da profissional, com 6 cursos de reparos domésticos e compra simulada (R$ 28–80).
- Aba **Demandas** no painel da profissional: a cliente cria um pedido, o bot avisa profissionais compatíveis, a profissional pode propor preço, aceitar pelo valor sugerido ou recusar. A cliente aceita/recusa a proposta.
- Após o serviço concluído, a cliente avalia a profissional e isso atualiza serviços realizados, nota e feedbacks automaticamente.
- Endereço completo da cliente só aparece para a profissional depois do aceite.
- Avisos dentro do app (notificações) para novas demandas, propostas e conclusões.
- Versão web em `app/www/` e APK Android gerado pelo GitHub Actions.

## Contas de demonstração

| Tipo | E-mail | Senha |
|------|--------|-------|
| Cliente | `cliente@repairgirls.app` | `demo123` |
| Profissional 1 | `pro@repairgirls.app` | `demo123` |
| Profissional 2 | `pro2@repairgirls.app` | `demo123` |

> No modo demo, os dados ficam no navegador/celular (localStorage). Para testar cliente e profissional no mesmo aparelho, use navegadores/abas diferentes ou o app e a versão web.

## Como testar (versão web)

```bash
cd app/www
python -m http.server 8080
```

Abra `http://localhost:8080` e siga o roteiro abaixo.

### Roteiro rápido

1. **Cliente** (`cliente@repairgirls.app` / `demo123`) → faça login → aba **Novo pedido** → escolha "Reparos Gerais", bairro "Centro", endereço completo, data/período e descrição → **Publicar pedido**.
2. **Profissional** (`pro@repairgirls.app` / `demo123`) → login → vai direto para o painel da profissional → aba **Demandas** → você verá o pedido se serviço e região forem compatíveis.
3. A profissional pode **Enviar contraproposta** (digite um valor), **Aceitar pelo preço sugerido** ou **Recusar**.
4. Volte à conta da cliente → a demanda aparece como **Proposta enviada** → **Aceitar proposta**.
5. A profissional vê o **endereço completo** e pode **Concluir serviço**.
6. A cliente avalia com estrelas e comentário → o perfil da profissional atualiza serviços, nota e feedbacks.

## O que ainda é simulado

- **Pagamento dos cursos**: botão "Adquirir" registra a compra sem cobrar.
- **Pagamento dos serviços**: não há cobrança real; o preço é só combinado entre cliente e profissional.
- **Verificação de identidade**: existe a declaração no cadastro, mas não há validação de documento.
- **Backend**: por padrão o app usa `localStorage` (modo demo). O Supabase está preparado, mas precisa ser configurado para dados compartilhados entre aparelhos.

## APK Android pelo GitHub Actions

O workflow `.github/workflows/android-apk.yml` gera o APK automaticamente ao fazer push na branch `repair-girls-app`.

1. Faça push da branch para o GitHub.
2. Abra a aba **Actions** do repositório.
3. Clique no workflow **Build Repair Girls APK**.
4. Quando terminar, baixe o artefato `repair-girls-apk`.
5. No celular Android, ative "instalar apps de fontes desconhecidas" e instale o `app-debug.apk`.

## Ativando o Supabase (opcional, recomendado para demo real)

1. Crie uma conta gratuita em https://supabase.com.
2. Crie um projeto e rode o arquivo `app/supabase/schema.sql` no **SQL Editor**.
3. Em **Project Settings → API**, copie a **URL** e a chave **anon public**.
4. Cole em `app/www/js/config.js`:

```js
supabaseUrl: 'https://SEU-PROJETO.supabase.co',
supabaseAnonKey: 'SUA-CHAVE-ANON',
useSupabase: true
```

5. Para o bot automático no Supabase, faça deploy da função:

```bash
supabase functions deploy demand-bot
```

E agende-a no painel do Supabase (Database → Cron) ou via GitHub Actions chamando a URL da função com o header `x-bot-secret`.

> Enquanto `useSupabase` estiver `false`, tudo funciona em modo demo local — perfeito para apresentar o projeto.

## Estrutura

```
app/
  www/                 # versão web do app (HTML/CSS/JS)
  android/             # projeto Android (Capacitor)
  ios/                 # projeto iOS (Capacitor)
  supabase/            # schema + função do bot
  package.json         # scripts npm
  capacitor.config.json
```

## Comandos úteis

```bash
cd app
npm install
npm run sync      # copia web → android/ios
npm run android   # abre no Android Studio
npm run ios       # abre no Xcode (macOS)
```
