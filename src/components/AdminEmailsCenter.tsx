import { useState, useMemo } from 'react';
import {
  ADMIN_EMAIL_TEMPLATES,
  AdminEmailCategory,
  AdminEmailTemplateDef,
  AdminEmailTemplateId
} from '../utils/adminEmailTemplates';
import {
  Mail,
  Send,
  Copy,
  Check,
  Users,
  Edit3
} from 'lucide-react';

interface SimpleUserTarget {
  email: string;
  username?: string;
  dataVencimento?: string;
  isPremium: boolean;
  isExpiringSoon: boolean;
  isInactive: boolean;
}

interface AdminEmailsCenterProps {
  currentTheme: 'dark' | 'light';
  users: SimpleUserTarget[];
  showToast: (msg: string, type?: 'success' | 'error' | 'warning') => void;
}

export default function AdminEmailsCenter({
  currentTheme,
  users,
  showToast
}: AdminEmailsCenterProps) {
  const isLight = currentTheme === 'light';

  const [categoryFilter, setCategoryFilter] = useState<'all' | AdminEmailCategory>('all');
  const [selectedTemplateId, setSelectedTemplateId] = useState<AdminEmailTemplateId>('promotional');
  const [audienceGroup, setAudienceGroup] = useState<
    'single' | 'all' | 'free' | 'expiring' | 'inactive' | 'premium'
  >('free');
  const [selectedSingleEmail, setSelectedSingleEmail] = useState<string>(users[0]?.email || '');
  const [promoHighlight, setPromoHighlight] = useState<string>(
    'Oferta especial liberada hoje: garanta seu FinançasPro Premium a partir de R$ 11,99/mês (ou planos de 3 e 6 meses com ativação imediata).'
  );
  const [customUpdateNote, setCustomUpdateNote] = useState<string>('');
  const [customSubject, setCustomSubject] = useState<string>('');
  const [customBody, setCustomBody] = useState<string>('');
  const [isCustomEdited, setIsCustomEdited] = useState<boolean>(false);
  const [copiedType, setCopiedType] = useState<'message' | 'emails' | null>(null);

  const selectedTemplate: AdminEmailTemplateDef = useMemo(
    () =>
      ADMIN_EMAIL_TEMPLATES.find((t) => t.id === selectedTemplateId) ||
      ADMIN_EMAIL_TEMPLATES[0],
    [selectedTemplateId]
  );

  const visibleTemplates = useMemo(
    () =>
      categoryFilter === 'all'
        ? ADMIN_EMAIL_TEMPLATES
        : ADMIN_EMAIL_TEMPLATES.filter((t) => t.category === categoryFilter),
    [categoryFilter]
  );

  const targetRecipients = useMemo(() => {
    if (audienceGroup === 'single') {
      const found = users.find((u) => u.email === selectedSingleEmail) || users[0];
      return found ? [found] : [];
    }
    if (audienceGroup === 'free') return users.filter((u) => !u.isPremium);
    if (audienceGroup === 'premium') return users.filter((u) => u.isPremium);
    if (audienceGroup === 'expiring') return users.filter((u) => u.isExpiringSoon);
    if (audienceGroup === 'inactive') return users.filter((u) => u.isInactive);
    return users;
  }, [audienceGroup, selectedSingleEmail, users]);

  const generatedPreview = useMemo(() => {
    const sampleUser =
      audienceGroup === 'single' ? targetRecipients[0] : undefined;
    const sampleName =
      sampleUser?.username ||
      (sampleUser?.email ? sampleUser.email.split('@')[0] : 'cliente');

    return selectedTemplate.build({
      name: sampleName,
      dataVencimento: sampleUser?.dataVencimento,
      promoHighlight,
      customUpdateNote
    });
  }, [selectedTemplate, audienceGroup, targetRecipients, promoHighlight, customUpdateNote]);

  const effectiveSubject = isCustomEdited ? customSubject : generatedPreview.subject;
  const effectiveBody = isCustomEdited ? customBody : generatedPreview.body;

  const handleSelectTemplate = (tpl: AdminEmailTemplateDef) => {
    setSelectedTemplateId(tpl.id);
    setIsCustomEdited(false);
    setCustomSubject('');
    setCustomBody('');
  };

  const handleCopyMessage = () => {
    const text = `Assunto: ${effectiveSubject}\n\n${effectiveBody}`;
    navigator.clipboard.writeText(text);
    setCopiedType('message');
    showToast('Assunto e texto do e-mail copiados!', 'success');
    setTimeout(() => setCopiedType(null), 2500);
  };

  const handleCopyRecipients = () => {
    const validEmails = targetRecipients
      .map((r) => r.email)
      .filter((em) => em && em.includes('@'));
    if (validEmails.length === 0) {
      showToast('Nenhum e-mail válido neste público.', 'warning');
      return;
    }
    navigator.clipboard.writeText(validEmails.join(', '));
    setCopiedType('emails');
    showToast(`${validEmails.length} e-mail(s) copiado(s)!`, 'success');
    setTimeout(() => setCopiedType(null), 2500);
  };

  const handleOpenMailClient = () => {
    const validEmails = targetRecipients
      .map((r) => r.email)
      .filter((em) => em && em.includes('@'));

    if (validEmails.length === 0) {
      showToast('Selecione ao menos um destinatário válido.', 'warning');
      return;
    }

    if (audienceGroup === 'single' || validEmails.length === 1) {
      const mailto = `mailto:${validEmails[0]}?subject=${encodeURIComponent(
        effectiveSubject
      )}&body=${encodeURIComponent(effectiveBody)}`;
      window.open(mailto, '_blank');
    } else {
      const bccList = validEmails.slice(0, 60).join(',');
      const mailto = `mailto:?bcc=${encodeURIComponent(bccList)}&subject=${encodeURIComponent(
        effectiveSubject
      )}&body=${encodeURIComponent(effectiveBody)}`;
      window.open(mailto, '_blank');
      if (validEmails.length > 60) {
        showToast(
          `Abertos os primeiros 60 destinatários em CCO. Copie a lista completa se precisar enviar em lotes.`,
          'warning'
        );
        return;
      }
    }

    showToast('Cliente de e-mail aberto com a mensagem pronta!', 'success');
  };

  return (
    <div className="space-y-5">
      {/* Header & Category Tabs */}
      <div
        className={`p-5 sm:p-6 rounded-3xl border space-y-4 ${
          isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900/85 border-white/10 text-white'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-black text-base">
                Central de E-mails Prontos & Promoções
              </h3>
              <p className="text-xs text-slate-400">
                Escolha um modelo pronto e direto, personalize se desejar e envie para um usuário ou grupo em CCO.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all' as const, label: `Todos (${ADMIN_EMAIL_TEMPLATES.length})` },
              { id: 'onboarding' as const, label: 'Boas-vindas' },
              { id: 'assinatura' as const, label: 'Plano & Expiração' },
              { id: 'promocao' as const, label: 'Promoções' },
              { id: 'relacionamento' as const, label: 'Feedback & Novidades' }
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  categoryFilter === cat.id
                    ? 'bg-indigo-600 border-indigo-500 text-white shadow-sm'
                    : isLight
                    ? 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    : 'bg-slate-950 border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Grid: Left = Templates, Right = Live Composer & Sender */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
          {/* Templates List */}
          <div className="lg:col-span-5 space-y-2 max-h-[540px] overflow-y-auto pr-1">
            {visibleTemplates.map((tpl) => {
              const active = tpl.id === selectedTemplate.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tpl)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer space-y-1 ${
                    active
                      ? 'bg-indigo-600/15 border-indigo-500 shadow-md'
                      : isLight
                      ? 'bg-slate-50 hover:bg-slate-100 border-slate-200'
                      : 'bg-slate-950/70 hover:bg-slate-900 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs truncate">{tpl.title}</span>
                    <span className="px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase bg-indigo-500/15 text-indigo-300 border border-indigo-500/25 shrink-0">
                      {tpl.badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">{tpl.shortDesc}</p>
                </button>
              );
            })}
          </div>

          {/* Right: Target + Customizable Preview */}
          <div
            className={`lg:col-span-7 p-4 sm:p-5 rounded-2xl border space-y-4 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/75 border-white/10'
            }`}
          >
            {/* Audience Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
                  Destinatários
                </label>
                <select
                  value={audienceGroup}
                  onChange={(e) => setAudienceGroup(e.target.value as any)}
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-bold ${
                    isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-900 border-white/10 text-white'
                  }`}
                >
                  <option value="free">⚡ Usuários Gratuitos ({users.filter((u) => !u.isPremium).length})</option>
                  <option value="expiring">⏳ Vencendo em Breve ({users.filter((u) => u.isExpiringSoon).length})</option>
                  <option value="inactive">💤 Inativos / Expirados ({users.filter((u) => u.isInactive).length})</option>
                  <option value="premium">👑 Assinantes Premium ({users.filter((u) => u.isPremium).length})</option>
                  <option value="all">👥 Todos da Base ({users.length})</option>
                  <option value="single">👤 Usuário Específico</option>
                </select>
              </div>

              {audienceGroup === 'single' ? (
                <div>
                  <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
                    Escolher E-mail
                  </label>
                  <select
                    value={selectedSingleEmail}
                    onChange={(e) => setSelectedSingleEmail(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-mono ${
                      isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-900 border-white/10 text-white'
                    }`}
                  >
                    {users.map((u) => (
                      <option key={u.email} value={u.email}>
                        {u.email}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={handleCopyRecipients}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      isLight
                        ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
                        : 'bg-slate-900 hover:bg-slate-800 border-white/10 text-slate-200'
                    }`}
                  >
                    {copiedType === 'emails' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Users className="w-3.5 h-3.5 text-indigo-400" />
                    )}
                    <span>
                      {copiedType === 'emails'
                        ? 'Lista copiada!'
                        : `Copiar ${targetRecipients.length} e-mail(s)`}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Dynamic field for promotional or update templates */}
            {selectedTemplate.id === 'promotional' && (
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-amber-400 mb-1">
                  Texto da Promoção (personalize a oferta do admin)
                </label>
                <input
                  type="text"
                  value={promoHighlight}
                  onChange={(e) => {
                    setPromoHighlight(e.target.value);
                    setIsCustomEdited(false);
                  }}
                  className={`w-full px-3.5 py-2 rounded-xl border text-xs ${
                    isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-900 border-amber-500/30 text-white'
                  }`}
                />
              </div>
            )}

            {selectedTemplate.id === 'app_update_news' && (
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-indigo-400 mb-1">
                  Resumo das Novidades (opcional)
                </label>
                <input
                  type="text"
                  value={customUpdateNote}
                  onChange={(e) => {
                    setCustomUpdateNote(e.target.value);
                    setIsCustomEdited(false);
                  }}
                  placeholder="Deixe vazio para usar o texto padrão ou descreva a novidade..."
                  className={`w-full px-3.5 py-2 rounded-xl border text-xs ${
                    isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-900 border-white/10 text-white'
                  }`}
                />
              </div>
            )}

            {/* Editable Subject & Body */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Edit3 className="w-3 h-3" />
                  <span>Prévia Pronta (editável antes de enviar)</span>
                </span>
                {isCustomEdited && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomEdited(false);
                      setCustomSubject('');
                      setCustomBody('');
                    }}
                    className="text-[10.5px] font-bold text-indigo-400 hover:underline cursor-pointer"
                  >
                    Restaurar modelo
                  </button>
                )}
              </div>

              <input
                type="text"
                value={effectiveSubject}
                onChange={(e) => {
                  if (!isCustomEdited) {
                    setCustomBody(generatedPreview.body);
                  }
                  setCustomSubject(e.target.value);
                  setIsCustomEdited(true);
                }}
                className={`w-full px-3.5 py-2 rounded-xl border text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-white/10 text-white'
                }`}
              />

              <textarea
                rows={9}
                value={effectiveBody}
                onChange={(e) => {
                  if (!isCustomEdited) {
                    setCustomSubject(generatedPreview.subject);
                  }
                  setCustomBody(e.target.value);
                  setIsCustomEdited(true);
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs leading-relaxed font-sans focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-900 border-white/10 text-slate-200'
                }`}
              />
            </div>

            {/* Dispatch Actions */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopyMessage}
                className={`px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                  isLight
                    ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
                    : 'bg-slate-900 hover:bg-slate-800 border-white/10 text-slate-200'
                }`}
              >
                {copiedType === 'message' ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4 text-cyan-400" />
                )}
                <span>{copiedType === 'message' ? 'Copiado!' : 'Copiar Assunto e Texto'}</span>
              </button>

              <button
                type="button"
                onClick={handleOpenMailClient}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 text-white font-black text-xs uppercase tracking-wider shadow-lg flex items-center gap-2 cursor-pointer transition-all"
              >
                <Send className="w-4 h-4" />
                <span>
                  {audienceGroup === 'single'
                    ? 'Abrir no E-mail'
                    : `Enviar em CCO (${targetRecipients.length})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
