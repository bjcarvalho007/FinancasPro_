export type AdminEmailCategory = 'onboarding' | 'assinatura' | 'promocao' | 'relacionamento';

export type AdminEmailTemplateId =
  | 'new_user_welcome'
  | 'trial_midpoint_tips'
  | 'expiring_soon'
  | 'expired'
  | 'premium_expiring_soon'
  | 'premium_expired'
  | 'payment_approved'
  | 'promotional'
  | 'promo_quarterly_semiannual'
  | 'inactive_reengagement'
  | 'feedback_request'
  | 'app_update_news';

export interface AdminEmailTemplateDef {
  id: AdminEmailTemplateId;
  category: AdminEmailCategory;
  categoryLabel: string;
  badge: string;
  title: string;
  shortDesc: string;
  accent: 'cyan' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'sky';
  build: (params: {
    name: string;
    dataVencimento?: string;
    promoHighlight?: string;
    customUpdateNote?: string;
  }) => { subject: string; body: string };
}

const APP_URL = 'https://www.financaspro.solutions/';

function formatBrDate(dateStr?: string): string {
  if (!dateStr) return '';
  const parsed = Date.parse(dateStr);
  if (Number.isNaN(parsed)) return '';
  return new Date(parsed).toLocaleDateString('pt-BR');
}

