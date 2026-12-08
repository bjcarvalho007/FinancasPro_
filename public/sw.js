// Service Worker for FinançasPro background push notifications
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      self.clients.claim()
    ])
  );
});

// Helper to parse different bill due date patterns reliably in SW
function parseBillDueDay(dueStr, now) {
  if (!dueStr) return null;
  const s = String(dueStr).trim();
  // Format: YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const parts = s.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
    return Math.round((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  }
  // Format: DD/MM/YYYY
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) {
    const parts = s.split('/').map(Number);
    const d = new Date(parts[2], parts[1] - 1, parts[0], 12, 0, 0);
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
    return Math.round((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  }
  // Format: "Dia 15" or just numbers "15" (clamped to current month length)
  const match = s.match(/\d+/);
  if (match) {
    const rawDay = parseInt(match[0], 10);
    const maxDays = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const safeDay = Math.min(Math.max(1, rawDay), maxDays);
    const currentDay = now.getDate();
    return safeDay - currentDay;
  }
  return null;
}

// Scheduler Background Checker Routine
async function checkExpiringBillsAndNotify() {
  try {
    const cache = await caches.open('financaspro-alarms');
    const [billsRes, cobrancasRes] = await Promise.all([
      cache.match('/scheduled-bills.json'),
      cache.match('/scheduled-cobrancas.json')
    ]);

    const bills = billsRes ? await billsRes.json() : [];
    const cobrancas = cobrancasRes ? await cobrancasRes.json() : [];

    const validBills = Array.isArray(bills) ? bills : [];
    const validCobrancas = Array.isArray(cobrancas) ? cobrancas : [];

    const now = new Date();
    const currentDay = now.getDate();

    // Filter pending/expiring/overdue bills with multi-format support and remaining balance accuracy
    const pendingBills = validBills.map(bill => {
      const amt = Number(bill.amount) || 0;
      const paid = Number(bill.paid_amount) || 0;
      const remaining = bill.remaining !== undefined ? Number(bill.remaining) : Math.max(0, amt - paid);
      // If bill is fully paid, skip
      if (amt > 0 && remaining <= 0.01) return null;

      const diffDays = parseBillDueDay(bill.due, now);
      const isOverdue = Boolean(bill.isOverdue) || (diffDays !== null && diffDays < 0);
      const isDueToday = diffDays === 0;
      const isUpcoming = diffDays !== null && diffDays > 0 && diffDays <= 3;
      return {
        ...bill,
        amount: remaining > 0 ? remaining : amt,
        remaining,
        diffDays,
        isOverdue,
        isDueToday,
        isUpcoming,
        shouldAlert: isOverdue || isDueToday || isUpcoming
      };
    }).filter(b => b && b.shouldAlert);

    const pendingCobrancas = validCobrancas.filter(c => c && Number(c.amountDueThisMonth) > 0.01);

    if (pendingBills.length === 0 && pendingCobrancas.length === 0) return;

    // Signature based on current bills + cobrancas list to re-notify if list updates
    const billSig = pendingBills.map(b => `${b.id}-${b.amount || 0}-${b.due}-${b.isOverdue ? 'overdue' : 'due'}`);
    const cobSig = pendingCobrancas.map(c => `cob_${c.id}-${Number(c.amountDueThisMonth || 0).toFixed(2)}`);
    const signature = [...billSig, ...cobSig].sort().join('|');
    const cacheKey = `/notified-all-${currentDay}-${signature}.json`;
    const alreadyNotified = await cache.match(cacheKey);

    if (!alreadyNotified) {
      let title = '';
      const bodySections = [];

      const count = pendingBills.length;
      const overdueList = pendingBills.filter(b => b.isOverdue);
      const todayList = pendingBills.filter(b => !b.isOverdue && b.isDueToday);

      if (overdueList.length > 0 && todayList.length > 0) {
        title = `🚨 RADAR DO DIA: ${count} Contas (${overdueList.length} Atrasada(s), ${todayList.length} Hoje)`;
      } else if (overdueList.length > 0) {
        title = `🚨 RADAR DO DIA: ${overdueList.length} Conta(s) em Atraso`;
      } else if (count > 0) {
        title = `⚠️ RADAR DO DIA: ${count} Conta(s) a Pagar`;
      } else {
        title = `💰 RADAR DO DIA: ${pendingCobrancas.length} Cobrança(s) no Mês`;
      }

      if (count > 0) {
        const maxDisplay = 4;
        const lines = pendingBills.slice(0, maxDisplay).map(b => {
          const displayVal = b.remaining !== undefined ? b.remaining : b.amount;
          const valStr = displayVal ? ` - R$ ${Number(displayVal).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '';
          let statusStr = ` (${b.due})`;
          if (b.isOverdue) statusStr = ' [ATRASADA]';
          else if (b.isDueToday) statusStr = ' [VENCE HOJE]';
          else if (b.diffDays !== null) statusStr = ` [Em ${b.diffDays}d]`;
          return `• ${b.name}${valStr}${statusStr}`;
        });

        if (count > maxDisplay) {
          lines.push(`... e mais ${count - maxDisplay} conta(s).`);
        }

        bodySections.push(`Contas a pagar (${count}):\n${lines.join('\n')}`);
      }

      if (pendingCobrancas.length > 0) {
        const maxCob = 3;
        const cobLines = pendingCobrancas.slice(0, maxCob).map(c => {
          const valStr = `R$ ${Number(c.amountDueThisMonth).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
          const st = c.isOverdue ? ' [VENCIDA]' : c.isDueToday ? ' [HOJE]' : ' [Pendente]';
          return `• ${c.debtorName || 'Devedor'}: ${valStr}${st}`;
        });
        if (pendingCobrancas.length > maxCob) {
          cobLines.push(`... e mais ${pendingCobrancas.length - maxCob} pessoa(s).`);
        }
        bodySections.push(`Cobranças a receber no mês (${pendingCobrancas.length}):\n${cobLines.join('\n')}`);
      }

      const body = bodySections.join('\n\n');

      const notifOptions = {
        body: body,
        icon: '/app_icon.png',
        badge: '/app_icon.png',
        tag: 'financaspro-vencimentos-resumo',
        renotify: true,
        data: { url: '/', action: 'OPEN_APP' }
      };

      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        notifOptions.vibrate = [200, 100, 200, 100, 200];
      }

      try {
        await self.registration.showNotification(title, notifOptions);
      } catch (err) {
        // Fallback for strict browsers / mobile OS
        await self.registration.showNotification(title, { body: body, data: { url: '/', action: 'OPEN_APP' } });
      }

      // Mark as notified for this signature today
      await cache.put(cacheKey, new Response('true'));
    }
  } catch (e) {
    console.warn('[SW] Falha ao escanear vencimentos em segundo plano:', e);
  }
}

// Background sync to update cache
self.addEventListener('sync', (event) => {
  // Silent sync, notifications only sent by push events or explicit scheduled crons
});

// Periodic Sync helper if supported by PWA platform
self.addEventListener('periodicsync', (event) => {
  // Silent periodic sync
});

// Message communications from the main browser window
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SET_REMINDERS') {
    event.waitUntil(
      caches.open('financaspro-alarms').then(async (cache) => {
        await Promise.all([
          cache.put('/scheduled-bills.json', new Response(JSON.stringify(event.data.bills || []))),
          cache.put('/scheduled-cobrancas.json', new Response(JSON.stringify(event.data.cobrancas || [])))
        ]);
      })
    );
  } else if (event.data && event.data.type === 'TRIGGER_TEST_NOTIFICATION') {
    event.waitUntil(checkExpiringBillsAndNotify());
  }
});

