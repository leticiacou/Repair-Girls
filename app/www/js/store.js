/**
 * Store local do app — no modo demo usa localStorage.
 * Quando o Supabase for ativado, estas funções podem ser substituídas
 * por chamadas às tabelas profiles/demands/notifications.
 */
const RGStore = (() => {
  const KEYS = {
    bookings: 'rg_bookings',
    notifications: 'rg_notifications',
    purchases: 'rg_course_purchases',
    messages: 'rg_messages'
  };

  function read(key) {
    try {
      return JSON.parse(localStorage.getItem(key)) || [];
    } catch {
      return [];
    }
  }

  function write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function uid(prefix = 'id') {
    return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function nowISO() {
    return new Date().toISOString();
  }

  function getCollection(name) {
    return read(KEYS[name] || name);
  }

  function saveCollection(name, items) {
    write(KEYS[name] || name, items);
  }

  function updateCollection(name, id, patch) {
    const items = getCollection(name);
    const idx = items.findIndex(i => i.id === id);
    if (idx === -1) return null;
    items[idx] = { ...items[idx], ...patch, updatedAt: nowISO() };
    saveCollection(name, items);
    return items[idx];
  }

  // ===== Notificações =====
  function createNotification(userId, title, message, demandId = null, link = '') {
    const item = {
      id: uid('ntf'),
      userId,
      title,
      message,
      demandId,
      link,
      read: false,
      createdAt: nowISO()
    };
    const items = getCollection('notifications');
    items.unshift(item);
    saveCollection('notifications', items.slice(0, 100));
    return item;
  }

  function getNotifications(userId) {
    return getCollection('notifications').filter(n => n.userId === userId);
  }

  function unreadCount(userId) {
    return getNotifications(userId).filter(n => !n.read).length;
  }

  function markAllRead(userId) {
    const items = getCollection('notifications').map(n => n.userId === userId ? { ...n, read: true } : n);
    saveCollection('notifications', items);
  }

  // ===== Cursos =====
  function getPurchases(userId) {
    return getCollection('purchases').filter(p => p.userId === userId);
  }

  function hasPurchased(userId, courseId) {
    return getPurchases(userId).some(p => p.courseId === courseId);
  }

  function purchaseCourse(userId, course) {
    if (hasPurchased(userId, course.id)) return { ok: false, error: 'Curso já adquirido.' };
    const item = {
      id: uid('buy'),
      userId,
      courseId: course.id,
      courseName: course.title,
      amount: course.price,
      status: 'paid_simulated',
      createdAt: nowISO()
    };
    const items = getCollection('purchases');
    items.push(item);
    saveCollection('purchases', items);
    return { ok: true, purchase: item };
  }

  return {
    KEYS,
    read,
    write,
    uid,
    nowISO,
    getCollection,
    saveCollection,
    updateCollection,
    createNotification,
    getNotifications,
    unreadCount,
    markAllRead,
    getPurchases,
    hasPurchased,
    purchaseCourse
  };
})();