export const ADMIN_EMAIL_TEMPLATES: AdminEmailTemplateDef[] = [
  {
    id: 'new_user_welcome',
    category: 'onboarding',
    categoryLabel: 'Boas-vindas',
    badge: 'Novo Usuário',
    title: 'Boas-vindas Direto (Primeiros Passos)',
    shortDesc: 'Recepção imediata e objetiva com os 3 primeiros passos para começar no painel.',
    accent: 'cyan',
    build: ({ name }) => ({
      subject: '👋 Bem-vindo(a) ao FinançasPro! Comece em 2 minutos',
      body:
        `Olá, ${name}!\n\n` +
        `Seja bem-vindo(a) ao FinançasPro. Sua conta já está ativa!\n\n` +
        `Para organizar seu mês ainda hoje:\n` +
        `1. Informe sua Renda Base e Saldo Inicial no painel.\n` +
        `2. Cadastre suas contas fixas, gastos variáveis e parcelamentos.\n` +
        `3. Ative os alertas do Radar do Dia para não perder nenhum vencimento.\n\n` +
        `Acesse agora:\n${APP_URL}\n\n` +
        `Qualquer dúvida, basta responder este e-mail.\n\n` +
        `Abraço,\nEquipe FinançasPro`
    })
  },
  {
    id: 'trial_midpoint_tips',
    category: 'onboarding',
    categoryLabel: 'Boas-vindas',
    badge: 'Dica Rápida',
    title: 'Aproveite Melhor Seu Teste Grátis',
    shortDesc: 'Mostra cobranças a receber, metas e radar do dia para engajar quem acabou de entrar.',
    accent: 'sky',
    build: ({ name }) => ({
      subject: '💡 3 recursos do FinançasPro para facilitar sua semana',
      body:
        `Olá, ${name}!\n\n` +
        `Passando rápido para compartilhar 3 funções que mais economizam tempo no FinançasPro:\n\n` +
        `• Radar do Dia: mostra contas vencendo hoje e nos próximos dias.\n` +
        `• Cobranças a Receber: controle quem te deve e cobre pelo WhatsApp em 1 clique.\n` +
        `• Parcelamentos e Metas: acompanhe quanto falta para quitar e quanto já poupou.\n\n` +
        `Entre no seu painel:\n${APP_URL}\n\n` +
        `Equipe FinançasPro`
    })
  },
  {
    id: 'expiring_soon',
    category: 'assinatura',
    categoryLabel: 'Assinatura',
    badge: 'Teste Vencendo',
    title: 'Teste Gratuito Prestes a Vencer',
    shortDesc: 'Aviso direto para usuários nos últimos dias do teste grátis escolherem um plano.',
    accent: 'amber',
    build: ({ name }) => ({
      subject: '⏳ Seu teste gratuito do FinançasPro termina em breve',
      body:
        `Olá, ${name}!\n\n` +
        `Seu período de teste gratuito do FinançasPro está nos últimos dias.\n\n` +
        `Para não perder seu histórico e continuar com o controle completo das suas contas, ative o Plano Premium a partir de R$ 11,99/mês.\n\n` +
        `Libere agora pelo link:\n${APP_URL}\n\n` +
        `Equipe FinançasPro`
    })
  },
  {
    id: 'expired',
    category: 'assinatura',
    categoryLabel: 'Assinatura',
    badge: 'Teste Expirado',
    title: 'Teste Gratuito Expirado (Reativar)',
    shortDesc: 'Chamada direta para desbloquear a conta após o fim dos 5 dias grátis.',
    accent: 'rose',
    build: ({ name }) => ({
      subject: '🚨 Seu teste no FinançasPro acabou — reative seu acesso',
      body:
        `Olá, ${name}!\n\n` +
        `Seu período de teste gratuito encerrou, mas todos os seus dados continuam salvos com segurança.\n\n` +
        `Ative o Plano Premium por R$ 11,99/mês (ou escolha o plano de 3 ou 6 meses) e volte a acessar na hora:\n${APP_URL}\n\n` +
        `Se precisar de ajuda com o pagamento, responda este e-mail.\n\n` +
        `Equipe FinançasPro`
    })
  },
  {
    id: 'premium_expiring_soon',
    category: 'assinatura',
    categoryLabel: 'Assinatura',
    badge: 'Renovação Pro',
    title: 'Plano Premium Prestes a Vencer',
    shortDesc: 'Lembra o assinante da data de vencimento para renovar sem interrupções.',
    accent: 'emerald',
    build: ({ name, dataVencimento }) => {
      const formatted = formatBrDate(dataVencimento);
      const vencLine = formatted ? ` (vencimento em ${formatted})` : '';
      return {
        subject: '⚠️ Sua assinatura FinançasPro está vencendo — renove em 1 clique',
        body:
          `Olá, ${name}!\n\n` +
          `Sua assinatura Premium do FinançasPro está próxima do vencimento${vencLine}.\n\n` +
          `Renove antes da data para manter seus alertas, metas, cobranças e lançamentos funcionando sem pausa (R$ 11,99/mês ou planos de 3 e 6 meses).\n\n` +
          `Renovar agora:\n${APP_URL}\n\n` +
          `Se você já renovou, pode desconsiderar esta mensagem.\n\n` +
          `Obrigado pela confiança!\nEquipe FinançasPro`
      };
    }
  },
  {
    id: 'premium_expired',
    category: 'assinatura',
    categoryLabel: 'Assinatura',
    badge: 'Plano Expirado',
    title: 'Plano Premium Expirado (Retorno Rápido)',
    shortDesc: 'Direto ao ponto para assinantes que deixaram o plano vencer recentemente.',
    accent: 'rose',
    build: ({ name, dataVencimento }) => {
      const formatted = formatBrDate(dataVencimento);
      const vencInfo = formatted ? ` em ${formatted}` : '';
      return {
        subject: '🔔 Seu Plano Premium do FinançasPro expirou — volte agora',
        body:
          `Olá, ${name}!\n\n` +
          `Notamos que o seu Plano Premium expirou${vencInfo}.\n\n` +
          `Seus lançamentos, metas e histórico financeiro continuam intactos aguardando você. Reative sua assinatura em menos de 1 minuto (planos a partir de R$ 11,99/mês):\n${APP_URL}\n\n` +
          `Qualquer dúvida sobre renovação, estou por aqui.\n\n` +
          `Equipe FinançasPro`
      };
    }
  },
  {
    id: 'payment_approved',
    category: 'assinatura',
    categoryLabel: 'Assinatura',
    badge: 'Confirmação',
    title: 'Pagamento Aprovado & Acesso Liberado',
    shortDesc: 'Confirma a ativação do plano pago e agradece a confiança do assinante.',
    accent: 'emerald',
    build: ({ name, dataVencimento }) => {
      const formatted = formatBrDate(dataVencimento);
      const validadeMsg = formatted ? `\n• Validade atual do acesso: até ${formatted}` : '';
      return {
        subject: '✅ Pagamento confirmado! Seu FinançasPro Premium está ativo',
        body:
          `Olá, ${name}!\n\n` +
          `Confirmamos seu pagamento e o seu acesso ao FinançasPro Premium já está 100% liberado!${validadeMsg}\n\n` +
          `Agora você pode usar sem limites o controle mensal, cobranças a receber, metas, gráficos e relatórios em PDF.\n\n` +
          `Acessar painel:\n${APP_URL}\n\n` +
          `Bom proveito!\nEquipe FinançasPro`
      };
    }
  },
  {
    id: 'promotional',
    category: 'promocao',
    categoryLabel: 'Promoção',
    badge: 'Oferta Admin',
    title: 'Promoção Especial (Envio do Admin)',
    shortDesc: 'Campanha promocional direta lançada pelo admin com destaque personalizável.',
    accent: 'indigo',
    build: ({ name, promoHighlight }) => {
      const offerText = promoHighlight?.trim()
        ? promoHighlight.trim()
        : 'Condição especial por tempo limitado: garanta seu acesso Premium a partir de R$ 11,99/mês (ou planos de 3 e 6 meses com liberação imediata).';
      return {
        subject: '🔥 Condição Promocional Exclusiva no FinançasPro para você',
        body:
          `Olá, ${name}!\n\n` +
          `Preparamos uma condição especial para você liberar ou renovar seu FinançasPro Premium hoje:\n\n` +
          `${offerText}\n\n` +
          `Garanta agora mesmo antes do encerramento da oferta:\n${APP_URL}\n\n` +
          `Se precisar de ajuda para ativar, responda este e-mail.\n\n` +
          `Equipe FinançasPro`
      };
    }
  },
  {
    id: 'promo_quarterly_semiannual',
    category: 'promocao',
    categoryLabel: 'Promoção',
    badge: '3 e 6 Meses',
    title: 'Oferta Planos 3 Meses e 6 Meses',
    shortDesc: 'Incentiva pacotes trimestral (R$ 35,97) e semestral (R$ 71,94) com renovação automática.',
    accent: 'amber',
    build: ({ name }) => ({
      subject: '🚀 Fique tranquilo por 3 ou 6 meses no FinançasPro',
      body:
        `Olá, ${name}!\n\n` +
        `Quer organizar suas finanças sem se preocupar com renovação todo mês?\n\n` +
        `Escolha um dos pacotes com liberação automática na hora:\n` +
        `• Plano 3 Meses (90 dias): R$ 35,97\n` +
        `• Plano 6 Meses Promocional (180 dias): R$ 71,94\n\n` +
        `Acesse e escolha seu plano:\n${APP_URL}\n\n` +
        `Equipe FinançasPro`
    })
  },
  {
    id: 'inactive_reengagement',
    category: 'relacionamento',
    categoryLabel: 'Relacionamento',
    badge: 'Reengajamento',
    title: 'Sentimos Sua Falta (Conta Inativa)',
    shortDesc: 'Convida quem não acessa há alguns dias a retomar o controle financeiro.',
    accent: 'sky',
    build: ({ name }) => ({
      subject: '👋 Que tal colocar suas contas deste mês em dia em 2 minutos?',
      body:
        `Olá, ${name}!\n\n` +
        `Percebemos que faz alguns dias desde o seu último acesso ao FinançasPro.\n\n` +
        `O aplicativo recebeu melhorias visuais e ficou ainda mais rápido para lançar gastos, conferir o que falta pagar e acompanhar quanto vai sobrar no mês.\n\n` +
        `Volte agora para conferir:\n${APP_URL}\n\n` +
        `Equipe FinançasPro`
    })
  },
  {
    id: 'feedback_request',
    category: 'relacionamento',
    categoryLabel: 'Feedback',
    badge: 'Avaliação',
    title: 'Solicitação de Feedback do Usuário',
    shortDesc: 'Convida o usuário a responder a pesquisa no app e contar sua experiência.',
    accent: 'cyan',
    build: ({ name }) => ({
      subject: '⭐ Sua opinião é muito importante para o FinançasPro',
      body:
        `Olá, ${name}!\n\n` +
        `Estamos evoluindo o FinançasPro toda semana e gostaríamos muito de ouvir você.\n\n` +
        `O que está achando do aplicativo? Há algo que facilitaria ainda mais o seu dia a dia?\n\n` +
        `Você pode responder este e-mail ou enviar sua avaliação direto pelo aviso dentro do painel:\n${APP_URL}\n\n` +
        `Os melhores depoimentos aprovados também ganham destaque na nossa página inicial!\n\n` +
        `Muito obrigado,\nEquipe FinançasPro`
    })
  },
  {
    id: 'app_update_news',
    category: 'relacionamento',
    categoryLabel: 'Novidades',
    badge: 'Atualização',
    title: 'Novidades & Melhorias no Sistema',
    shortDesc: 'Comunica novas funções, melhorias de layout e praticidade no aplicativo.',
    accent: 'indigo',
    build: ({ name, customUpdateNote }) => {
      const noteText = customUpdateNote?.trim()
        ? customUpdateNote.trim()
        : '• Visual mais limpo e direto para lançar e pagar despesas\n• Nova central organizada de Cobranças & Valores a Receber\n• Alertas e notificações em tempo real para você nunca perder prazos';
      return {
        subject: '✨ Novidades no FinançasPro: o app ficou ainda mais prático',
        body:
          `Olá, ${name}!\n\n` +
          `Acabamos de liberar melhorias importantes no FinançasPro para deixar seu controle financeiro mais rápido:\n\n` +
          `${noteText}\n\n` +
          `Entre e confira as novidades agora mesmo:\n${APP_URL}\n\n` +
          `Equipe FinançasPro`
      };
    }
  }
];
