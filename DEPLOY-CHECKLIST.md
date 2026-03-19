# Checklist Deploy Vercel - Alpha Cash 2.0

## Antes do Deploy

- [x] Build local funciona sem erros (`npm run build`)
- [x] `.env.example` criado em `/frontend`
- [x] `.gitignore` inclui `.env*` e `.vercel`
- [ ] Commit e push no GitHub (branch main)

## Configurar na Vercel

| Campo | Valor |
|---|---|
| **Framework Preset** | Next.js |
| **Root Directory** | `frontend` |
| **Build Command** | `npm run build` |
| **Output Directory** | `.next` |

### Variáveis de Ambiente (obrigatórias)

| Variável | Onde obter |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API |
| `GEMINI_API_KEY` | Google AI Studio |
| `NEXT_PUBLIC_API_URL` | `/api` (sem URL base) |
| `BACKEND_URL` | URL do backend Fastify deployado* |

> ⚠️ **BACKEND_URL**: As features de IA, alertas e perfil dependem do backend
> Fastify (`/supafinance`). Ele precisa ser deployado separadamente (ex: Railway,
> Render) e a URL configurada aqui.

## Após Deploy

- [ ] Testar URL de produção
- [ ] Cadastro de novo usuário funciona
- [ ] Login funciona
- [ ] Dashboard carrega dados
- [ ] Import de extrato funciona
- [ ] Painel `/admin` acessível (sitegentech@gmail.com)
- [ ] Feedbacks aparecem em `/admin/feedbacks`
- [ ] Testar em mobile

## Domínio Customizado (opcional)

- [ ] Adicionar domínio em Vercel → Domains
- [ ] Configurar DNS no registrador
- [ ] SSL gerado automaticamente pela Vercel