// Listener for background Web Push API events
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Alerta FinançasPro',
    body: 'Há atualizações importantes na sua gestão de caixa.',
    icon: '/app_icon.png',
    badge: '/app_icon.png',
    data: { url: '/' }
  };

  if (event.data) {
    try {
      const data = event.data.json();
      payload = {
        title: data.title || payload.title,
        body: data.body || payload.body,
        icon: data.icon || payload.icon,
        badge: data.badge || payload.badge,
        tag: data.tag || payload.tag,
        data: data.data || payload.data
      };
    } catch (e) {
      // Fallback if data is raw text
      payload.body = event.data.text() || payload.body;
    }
  }

  const showNotif = async () => {
    try {
      const opts = {
        body: payload.body,
        icon: payload.icon || '/app_icon.png',
        badge: payload.badge || '/app_icon.png',
        tag: payload.tag || ('financaspro-' + Date.now()),
        renotify: true,
        data: payload.data || { url: '/', action: 'OPEN_APP' }
      };
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        opts.vibrate = [300, 100, 300, 100, 300];
      }
      return await self.registration.showNotification(payload.title, opts);
    } catch (err) {
      console.warn('[SW] showNotification com opções estendidas falhou, usando modo padrão:', err);
      try {
        return await self.registration.showNotification(payload.title, {
          body: payload.body,
          icon: '/app_icon.png',
          data: payload.data || { url: '/', action: 'OPEN_APP' }
        });
      } catch (fallbackErr) {
        console.warn('[SW] Tentando fallback ultra-compatível:', fallbackErr);
        try {
          return await self.registration.showNotification(payload.title, {
            body: payload.body
          });
        } catch (critErr) {
          console.error('[SW] Erro crítico irrecuperável ao mostrar notificação:', critErr);
        }
      }
    }
  };

  event.waitUntil(showNotif());
});

// Listener for notification click events (leads user directly to payment or client)
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'close') {
    return;
  }

  const notifData = event.notification.data || {};
  const isPaymentAction =
    notifData.action === 'OPEN_PAYMENT' ||
    (event.notification.tag && (
      event.notification.tag.includes('sub-expiry') ||
      event.notification.tag.includes('trial-expiry') ||
      event.notification.tag.includes('free-trial')
    ));

  const directPaymentUrl = 'https://mpago.la/1SfRUJ2';

  const clickPromise = clients.matchAll({
    type: 'window',
    includeUncontrolled: true
  }).then((windowClients) => {
    // Check if there is already an open window client for this app
    for (let i = 0; i < windowClients.length; i++) {
      const client = windowClients[i];
      if ('focus' in client) {
        client.focus();
        if (isPaymentAction) {
          client.postMessage({ type: 'OPEN_PAYMENT', action: 'OPEN_PAYMENT' });
        }
        return;
      }
    }
    // If no window is currently open and it's a payment action, direct user straight to Mercado Pago checkout
    if (isPaymentAction) {
      if (clients.openWindow) {
        return clients.openWindow(directPaymentUrl);
      }
    } else {
      const targetPath = notifData.url || '/';
      const fullUrl = new URL(targetPath, self.location.origin).href;
      if (clients.openWindow) {
        return clients.openWindow(fullUrl);
      }
    }
  });

  event.waitUntil(clickPromise);
});

// Standard Fetch proxy event interceptor to satisfy PWA installation audits
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/@vite') ||
    url.pathname.startsWith('/@react-refresh') ||
    url.pathname.startsWith('/@fs/') ||
    url.pathname.startsWith('/@id/') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return;
  }

  // Let the browser fetch standard assets naturally; fallback safely if completely offline
  event.respondWith(
    fetch(req).catch(async () => {
      const cached = await caches.match(req);
      return cached || Response.error();
    })
  );
});
