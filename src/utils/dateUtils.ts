export const formatDisplayDueDate = (dueStr?: string): string => {
  if (!dueStr) return 'Sem data';
  const clean = String(dueStr).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const [year, month, day] = clean.split('-');
    return `${day}/${month}/${year}`;
  }
  if (clean.toLowerCase().startsWith('dia')) return clean;
  if (/^\d{1,2}$/.test(clean)) return `Dia ${clean}`;
  return clean;
};

/**
 * Converte o vencimento de uma conta para o mês específico que está sendo visualizado/calculado.
 * Mantém o mesmo DIA (ex: dia 10) e atualiza o ANO e MÊS para o targetMonthKey (ex: '2026-11' -> '2026-11-10').
 * Se o mês tiver menos dias (ex: dia 31 em fevereiro ou mês de 30 dias), ajusta com segurança para o último dia do mês.
 */
export const adjustDueToMonthKey = (originalDue: string | undefined, targetMonthKey: string): string => {
  if (!originalDue) return '';
  const clean = String(originalDue).trim();
  if (!targetMonthKey || !/^\d{4}-\d{2}$/.test(targetMonthKey.trim())) {
    return clean;
  }

  const [tYear, tMonth] = targetMonthKey.trim().split('-').map(Number);
  const maxDays = new Date(tYear, tMonth, 0).getDate();

  let targetDay = 1;
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const parts = clean.split('-');
    const day = parseInt(parts[2], 10);
    if (!isNaN(day) && day >= 1) {
      targetDay = day;
    }
  } else {
    const dayMatch = clean.match(/\d+/);
    if (dayMatch) {
      const parsed = parseInt(dayMatch[0], 10);
      if (!isNaN(parsed) && parsed >= 1) {
        targetDay = parsed;
      }
    }
  }

  const safeDay = Math.min(Math.max(1, targetDay), maxDays);
  return `${targetMonthKey.trim()}-${String(safeDay).padStart(2, '0')}`;
};
