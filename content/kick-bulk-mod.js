/*
 * Bulk Ban / Unban: for a channel's owner and its moderators only. An icon just left of the chat's
 * "Chat" title opens a small panel: pick Ban or Unban, paste usernames (one per line), Start. The
 * list is worked through one name at a time, with the cooldown from the settings between two
 * actions; Pause keeps everything to carry on later, Stop ends the run, and a report follows.
 *
 * How an action is done: exactly as a moderator would by hand. The line "/ban name" or
 * "/unban name" goes through Kick's own chat box (kick-quick-macros.js, KickModChatTools), Kick's
 * page turns its own command into its own request, and kick-timeout-page.js reports Kick's answer
 * to that request ("kickmod:ban-result": status code and Kick's message only). A name counts as
 * done only when Kick answers that it was done. KickMod itself sends no request, and never reads
 * a cookie, login or token. Nothing is pretended on the page either: no row is struck out locally.
 *
 * Safety: shown only where KickModChatTools.hasRole() sees that you run the channel; checked again
 * before every action, as are the channel in the address and the chat box (a draft of yours is
 * never overwritten: the run pauses instead). A rate limit doubles the wait; a name is tried at
 * most three times; Kick's refusals pause the run. The run lives in this tab: it survives Kick's
 * in-app navigation, and after a reload it comes back paused, for you to resume or discard.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  if (window.top !== window || globalThis.__kickmodBulkMod) {
    return;
  }
  globalThis.__kickmodBulkMod = true;

  const ON_KEY = "kickmod:bulkMod";
  const COOLDOWN_KEY = "kickmod:bulkModCooldown";
  const LANG_KEY = "kickmod:lang";
  const HOST_ATTR = "data-kickmod-bulk";
  const LAYER_ATTR = "data-kickmod-bulk-panel";
  const RESULT_EVENT = "kickmod:ban-result"; // from kick-timeout-page.js
  // the run's own ban reason, read by kick-timeout-page.js for the one ban on its way (see act())
  const BULK_REASON_ATTR = "data-km-bulk-reason";
  const BULK_USER_ATTR = "data-km-bulk-user";
  const REASON_MAX = 100; // as the settings' default ban reason
  const SAVE_KEY = "kickmod:bulkModRun"; // sessionStorage: this tab only
  const MAX_NAMES = 500;
  const COOLDOWN_DEFAULT_S = 4;
  const COOLDOWN_MIN_S = 2;
  const COOLDOWN_MAX_S = 60;
  const RATE_LIMIT_MAX_MS = 60000; // the wait never grows past a minute
  const ANSWER_TIMEOUT_MS = 10000; // Kick's answer to one command
  const MAX_ATTEMPTS = 3; // per name, for temporary failures only
  const SILENT_LIMIT = 2; // names in a row with no answer from Kick: pause
  const SCAN_MS = 400;
  const PANEL_WIDTH = 340;
  // Kick's own sign-up rule (its front end): Latin letters, digits and "_", 4 to 25 characters.
  // Older accounts can be shorter, so 2 is the floor here; nothing else is accepted.
  const NAME_RULE = /^[A-Za-z0-9_]+$/;
  const NAME_MIN = 2;
  const NAME_MAX = 25;

  const TEXT = {
    en: {
      title: "Bulk Ban / Unban", ban: "Ban", unban: "Unban", placeholder: "One username per line", valid: "{n} valid", invalid: "{n} rejected", dupes: "{n} duplicates removed",
      reason: "Ban reason (optional)", reasonPh: "Ban reason (optional)", reasonOver: "Used for every ban in this list, instead of the default ban reason.", reasonDefault: "Empty: the default ban reason from KickMod settings is used, if set.", reasonShown: "Reason: {r}",
      r_url: "a link, not a username", r_at: "remove the @", r_chars: "only Latin letters, digits and _", r_long: "longer than 25 characters", r_short: "too short", r_many: "over the 500-name limit",
      start: "Start", confirm: "Confirm: {op} {n} in #{ch}", pause: "Pause", resume: "Resume", stop: "Stop", newList: "New list", discard: "Discard", close: "Close",
      cooldown: "{s} s between actions (set in KickMod settings)", total: "Total", okBan: "Banned", okUnban: "Unbanned", alreadyBan: "Already banned", alreadyUnban: "Not banned", failed: "Failed", remaining: "Remaining",
      current: "Now: {name}", next: "Next in {s} s", paused: "Paused", pausing: "Pausing after this one…", stopping: "Stopping after this one…", done: "Finished", stopped: "Stopped",
      p_draft: "Paused: your message box has text in it. Send or clear it, then resume.", p_nochat: "Paused: Kick's chat box isn't available.", p_channel: "Paused: this run belongs to #{ch}. Go back there to resume.", p_role: "Paused: you don't seem to moderate this channel any more.", p_forbidden: "Paused: Kick refused the action (no permission).", p_silent: "Paused: Kick didn't answer the last commands. Check that you can moderate here.", p_restored: "Restored after a reload. Nothing runs until you resume.",
      notProcessed: "Not processed", invalidRejected: "Rejected lines", submitted: "Lines submitted", time: "Total time", avg: "Average per success", warnings: "Warnings", rateLimited: "Kick rate-limited the run {n}×; the wait was raised to {s} s.",
      s_done: "done", s_already: "already", s_failed: "failed", s_skipped: "not processed", n_notFound: "user not found", n_noAnswer: "no answer from Kick", n_unconfirmed: "outcome unknown (page reloaded)", n_send: "could not send the command",
      onlyMods: "Only the channel's owner and moderators can use this."
    },
    ru: {
      title: "Массовый бан / разбан", ban: "Бан", unban: "Разбан", placeholder: "Один ник на строку", valid: "{n} подходят", invalid: "{n} отклонено", dupes: "убрано повторов: {n}",
      reason: "Причина бана (необязательно)", reasonPh: "Причина бана (необязательно)", reasonOver: "Будет указана для каждого бана из списка вместо причины по умолчанию.", reasonDefault: "Пусто: используется причина бана по умолчанию из настроек KickMod, если она задана.", reasonShown: "Причина: {r}",
      r_url: "это ссылка, а не ник", r_at: "уберите @", r_chars: "только латиница, цифры и _", r_long: "длиннее 25 символов", r_short: "слишком короткий", r_many: "больше 500 ников",
      start: "Старт", confirm: "Подтвердить: {op} {n} в #{ch}", pause: "Пауза", resume: "Продолжить", stop: "Стоп", newList: "Новый список", discard: "Сбросить", close: "Закрыть",
      cooldown: "{s} с между действиями (меняется в настройках KickMod)", total: "Всего", okBan: "Забанено", okUnban: "Разбанено", alreadyBan: "Уже в бане", alreadyUnban: "Не в бане", failed: "Ошибки", remaining: "Осталось",
      current: "Сейчас: {name}", next: "Следующий через {s} с", paused: "На паузе", pausing: "Пауза после текущего…", stopping: "Остановка после текущего…", done: "Готово", stopped: "Остановлено",
      p_draft: "Пауза: в поле сообщения есть текст. Отправьте или очистите его и продолжите.", p_nochat: "Пауза: поле чата Kick недоступно.", p_channel: "Пауза: этот список для #{ch}. Вернитесь туда, чтобы продолжить.", p_role: "Пауза: похоже, вы больше не модератор этого канала.", p_forbidden: "Пауза: Kick отказал в действии (нет прав).", p_silent: "Пауза: Kick не ответил на последние команды. Проверьте, что вы модератор здесь.", p_restored: "Восстановлено после перезагрузки. Ничего не выполняется, пока вы не продолжите.",
      notProcessed: "Не обработано", invalidRejected: "Отклонённые строки", submitted: "Строк введено", time: "Общее время", avg: "В среднем на успешное", warnings: "Предупреждения", rateLimited: "Kick ограничил частоту {n} раз; пауза увеличена до {s} с.",
      s_done: "готово", s_already: "уже", s_failed: "ошибка", s_skipped: "не обработан", n_notFound: "пользователь не найден", n_noAnswer: "Kick не ответил", n_unconfirmed: "результат неизвестен (перезагрузка)", n_send: "не удалось отправить команду",
      onlyMods: "Доступно только владельцу канала и модераторам."
    },
    tr: {
      title: "Toplu Ban / Ban Kaldırma", ban: "Banla", unban: "Ban kaldır", placeholder: "Her satıra bir kullanıcı adı", valid: "{n} geçerli", invalid: "{n} reddedildi", dupes: "{n} tekrar çıkarıldı",
      reason: "Yasaklama nedeni (isteğe bağlı)", reasonPh: "Yasaklama nedeni (isteğe bağlı)", reasonOver: "Listedeki her yasaklamada varsayılan neden yerine kullanılır.", reasonDefault: "Boş: ayarlanmışsa KickMod ayarlarındaki varsayılan yasaklama nedeni kullanılır.", reasonShown: "Neden: {r}",
      r_url: "kullanıcı adı değil, bağlantı", r_at: "@ işaretini kaldırın", r_chars: "yalnızca Latin harfler, rakamlar ve _", r_long: "25 karakterden uzun", r_short: "çok kısa", r_many: "500 ad sınırının üstünde",
      start: "Başlat", confirm: "Onayla: #{ch} kanalında {n} kişi – {op}", pause: "Duraklat", resume: "Devam et", stop: "Durdur", newList: "Yeni liste", discard: "Vazgeç", close: "Kapat",
      cooldown: "İşlemler arası {s} sn (KickMod ayarlarından)", total: "Toplam", okBan: "Banlandı", okUnban: "Ban kaldırıldı", alreadyBan: "Zaten banlı", alreadyUnban: "Banlı değil", failed: "Başarısız", remaining: "Kalan",
      current: "Şimdi: {name}", next: "Sıradaki {s} sn sonra", paused: "Duraklatıldı", pausing: "Bundan sonra duraklatılacak…", stopping: "Bundan sonra durdurulacak…", done: "Bitti", stopped: "Durduruldu",
      p_draft: "Duraklatıldı: mesaj kutunuzda yazı var. Gönderin veya silin, sonra devam edin.", p_nochat: "Duraklatıldı: Kick'in sohbet kutusu yok.", p_channel: "Duraklatıldı: bu liste #{ch} için. Devam etmek için oraya dönün.", p_role: "Duraklatıldı: artık bu kanalın moderatörü görünmüyorsunuz.", p_forbidden: "Duraklatıldı: Kick işlemi reddetti (yetki yok).", p_silent: "Duraklatıldı: Kick son komutlara yanıt vermedi. Burada moderatör olduğunuzu kontrol edin.", p_restored: "Yeniden yüklemeden sonra geri getirildi. Siz devam edene kadar hiçbir şey çalışmaz.",
      notProcessed: "İşlenmedi", invalidRejected: "Reddedilen satırlar", submitted: "Girilen satır", time: "Toplam süre", avg: "Başarı başına ortalama", warnings: "Uyarılar", rateLimited: "Kick hızı {n} kez sınırladı; bekleme {s} sn'ye çıkarıldı.",
      s_done: "tamam", s_already: "zaten", s_failed: "başarısız", s_skipped: "işlenmedi", n_notFound: "kullanıcı bulunamadı", n_noAnswer: "Kick yanıt vermedi", n_unconfirmed: "sonuç bilinmiyor (sayfa yenilendi)", n_send: "komut gönderilemedi",
      onlyMods: "Yalnızca kanal sahibi ve moderatörler kullanabilir."
    },
    zh: {
      title: "批量封禁 / 解封", ban: "封禁", unban: "解封", placeholder: "每行一个用户名", valid: "{n} 个有效", invalid: "{n} 个被拒绝", dupes: "已去除 {n} 个重复",
      reason: "封禁理由（可选）", reasonPh: "封禁理由（可选）", reasonOver: "本列表中的每次封禁都使用此理由，替代默认封禁理由。", reasonDefault: "留空：使用 KickMod 设置中的默认封禁理由（如已设置）。", reasonShown: "理由：{r}",
      r_url: "这是链接，不是用户名", r_at: "请去掉 @", r_chars: "只能包含拉丁字母、数字和 _", r_long: "超过 25 个字符", r_short: "太短", r_many: "超过 500 个上限",
      start: "开始", confirm: "确认：在 #{ch} {op} {n} 人", pause: "暂停", resume: "继续", stop: "停止", newList: "新列表", discard: "放弃", close: "关闭",
      cooldown: "每次操作间隔 {s} 秒（在 KickMod 设置中修改）", total: "总数", okBan: "已封禁", okUnban: "已解封", alreadyBan: "原本已封禁", alreadyUnban: "原本未封禁", failed: "失败", remaining: "剩余",
      current: "当前：{name}", next: "{s} 秒后下一个", paused: "已暂停", pausing: "完成当前后暂停…", stopping: "完成当前后停止…", done: "已完成", stopped: "已停止",
      p_draft: "已暂停：输入框中有文字。请发送或清空后继续。", p_nochat: "已暂停：无法使用 Kick 的聊天输入框。", p_channel: "已暂停：此列表属于 #{ch}。请回到该频道继续。", p_role: "已暂停：你似乎不再是该频道的管理员。", p_forbidden: "已暂停：Kick 拒绝了操作（无权限）。", p_silent: "已暂停：Kick 未响应最近的命令。请确认你在此有管理权限。", p_restored: "页面重新加载后已恢复。在你点击继续前不会执行任何操作。",
      notProcessed: "未处理", invalidRejected: "被拒绝的行", submitted: "提交的行数", time: "总耗时", avg: "平均每次成功", warnings: "警告", rateLimited: "Kick 限速 {n} 次；间隔已提高到 {s} 秒。",
      s_done: "完成", s_already: "无需操作", s_failed: "失败", s_skipped: "未处理", n_notFound: "用户不存在", n_noAnswer: "Kick 无响应", n_unconfirmed: "结果未知（页面已重新加载）", n_send: "无法发送命令",
      onlyMods: "仅频道主和管理员可用。"
    },
    ja: {
      title: "一括 BAN / BAN 解除", ban: "BAN", unban: "BAN 解除", placeholder: "1 行に 1 ユーザー名", valid: "{n} 件有効", invalid: "{n} 件却下", dupes: "重複 {n} 件を削除",
      reason: "BAN 理由（任意）", reasonPh: "BAN 理由（任意）", reasonOver: "このリストのすべての BAN に、既定の BAN 理由の代わりに使われます。", reasonDefault: "空欄：KickMod 設定の既定の BAN 理由（設定時）が使われます。", reasonShown: "理由：{r}",
      r_url: "ユーザー名ではなくリンクです", r_at: "@ を外してください", r_chars: "使えるのはラテン文字・数字・_ のみ", r_long: "25 文字を超えています", r_short: "短すぎます", r_many: "500 件の上限を超えています",
      start: "開始", confirm: "確認：#{ch} で {n} 人を{op}", pause: "一時停止", resume: "再開", stop: "停止", newList: "新しいリスト", discard: "破棄", close: "閉じる",
      cooldown: "操作の間隔 {s} 秒（KickMod の設定で変更）", total: "合計", okBan: "BAN 済み", okUnban: "解除済み", alreadyBan: "既に BAN 済み", alreadyUnban: "BAN されていない", failed: "失敗", remaining: "残り",
      current: "処理中：{name}", next: "次まで {s} 秒", paused: "一時停止中", pausing: "この処理の後で一時停止…", stopping: "この処理の後で停止…", done: "完了", stopped: "停止しました",
      p_draft: "一時停止：入力欄に文字があります。送信または消去してから再開してください。", p_nochat: "一時停止：Kick のチャット入力欄が使えません。", p_channel: "一時停止：このリストは #{ch} 用です。戻ると再開できます。", p_role: "一時停止：このチャンネルのモデレーターではなくなったようです。", p_forbidden: "一時停止：Kick が操作を拒否しました（権限なし）。", p_silent: "一時停止：Kick が直近のコマンドに応答しませんでした。ここで管理権限があるか確認してください。", p_restored: "再読み込み後に復元しました。再開するまで何も実行されません。",
      notProcessed: "未処理", invalidRejected: "却下した行", submitted: "入力した行", time: "合計時間", avg: "成功 1 件あたり平均", warnings: "警告", rateLimited: "Kick のレート制限 {n} 回。間隔を {s} 秒に延ばしました。",
      s_done: "完了", s_already: "対象外", s_failed: "失敗", s_skipped: "未処理", n_notFound: "ユーザーが見つかりません", n_noAnswer: "Kick から応答なし", n_unconfirmed: "結果不明（再読み込み）", n_send: "コマンドを送信できません",
      onlyMods: "チャンネル所有者とモデレーターのみ利用できます。"
    },
    es: {
      title: "Baneo / desbaneo masivo", ban: "Banear", unban: "Desbanear", placeholder: "Un nombre de usuario por línea", valid: "{n} válidos", invalid: "{n} rechazados", dupes: "{n} duplicados quitados",
      reason: "Motivo del baneo (opcional)", reasonPh: "Motivo del baneo (opcional)", reasonOver: "Se usa en cada baneo de esta lista, en lugar del motivo predeterminado.", reasonDefault: "Vacío: se usa el motivo de baneo predeterminado de los ajustes de KickMod, si lo hay.", reasonShown: "Motivo: {r}",
      r_url: "es un enlace, no un nombre", r_at: "quita la @", r_chars: "solo letras latinas, dígitos y _", r_long: "más de 25 caracteres", r_short: "demasiado corto", r_many: "supera el límite de 500",
      start: "Empezar", confirm: "Confirmar: {op} a {n} en #{ch}", pause: "Pausar", resume: "Reanudar", stop: "Detener", newList: "Nueva lista", discard: "Descartar", close: "Cerrar",
      cooldown: "{s} s entre acciones (en los ajustes de KickMod)", total: "Total", okBan: "Baneados", okUnban: "Desbaneados", alreadyBan: "Ya baneados", alreadyUnban: "No baneados", failed: "Fallidos", remaining: "Pendientes",
      current: "Ahora: {name}", next: "Siguiente en {s} s", paused: "En pausa", pausing: "Pausa tras este…", stopping: "Deteniendo tras este…", done: "Terminado", stopped: "Detenido",
      p_draft: "En pausa: tu cuadro de mensaje tiene texto. Envíalo o bórralo y reanuda.", p_nochat: "En pausa: el cuadro de chat de Kick no está disponible.", p_channel: "En pausa: esta lista es de #{ch}. Vuelve allí para reanudar.", p_role: "En pausa: parece que ya no moderas este canal.", p_forbidden: "En pausa: Kick rechazó la acción (sin permiso).", p_silent: "En pausa: Kick no respondió a los últimos comandos. Comprueba que moderas aquí.", p_restored: "Restaurado tras recargar. No se hace nada hasta que reanudes.",
      notProcessed: "Sin procesar", invalidRejected: "Líneas rechazadas", submitted: "Líneas enviadas", time: "Tiempo total", avg: "Media por acierto", warnings: "Avisos", rateLimited: "Kick limitó la frecuencia {n} veces; la espera subió a {s} s.",
      s_done: "hecho", s_already: "ya estaba", s_failed: "fallido", s_skipped: "sin procesar", n_notFound: "usuario no encontrado", n_noAnswer: "Kick no respondió", n_unconfirmed: "resultado desconocido (recarga)", n_send: "no se pudo enviar el comando",
      onlyMods: "Solo el dueño del canal y sus moderadores pueden usarlo."
    },
    ar: {
      title: "حظر / إلغاء حظر جماعي", ban: "حظر", unban: "إلغاء الحظر", placeholder: "اسم مستخدم واحد في كل سطر", valid: "{n} صالح", invalid: "{n} مرفوض", dupes: "أُزيل {n} مكرر",
      reason: "سبب الحظر (اختياري)", reasonPh: "سبب الحظر (اختياري)", reasonOver: "يُستخدم لكل حظر في هذه القائمة بدلًا من سبب الحظر الافتراضي.", reasonDefault: "فارغ: يُستخدم سبب الحظر الافتراضي من إعدادات KickMod إن وُجد.", reasonShown: "السبب: {r}",
      r_url: "رابط وليس اسم مستخدم", r_at: "احذف @", r_chars: "أحرف لاتينية وأرقام و _ فقط", r_long: "أطول من 25 حرفًا", r_short: "قصير جدًا", r_many: "يتجاوز حد 500 اسم",
      start: "ابدأ", confirm: "تأكيد: {op} {n} في #{ch}", pause: "إيقاف مؤقت", resume: "متابعة", stop: "إيقاف", newList: "قائمة جديدة", discard: "تجاهل", close: "إغلاق",
      cooldown: "{s} ث بين الإجراءات (من إعدادات KickMod)", total: "الإجمالي", okBan: "حُظر", okUnban: "أُلغي حظره", alreadyBan: "محظور مسبقًا", alreadyUnban: "غير محظور", failed: "فشل", remaining: "المتبقي",
      current: "الآن: {name}", next: "التالي بعد {s} ث", paused: "متوقف مؤقتًا", pausing: "إيقاف مؤقت بعد هذا…", stopping: "إيقاف بعد هذا…", done: "انتهى", stopped: "أُوقف",
      p_draft: "متوقف: في حقل الرسالة نص. أرسله أو امسحه ثم تابع.", p_nochat: "متوقف: حقل دردشة Kick غير متاح.", p_channel: "متوقف: هذه القائمة لقناة #{ch}. عد إليها للمتابعة.", p_role: "متوقف: يبدو أنك لم تعد مشرفًا على هذه القناة.", p_forbidden: "متوقف: رفض Kick الإجراء (لا صلاحية).", p_silent: "متوقف: لم يرد Kick على الأوامر الأخيرة. تحقّق من أنك مشرف هنا.", p_restored: "استُعيد بعد إعادة التحميل. لن يُنفَّذ شيء حتى تتابع.",
      notProcessed: "لم يُعالج", invalidRejected: "أسطر مرفوضة", submitted: "أسطر مُدخلة", time: "الوقت الإجمالي", avg: "المتوسط لكل نجاح", warnings: "تحذيرات", rateLimited: "قيّد Kick المعدّل {n} مرة؛ رُفعت المهلة إلى {s} ث.",
      s_done: "تم", s_already: "مسبقًا", s_failed: "فشل", s_skipped: "لم يُعالج", n_notFound: "المستخدم غير موجود", n_noAnswer: "لم يرد Kick", n_unconfirmed: "النتيجة غير معروفة (أُعيد التحميل)", n_send: "تعذّر إرسال الأمر",
      onlyMods: "متاح لصاحب القناة ومشرفيها فقط."
    },
    pl: {
      title: "Masowy ban / unban", ban: "Ban", unban: "Unban", placeholder: "Jedna nazwa w wierszu", valid: "{n} poprawnych", invalid: "{n} odrzuconych", dupes: "usunięto {n} powtórzeń",
      reason: "Powód bana (opcjonalnie)", reasonPh: "Powód bana (opcjonalnie)", reasonOver: "Użyty przy każdym banie z tej listy zamiast domyślnego powodu.", reasonDefault: "Puste: użyty zostanie domyślny powód bana z ustawień KickMod, jeśli jest ustawiony.", reasonShown: "Powód: {r}",
      r_url: "to link, nie nazwa użytkownika", r_at: "usuń @", r_chars: "tylko litery łacińskie, cyfry i _", r_long: "dłuższa niż 25 znaków", r_short: "za krótka", r_many: "ponad limit 500 nazw",
      start: "Start", confirm: "Potwierdź: {op} {n} na #{ch}", pause: "Pauza", resume: "Wznów", stop: "Stop", newList: "Nowa lista", discard: "Odrzuć", close: "Zamknij",
      cooldown: "{s} s między akcjami (w ustawieniach KickMod)", total: "Razem", okBan: "Zbanowani", okUnban: "Odbanowani", alreadyBan: "Już zbanowani", alreadyUnban: "Bez bana", failed: "Błędy", remaining: "Pozostało",
      current: "Teraz: {name}", next: "Następny za {s} s", paused: "Wstrzymano", pausing: "Pauza po tym…", stopping: "Zatrzymanie po tym…", done: "Gotowe", stopped: "Zatrzymano",
      p_draft: "Wstrzymano: w polu wiadomości jest tekst. Wyślij go lub wyczyść i wznów.", p_nochat: "Wstrzymano: pole czatu Kicka jest niedostępne.", p_channel: "Wstrzymano: ta lista dotyczy #{ch}. Wróć tam, by wznowić.", p_role: "Wstrzymano: wygląda na to, że nie moderujesz już tego kanału.", p_forbidden: "Wstrzymano: Kick odmówił (brak uprawnień).", p_silent: "Wstrzymano: Kick nie odpowiedział na ostatnie komendy. Sprawdź, czy tu moderujesz.", p_restored: "Przywrócono po przeładowaniu. Nic się nie dzieje, dopóki nie wznowisz.",
      notProcessed: "Nieprzetworzone", invalidRejected: "Odrzucone wiersze", submitted: "Wprowadzone wiersze", time: "Czas całkowity", avg: "Średnio na sukces", warnings: "Ostrzeżenia", rateLimited: "Kick ograniczył tempo {n}×; przerwę wydłużono do {s} s.",
      s_done: "gotowe", s_already: "już", s_failed: "błąd", s_skipped: "nieprzetworzone", n_notFound: "nie ma takiego użytkownika", n_noAnswer: "brak odpowiedzi Kicka", n_unconfirmed: "wynik nieznany (przeładowanie)", n_send: "nie udało się wysłać komendy",
      onlyMods: "Tylko dla właściciela kanału i moderatorów."
    }
  };

  const ICON =
    '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true" focusable="false">' +
    '<path d="M3 4.5h8M3 8h8M3 11.5h5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' +
    '<path d="m12.6 12.2 4.6 4.6M15.4 9.4l-3.2 3.2M17.1 11.1l-1.4-1.4M13.3 14.9l-1.4-1.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

  const STYLE = `
    :host { display: block; }
    * { box-sizing: border-box; }
    .trigger {
      position: relative; display: grid; place-items: center; width: 28px; height: 28px; padding: 0; margin: 0;
      border: 0; border-radius: 6px; background: transparent; color: #a8aeb6; cursor: pointer;
      transition: background-color .15s ease, color .15s ease;
    }
    .trigger:hover, .trigger[aria-expanded="true"] { background: rgba(255,255,255,.08); color: #fff; }
    .trigger:focus-visible { outline: 2px solid #53fc18; outline-offset: 1px; }
    .trigger.running { color: #53fc18; }
    .trigger.running::after, .trigger.paused::after {
      content: ""; position: absolute; top: 3px; right: 3px; width: 6px; height: 6px; border-radius: 50%; background: #53fc18;
    }
    .trigger.paused::after { background: #f5b83d; }
  `;

  // Kick's own face, with Kick's size-matched stand-in ("Inter Fallback") before the system ones.
  const FONT_STACK = 'Inter, "Inter Fallback", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  const PANEL_STYLE = `
    :host { all: initial; font: 500 13px/18px ${FONT_STACK}; font-synthesis: none; }
    * { box-sizing: border-box; }
    /* one face everywhere, set before the panel shows: no fallback face, no faked bold or italic */
    .panel, .panel * { font-family: ${FONT_STACK}; font-synthesis: none; font-optical-sizing: auto; }
    .panel {
      position: fixed; z-index: 2147483000; display: flex; flex-direction: column; gap: 8px;
      width: ${PANEL_WIDTH}px; max-height: min(560px, 80vh); overflow: auto; padding: 10px;
      border: 1px solid #2f3339; border-radius: 10px; background: #191b1f; color: #e8eaed;
      box-shadow: 0 12px 32px rgba(0,0,0,.5); scrollbar-width: thin; scrollbar-color: #3a3f46 transparent;
      font: 500 13px/18px ${FONT_STACK}; font-weight: 500; color-scheme: dark;
      -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility;
    }
    .panel[hidden] { display: none; }
    .head { display: flex; align-items: center; gap: 8px; }
    .head h2 { flex: 1; margin: 0; font-size: 13px; font-weight: 700; color: #fff; }
    .x { width: 24px; height: 24px; padding: 0; border: 0; border-radius: 6px; background: transparent; color: #a8aeb6; font-size: 18px; font-weight: 500; line-height: 24px; cursor: pointer; }
    .x:hover { background: #24272c; color: #fff; }
    .seg { display: grid; grid-template-columns: 1fr 1fr; gap: 2px; padding: 2px; border-radius: 8px; background: #111316; }
    .seg button { height: 28px; border: 0; border-radius: 6px; background: transparent; color: #a8aeb6; font: inherit; font-weight: 700; cursor: pointer; }
    .seg button[aria-pressed="true"] { background: #2a2e34; color: #fff; }
    .seg button[aria-pressed="true"].ban { color: #ff8a8a; }
    .seg button[aria-pressed="true"].unban { color: #53fc18; }
    .reason {
      width: 100%; height: 30px; padding: 0 8px; margin: 0;
      border: 1px solid #2f3339; border-radius: 8px; background: #111316; color: #e8eaed;
      font: inherit; font-weight: 500; outline: none;
    }
    .reason:focus { border-color: #53fc18; }
    .reason::placeholder { color: #6b7178; }
    .reason-line { font-size: 12px; color: #a8aeb6; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .panel textarea {
      width: 100%; min-height: 120px; max-height: 240px; resize: vertical; padding: 8px; margin: 0;
      border: 1px solid #2f3339; border-radius: 8px; background: #111316; color: #e8eaed;
      font: 500 12px/17px ui-monospace, SFMono-Regular, Consolas, monospace; outline: none; /* names stay monospaced */
    }
    .panel textarea:focus { border-color: #53fc18; }
    .panel textarea:disabled { opacity: .6; }
    .summary { display: flex; flex-wrap: wrap; gap: 4px 10px; font-size: 12px; color: #a8aeb6; }
    .summary .ok { color: #53fc18; }
    .summary .bad { color: #f87171; }
    .rejects { margin: 0; padding: 6px 8px; list-style: none; max-height: 96px; overflow: auto; border-radius: 6px; background: rgba(248,113,113,.08); font-size: 12px; }
    .rejects li { display: flex; gap: 6px; min-width: 0; }
    .rejects code { flex: none; max-width: 50%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #fca5a5; font: inherit; font-weight: 500; }
    .rejects span { color: #a8aeb6; }
    .hint { font-size: 11px; color: #8b9199; }
    .notice { padding: 6px 8px; border-radius: 6px; background: rgba(245,184,61,.1); color: #f5c76a; font-size: 12px; }
    .notice:empty { display: none; }
    .row { display: flex; gap: 6px; }
    .btn {
      flex: 1; height: 30px; padding: 0 10px; border: 1px solid rgba(255,255,255,.08); border-radius: 6px;
      background: #24272c; color: #e8eaed; font: inherit; font-weight: 700; cursor: pointer;
    }
    .btn:hover:not(:disabled) { background: #2d3137; color: #fff; }
    .btn:disabled { opacity: .45; cursor: default; }
    .btn.primary { border-color: transparent; background: #53fc18; color: #0b0e11; }
    .btn.danger { border-color: rgba(248,113,113,.35); color: #fca5a5; }
    .btn.confirm { border-color: transparent; background: #f87171; color: #0b0e11; }
    .btn:focus-visible, .seg button:focus-visible, .x:focus-visible { outline: 2px solid #53fc18; outline-offset: 1px; }
    .bar { height: 6px; border-radius: 999px; background: #111316; overflow: hidden; }
    .fill { height: 100%; width: 0; background: #53fc18; transition: width .25s ease; }
    .grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; text-align: center; }
    .grid div { padding: 4px 2px; border-radius: 6px; background: #111316; }
    .grid b { display: block; font-size: 14px; color: #fff; font-variant-numeric: tabular-nums; }
    .grid small { display: block; font-size: 10px; line-height: 13px; color: #8b9199; }
    .grid .ok b { color: #53fc18; } .grid .already b { color: #7dd3fc; } .grid .failed b { color: #f87171; }
    .now { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; color: #a8aeb6; }
    .now b { color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .report { margin: 0; display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; font-size: 12px; }
    .report dt { color: #a8aeb6; } .report dd { margin: 0; color: #fff; font-weight: 700; text-align: end; font-variant-numeric: tabular-nums; }
    .report .ok { color: #53fc18; } .report .already { color: #7dd3fc; } .report .failed { color: #f87171; }
    .results { margin: 0; padding: 0; list-style: none; max-height: 140px; overflow: auto; border-top: 1px solid #2f3339; font-size: 12px; }
    .results li { display: flex; justify-content: space-between; gap: 8px; padding: 3px 2px; border-bottom: 1px solid #22252a; }
    .results li span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .results .st { flex: none; font-weight: 700; }
    .results .done { color: #53fc18; } .results .already { color: #7dd3fc; } .results .failed { color: #f87171; } .results .skipped { color: #8b9199; }
    .warn { font-size: 12px; color: #f5c76a; }
    [hidden] { display: none !important; }
  `;

  let enabled = false;
  let cooldownS = COOLDOWN_DEFAULT_S;
  let lang = "en";
  let ui = null; // { host, trigger, layer, root, panel }
  let mounted = null; // { row, title, href }
  let open = false;
  let titleWatch = null;
  let scanTimer = 0;
  let observer = null;
  let draftOp = "ban";
  let draftText = "";
  let draftReason = ""; // Ban only: overrides the settings' default ban reason for the whole run
  let confirmArmed = false;

  // ---------- the run ----------
  // run.status: "running" | "pausing" | "paused" | "stopping" | "done" | "stopped"
  let run = null;
  let looping = false;
  let wake = null; // resolves the cooldown wait early (pause, stop)

  const tools = () => globalThis.KickModChatTools || null;
  const alive = () => Boolean(globalThis.chrome?.runtime?.id);
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const t = (key, vars) => {
    let out = (TEXT[lang] || TEXT.en)[key] ?? TEXT.en[key] ?? key;
    Object.entries(vars || {}).forEach(([name, value]) => {
      out = out.split(`{${name}}`).join(String(value));
    });
    return out;
  };
  const resolveLang = (code) => {
    if (globalThis.KickModLang?.resolve) {
      return globalThis.KickModLang.resolve(code);
    }
    const short = String(code || "").toLowerCase().slice(0, 2);
    return TEXT[short] ? short : "en";
  };
  // channel addresses use "-" where usernames have "_"
  const sameChannel = (a, b) => String(a || "").toLowerCase().replace(/_/g, "-") === String(b || "").toLowerCase().replace(/_/g, "-");
  const el = (tag, className, content) => {
    const node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (content !== undefined) {
      node.textContent = content;
    }
    return node;
  };
  const seconds = (ms) => (ms >= 60000 ? `${Math.floor(ms / 60000)}:${String(Math.round((ms % 60000) / 1000)).padStart(2, "0")}` : `${(ms / 1000).toFixed(1)} s`);

  // ---------- reading the list ----------

  /** Why a line is not a Kick username, or null when it is one. Nothing is ever rewritten into a name. */
  function rejectReason(line) {
    if (/^(?:https?:\/\/|www\.)|kick\.com|[/\\:?#]|\.[a-z]{2,}(?:$|\/)/i.test(line)) {
      return "r_url";
    }
    if (line.startsWith("@")) {
      return "r_at";
    }
    if (!NAME_RULE.test(line)) {
      return "r_chars"; // other alphabets (Cyrillic...), spaces, punctuation, emoji
    }
    if (line.length > NAME_MAX) {
      return "r_long";
    }
    if (line.length < NAME_MIN) {
      return "r_short";
    }
    return null;
  }

  /** { names, rejected: [{ line, reason }], dupes, lines } from the text box. */
  function parseList(textValue) {
    const names = [];
    const rejected = [];
    const seen = new Set();
    let dupes = 0;
    let lines = 0;
    String(textValue || "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .forEach((line) => {
        lines += 1;
        const reason = rejectReason(line);
        if (reason) {
          rejected.push({ line, reason });
          return;
        }
        const key = line.toLowerCase(); // Kick usernames are not case-sensitive
        if (seen.has(key)) {
          dupes += 1;
          return;
        }
        if (names.length >= MAX_NAMES) {
          rejected.push({ line, reason: "r_many" });
          return;
        }
        seen.add(key);
        names.push(line);
      });
    return { names, rejected, dupes, lines };
  }

  // ---------- Kick's answers ----------

  /**
   * Wait for Kick's answer to the command for `name`. Resolves with { status, ok, message } or
   * null when nothing came. The listener goes up before the command is sent.
   */
  function expectAnswer(op, name, channel) {
    let finish;
    const promise = new Promise((resolve) => {
      const timer = setTimeout(() => done(null), ANSWER_TIMEOUT_MS);
      const onResult = (event) => {
        let data = null;
        try {
          data = JSON.parse(event.detail);
        } catch {
          return;
        }
        if (data?.op === op && String(data.user || "").toLowerCase() === name.toLowerCase() && (!data.channel || sameChannel(data.channel, channel))) {
          done(data);
        }
      };
      const done = (value) => {
        clearTimeout(timer);
        document.removeEventListener(RESULT_EVENT, onResult);
        resolve(value);
      };
      finish = done;
      document.addEventListener(RESULT_EVENT, onResult);
    });
    return { promise, cancel: () => finish(null) };
  }

  /** What Kick's answer means: { state, note, retry, pause, rateLimited }. */
  function classify(op, answer) {
    if (!answer) {
      return { state: "failed", note: "n_noAnswer", retry: true, silent: true };
    }
    const { status, ok } = answer;
    const message = String(answer.message || "");
    if (ok) {
      return { state: "done" };
    }
    if (/already/i.test(message)) {
      return { state: "already", note: message };
    }
    if (op === "unban" && (status === 404 || /not\s+(?:be(?:en)?\s+)?banned|isn'?t\s+banned|no\s+(?:active\s+)?ban/i.test(message))) {
      return { state: "already", note: message || `HTTP ${status}` };
    }
    if (status === 429) {
      return { state: "failed", note: "HTTP 429", retry: true, rateLimited: true };
    }
    if (status === 401 || status === 403) {
      return { state: "failed", note: message || `HTTP ${status}`, forbidden: true };
    }
    if (status === 0 || status >= 500) {
      return { state: "failed", note: message || (status ? `HTTP ${status}` : "network error"), retry: true };
    }
    if (status === 404) {
      return { state: "failed", note: message || "n_notFound" };
    }
    return { state: "failed", note: message || `HTTP ${status}` };
  }

  // ---------- running the list ----------

  const counts = () => {
    const out = { done: 0, already: 0, failed: 0, skipped: 0 };
    run.results.forEach((result) => {
      if (out[result.state] !== undefined) {
        out[result.state] += 1;
      }
    });
    return out;
  };

  function save() {
    try {
      if (!run) {
        sessionStorage.removeItem(SAVE_KEY);
        return;
      }
      const copy = { ...run, results: [...run.results], attempts: [...run.attempts], wakeAt: undefined };
      sessionStorage.setItem(SAVE_KEY, JSON.stringify(copy));
    } catch {
      /* no page storage: the run still lives as long as the page */
    }
  }

  /** After a reload: an unfinished run comes back paused; a name that was on its way stays unknown, never sent twice. */
  function restore() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(SAVE_KEY) || "null");
      if (!saved || !Array.isArray(saved.users) || !["ban", "unban"].includes(saved.op)) {
        return;
      }
      run = { ...saved, results: new Map(saved.results), attempts: new Map(saved.attempts) };
      if (["running", "pausing", "paused", "stopping"].includes(run.status)) {
        if (run.current) {
          run.results.set(run.current, { state: "failed", note: "n_unconfirmed" });
          run.index = Math.max(run.index, run.users.indexOf(run.current) + 1);
        }
        if (run.runStart) {
          run.activeMs += Math.max(0, (run.savedAt || Date.now()) - run.runStart);
        }
        Object.assign(run, { status: "paused", current: null, runStart: 0, notice: "p_restored", noticeVars: {} });
      }
    } catch {
      run = null;
    }
  }

  function begin(op, list) {
    run = {
      channel: tools()?.currentChannel() || "",
      op,
      reason: op === "ban" ? cleanReason(draftReason) : "",
      users: list.names,
      results: new Map(),
      attempts: new Map(),
      index: 0,
      status: "running",
      invalid: list.rejected,
      dupes: list.dupes,
      lines: list.lines,
      cooldownMs: cooldownS * 1000,
      rateLimits: 0,
      apiErrors: {},
      silent: 0,
      activeMs: 0,
      runStart: Date.now(),
      nextAt: Date.now(),
      current: null,
      notice: "",
      noticeVars: {}
    };
    save();
    render();
    loop();
  }

  /** Why the next action may not go out now (a key for the notice), or null. */
  function blocker() {
    const chat = tools();
    if (!alive() || !enabled || !chat) {
      return "p_role";
    }
    if (!chat.onModRoute() && !sameChannel(chat.currentChannel(), run.channel)) {
      return "p_channel";
    }
    if (!chat.hasRole()) {
      return "p_role";
    }
    const draft = chat.draft();
    if (draft === null) {
      return "p_nochat";
    }
    if (draft) {
      return "p_draft";
    }
    return null;
  }

  function setPaused(noticeKey) {
    if (run.runStart) {
      run.activeMs += Date.now() - run.runStart;
      run.runStart = 0;
    }
    run.status = "paused";
    run.notice = noticeKey || "";
    run.noticeVars = { ch: run.channel };
    save();
    render();
  }

  function finish(status) {
    if (run.runStart) {
      run.activeMs += Date.now() - run.runStart;
      run.runStart = 0;
    }
    if (status === "stopped") {
      run.users.slice(run.index).forEach((name) => {
        if (!run.results.has(name)) {
          run.results.set(name, { state: "skipped" });
        }
      });
    }
    run.status = status;
    run.current = null;
    run.notice = "";
    save();
    render();
  }

  /** Wait for the cooldown; Pause or Stop ends the wait at once. */
  function rest(until) {
    const ms = until - Date.now();
    if (ms <= 0) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const timer = setTimeout(done, ms);
      const tick = setInterval(render, 1000); // the "next in" countdown
      function done() {
        clearTimeout(timer);
        clearInterval(tick);
        wake = null;
        resolve();
      }
      wake = done;
    });
  }

  /** One line, trimmed, at most 100 characters: the reason Kick gets. */
  function cleanReason(value) {
    return String(value || "").replace(/[\r\n]+/g, " ").trim().slice(0, REASON_MAX);
  }

  /*
   * The run's reason travels on the ban request itself, not in the chat line: "/ban name" stays
   * exactly Kick's own command, and kick-timeout-page.js puts the reason into the request Kick's
   * page makes from it, for this one name only. A ban made by hand meanwhile (another name) keeps
   * the settings' default reason. Left empty, the default ban reason applies as usual.
   */
  function armReason(name, reason) {
    const root = document.documentElement;
    if (reason) {
      root.setAttribute(BULK_REASON_ATTR, reason);
      root.setAttribute(BULK_USER_ATTR, name.toLowerCase());
    } else {
      disarmReason();
    }
  }

  function disarmReason() {
    document.documentElement.removeAttribute(BULK_REASON_ATTR);
    document.documentElement.removeAttribute(BULK_USER_ATTR);
  }

  async function act(name) {
    const chat = tools();
    const { op, channel } = run;
    const answer = expectAnswer(op, name, channel);
    armReason(name, op === "ban" ? cleanReason(run.reason) : "");
    try {
      const sent = await chat.send(`/${op} ${name}`);
      if (sent !== "sent") {
        answer.cancel();
        if (sent === "draft" || sent === "nochat") {
          return { pause: sent === "draft" ? "p_draft" : "p_nochat", noAttempt: true };
        }
        return { state: "failed", note: "n_send", retry: true };
      }
      return classify(op, await answer.promise);
    } finally {
      disarmReason();
    }
  }

  /** The one loop: never two at once, one action at a time, the cooldown between any two. */
  async function loop() {
    if (looping) {
      return;
    }
    looping = true;
    try {
      while (run && run.status === "running") {
        if (run.index >= run.users.length) {
          finish("done");
          break;
        }
        await rest(run.nextAt);
        if (!run || run.status !== "running") {
          break;
        }
        const why = blocker();
        if (why) {
          setPaused(why);
          break;
        }
        const name = run.users[run.index];
        run.current = name;
        save(); // written before the command goes out: a reload now can never send it again
        render();
        const outcome = await act(name);
        run.current = null;
        if (outcome.pause) {
          setPaused(outcome.pause);
          break;
        }
        const tries = (run.attempts.get(name) || 0) + 1;
        run.attempts.set(name, tries);
        if (outcome.rateLimited) {
          run.rateLimits += 1;
          run.cooldownMs = Math.min(RATE_LIMIT_MAX_MS, run.cooldownMs * 2);
        }
        if (outcome.note && /^HTTP \d+$/.test(outcome.note)) {
          run.apiErrors[outcome.note] = (run.apiErrors[outcome.note] || 0) + 1;
        }
        run.silent = outcome.silent ? run.silent + 1 : 0;
        if (!(outcome.retry && tries < MAX_ATTEMPTS)) {
          run.results.set(name, { state: outcome.state, note: outcome.note || "" });
          run.index += 1;
        }
        run.nextAt = Date.now() + run.cooldownMs;
        if (outcome.forbidden) {
          setPaused("p_forbidden");
          break;
        }
        if (run.silent >= SILENT_LIMIT) {
          run.silent = 0;
          setPaused("p_silent");
          break;
        }
        if (run.status === "pausing") {
          setPaused("");
          break;
        }
        if (run.status === "stopping") {
          finish("stopped");
          break;
        }
        save();
        render();
      }
    } finally {
      looping = false;
    }
  }

  function pause() {
    if (run?.status !== "running") {
      return;
    }
    if (run.current) {
      run.status = "pausing"; // the action on its way finishes first
      render();
    } else {
      wake?.();
      setPaused("");
    }
  }

  function resume() {
    if (run?.status !== "paused" || looping) {
      return;
    }
    run.status = "running";
    run.notice = "";
    run.runStart = Date.now();
    run.nextAt = Math.max(run.nextAt || 0, Date.now());
    save();
    render();
    loop();
  }

  function stop() {
    if (!run || !["running", "paused", "pausing"].includes(run.status)) {
      return;
    }
    if (run.current) {
      run.status = "stopping"; // the action on its way finishes first
      render();
    } else {
      wake?.();
      finish("stopped");
    }
  }

  function clearRun() {
    if (run && ["running", "pausing", "stopping"].includes(run.status)) {
      return;
    }
    run = null;
    confirmArmed = false;
    save();
    render();
  }

  // ---------- the panel ----------

  function buildPanel() {
    const layer = document.createElement("span");
    layer.setAttribute(LAYER_ATTR, "");
    const root = layer.attachShadow({ mode: "closed" });
    const style = el("style");
    style.textContent = PANEL_STYLE;
    const panel = el("div", "panel");
    panel.setAttribute("role", "dialog");
    panel.hidden = true;
    root.append(style, panel);
    // Kick's shortcuts never see keys typed here; Escape closes
    ["keydown", "keyup", "keypress"].forEach((type) =>
      panel.addEventListener(type, (event) => {
        event.stopPropagation();
        if (type === "keydown" && event.key === "Escape") {
          setOpen(false);
          ui?.trigger.focus();
        }
      })
    );
    return { layer, root, panel };
  }

  function build() {
    const host = document.createElement("span");
    host.setAttribute(HOST_ATTR, "");
    const root = host.attachShadow({ mode: "closed" });
    const style = el("style");
    style.textContent = STYLE;
    const trigger = el("button", "trigger");
    trigger.type = "button";
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-expanded", "false");
    trigger.innerHTML = ICON; // constant markup
    trigger.addEventListener("click", (event) => {
      event.stopPropagation();
      setOpen(!open);
    });
    root.addEventListener("keydown", (event) => event.stopPropagation());
    root.append(style, trigger);
    ui = { host, trigger, ...buildPanel() };
  }

  /** Under the icon, kept inside the chat column. */
  function alignPanel() {
    if (!ui || !open) {
      return;
    }
    const own = ui.host.getBoundingClientRect();
    const column = ui.host.closest("#channel-chatroom") || mounted?.row.parentElement || ui.host.parentElement;
    const box = column?.getBoundingClientRect();
    const room = box?.width ? box : { left: 0, right: innerWidth, width: innerWidth };
    const width = Math.min(PANEL_WIDTH, Math.max(220, room.width - 16), innerWidth - 16);
    const left = Math.max(Math.max(8, room.left + 8), Math.min(own.left + own.width / 2 - width / 2, Math.min(innerWidth, room.right) - 8 - width));
    const top = Math.round(own.bottom + 8);
    Object.assign(ui.panel.style, { width: `${width}px`, left: `${Math.round(left)}px`, top: `${top}px`, maxHeight: `${Math.max(200, Math.min(560, innerHeight - top - 8))}px` });
  }

  // ---------- fonts ----------
  // Kick serves Inter in pieces by script (Latin, Latin Extended, Cyrillic, Greek, …), and fetches a
  // piece only when some text on the page first needs it. The panel's text (Polish, Turkish or
  // Russian on an English Kick, say) can be the first to need one, and then the browser paints the
  // stand-in face and swaps to Inter a moment later: the flash on opening. So the pieces this
  // language needs are fetched as soon as the icon is on the page, and the panel waits for them.
  const FONT_WAIT_MS = 200; // never longer than this: a slow font must not hold the panel back
  const FONT_SPECS = ["500 13px Inter", "700 13px Inter"];
  let openToken = 0;
  let warmedLang = "";

  const fontText = () => Object.values(TEXT[lang] || TEXT.en).join(" ").replace(/\{\w+\}/g, "");

  function fontsReady(text) {
    try {
      return FONT_SPECS.every((spec) => document.fonts.check(spec, text));
    } catch {
      return true; // no FontFaceSet here: nothing to wait for
    }
  }

  function loadFonts(text) {
    try {
      return Promise.all(FONT_SPECS.map((spec) => document.fonts.load(spec, text))).catch(() => {});
    } catch {
      return Promise.resolve();
    }
  }

  /** Fetch the Inter pieces the current language needs, once per language. */
  function warmFonts() {
    if (warmedLang === lang) {
      return;
    }
    warmedLang = lang;
    loadFonts(fontText());
  }

  function setOpen(next) {
    open = Boolean(next) && Boolean(ui?.host.isConnected);
    if (!ui) {
      return;
    }
    ui.trigger.setAttribute("aria-expanded", String(open));
    if (open) {
      if (!ui.layer.isConnected) {
        document.body.appendChild(ui.layer);
      }
      ui.panel.hidden = false;
      render();
      alignPanel();
      const token = ++openToken;
      const reveal = () => {
        if (token !== openToken || !open || !ui) {
          return;
        }
        ui.panel.style.visibility = "";
        ui.panel.querySelector("textarea:not(:disabled), .btn:not(:disabled)")?.focus({ preventScroll: true });
      };
      const text = ui.panel.textContent;
      if (fontsReady(text)) {
        reveal(); // the usual case: the faces were fetched when the icon appeared
      } else {
        // laid out but not painted until Inter has the glyphs, so no fallback face flashes first
        ui.panel.style.visibility = "hidden";
        Promise.race([loadFonts(text), wait(FONT_WAIT_MS)]).then(reveal);
      }
    } else {
      openToken += 1;
      ui.panel.style.visibility = "";
      confirmArmed = false;
      ui.panel.hidden = true;
      ui.layer.remove(); // nothing of ours over the chat while closed
    }
  }

  function render() {
    if (!ui) {
      return;
    }
    const status = run?.status;
    ui.trigger.classList.toggle("running", status === "running" || status === "pausing" || status === "stopping");
    ui.trigger.classList.toggle("paused", status === "paused");
    ui.trigger.title = t("title");
    ui.trigger.setAttribute("aria-label", t("title"));
    if (!open) {
      return;
    }
    const panel = ui.panel;
    panel.dir = lang === "ar" ? "rtl" : "ltr";
    panel.setAttribute("aria-label", t("title"));
    const head = el("div", "head");
    const close = el("button", "x", "×");
    close.type = "button";
    close.title = t("close");
    close.setAttribute("aria-label", t("close"));
    close.addEventListener("click", () => setOpen(false));
    head.append(el("h2", null, t("title")), close);
    // the field being typed in (the list or the reason) keeps its focus and caret across a redraw
    const oldField = ui.root.activeElement?.dataset?.field ? ui.root.activeElement : null;
    const caret = oldField ? [oldField.dataset.field, oldField.selectionStart, oldField.selectionEnd] : null;
    let body;
    if (!run) {
      body = renderEditor();
    } else if (run.status === "done" || run.status === "stopped") {
      body = renderReport();
    } else {
      body = renderProgress();
    }
    panel.replaceChildren(head, ...body);
    if (caret) {
      const field = panel.querySelector(`[data-field="${caret[0]}"]`);
      field?.focus({ preventScroll: true });
      field?.setSelectionRange?.(caret[1], caret[2]);
    }
  }

  function renderEditor() {
    const seg = el("div", "seg");
    seg.setAttribute("role", "group");
    ["ban", "unban"].forEach((op) => {
      const button = el("button", op, t(op));
      button.type = "button";
      button.setAttribute("aria-pressed", String(draftOp === op));
      button.addEventListener("click", () => {
        draftOp = op;
        confirmArmed = false;
        render();
      });
      seg.appendChild(button);
    });
    const area = el("textarea");
    area.dataset.field = "list";
    area.placeholder = t("placeholder");
    area.spellcheck = false;
    area.autocomplete = "off";
    area.value = draftText;
    area.setAttribute("aria-label", t("placeholder"));
    const feedback = el("div");
    feedback.style.cssText = "display:flex;flex-direction:column;gap:8px;";
    let timer = 0;
    area.addEventListener("input", () => {
      draftText = area.value;
      confirmArmed = false;
      clearTimeout(timer);
      // immediate feedback; only the lines under the box are redrawn, never the box itself
      timer = setTimeout(() => feedback.replaceChildren(...editorFeedback()), 120);
    });
    feedback.append(...editorFeedback());
    if (draftOp !== "ban") {
      return [seg, area, feedback]; // an unban takes no reason: the field is not there at all
    }
    // Ban only: an optional reason for every ban of this run, over the settings' default
    const reason = el("input", "reason");
    reason.type = "text";
    reason.dataset.field = "reason";
    reason.maxLength = REASON_MAX;
    reason.dir = "auto";
    reason.spellcheck = false;
    reason.autocomplete = "off";
    reason.placeholder = t("reasonPh");
    reason.title = t("reasonOver");
    reason.setAttribute("aria-label", t("reason"));
    reason.value = draftReason;
    const reasonHint = el("div", "hint", t(cleanReason(draftReason) ? "reasonOver" : "reasonDefault"));
    reason.addEventListener("input", () => {
      draftReason = reason.value;
      reasonHint.textContent = t(cleanReason(draftReason) ? "reasonOver" : "reasonDefault");
      if (confirmArmed) {
        confirmArmed = false; // what was confirmed has changed
        feedback.replaceChildren(...editorFeedback());
      }
    });
    return [seg, area, reason, reasonHint, feedback];
  }

  /** Under the box: what was found in it, why lines were rejected, and Start. */
  function editorFeedback() {
    const list = parseList(draftText);
    const summary = el("div", "summary");
    summary.setAttribute("role", "status");
    summary.append(el("span", "ok", t("valid", { n: list.names.length })));
    if (list.rejected.length) {
      summary.append(el("span", "bad", t("invalid", { n: list.rejected.length })));
    }
    if (list.dupes) {
      summary.append(el("span", null, t("dupes", { n: list.dupes })));
    }
    const parts = [summary];
    if (list.rejected.length) {
      const rejects = el("ul", "rejects");
      list.rejected.slice(0, 50).forEach(({ line, reason }) => {
        const item = el("li");
        const code = el("code", null, line);
        code.dir = "auto";
        item.append(code, el("span", null, `— ${t(reason)}`));
        rejects.appendChild(item);
      });
      parts.push(rejects);
    }
    parts.push(el("div", "hint", t("cooldown", { s: cooldownS })));
    const chat = tools();
    const channel = chat?.currentChannel() || "";
    const allowed = Boolean(chat?.hasRole());
    const start = el("button", confirmArmed ? "btn confirm" : "btn primary", confirmArmed ? t("confirm", { op: t(draftOp), n: list.names.length, ch: channel }) : t("start"));
    start.type = "button";
    start.disabled = !list.names.length || !allowed || !channel;
    start.addEventListener("click", () => {
      if (!confirmArmed) {
        confirmArmed = true; // a second, explicit click: nothing destructive starts by accident
        render();
        return;
      }
      confirmArmed = false;
      begin(draftOp, parseList(draftText));
    });
    if (!allowed) {
      parts.push(el("div", "notice", t("onlyMods")));
    }
    const row = el("div", "row");
    row.appendChild(start);
    parts.push(row);
    return parts;
  }

  function statGrid() {
    const c = counts();
    const grid = el("div", "grid");
    const cell = (className, value, label) => {
      const box = el("div", className);
      box.append(el("b", null, String(value)), el("small", null, label));
      return box;
    };
    const remaining = run.users.length - run.index;
    grid.append(
      cell("", run.users.length, t("total")),
      cell("ok", c.done, t(run.op === "ban" ? "okBan" : "okUnban")),
      cell("already", c.already, t(run.op === "ban" ? "alreadyBan" : "alreadyUnban")),
      cell("failed", c.failed, t("failed")),
      cell("", remaining, t("remaining"))
    );
    return grid;
  }

  function renderProgress() {
    const pct = run.users.length ? Math.floor((run.index / run.users.length) * 100) : 0;
    const bar = el("div", "bar");
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-valuemin", "0");
    bar.setAttribute("aria-valuemax", "100");
    bar.setAttribute("aria-valuenow", String(pct));
    const fill = el("div", "fill");
    fill.style.width = `${pct}%`;
    bar.appendChild(fill);
    const now = el("div", "now");
    const left = el("b", null, `${t(run.op)} · ${pct}%`);
    let state = "";
    if (run.status === "pausing") {
      state = t("pausing");
    } else if (run.status === "stopping") {
      state = t("stopping");
    } else if (run.status === "paused") {
      state = t("paused");
    } else if (run.current) {
      state = t("current", { name: run.current });
    } else {
      state = t("next", { s: Math.max(0, Math.ceil((run.nextAt - Date.now()) / 1000)) });
    }
    now.append(left, el("span", null, state));
    const parts = [now, bar, statGrid()];
    if (run.op === "ban" && run.reason) {
      const line = el("div", "reason-line", t("reasonShown", { r: run.reason }));
      line.dir = "auto";
      line.title = run.reason;
      parts.push(line);
    }
    const notice = el("div", "notice", run.notice ? t(run.notice, run.noticeVars || { ch: run.channel }) : "");
    notice.setAttribute("role", "status");
    parts.push(notice);
    if (run.rateLimits) {
      parts.push(el("div", "warn", t("rateLimited", { n: run.rateLimits, s: Math.round(run.cooldownMs / 1000) })));
    }
    const row = el("div", "row");
    const button = (key, className, onClick, disabled) => {
      const b = el("button", `btn ${className}`, t(key));
      b.type = "button";
      b.disabled = Boolean(disabled);
      b.addEventListener("click", onClick);
      return b;
    };
    if (run.status === "paused") {
      row.append(button("resume", "primary", resume), button("stop", "danger", stop));
      if (run.notice === "p_restored") {
        row.append(button("discard", "", () => finish("stopped")));
      }
    } else {
      row.append(button("pause", "", pause, run.status !== "running"), button("stop", "danger", stop, run.status === "stopping"));
    }
    parts.push(row);
    return parts;
  }

  function renderReport() {
    const c = counts();
    const parts = [el("div", "now")];
    parts[0].append(el("b", null, `${t(run.op)} · #${run.channel}`), el("span", null, t(run.status === "done" ? "done" : "stopped")));
    const dl = el("dl", "report");
    const add = (label, value, className) => {
      dl.append(el("dt", null, label), el("dd", className || "", String(value)));
    };
    add(t("submitted"), run.lines);
    add(t(run.op === "ban" ? "okBan" : "okUnban"), c.done, "ok");
    add(t(run.op === "ban" ? "alreadyBan" : "alreadyUnban"), c.already, "already");
    add(t("failed"), c.failed, "failed");
    add(t("invalidRejected"), run.invalid.length + run.dupes);
    add(t("notProcessed"), c.skipped);
    add(t("time"), seconds(run.activeMs));
    add(t("avg"), c.done ? seconds(run.activeMs / c.done) : "—");
    parts.push(dl);
    if (run.op === "ban" && run.reason) {
      const line = el("div", "reason-line", t("reasonShown", { r: run.reason }));
      line.dir = "auto";
      line.title = run.reason;
      parts.push(line);
    }
    const warnings = [];
    if (run.rateLimits) {
      warnings.push(t("rateLimited", { n: run.rateLimits, s: Math.round(run.cooldownMs / 1000) }));
    }
    Object.entries(run.apiErrors).forEach(([code, n]) => warnings.push(`${code} × ${n}`));
    if (warnings.length) {
      parts.push(el("div", "warn", `${t("warnings")}: ${warnings.join(" · ")}`));
    }
    const results = el("ul", "results");
    run.users.forEach((name) => {
      const result = run.results.get(name) || { state: "skipped" };
      const item = el("li");
      const label = el("span", null, name);
      label.dir = "ltr";
      const note = result.note ? ` (${TEXT.en[result.note] ? t(result.note) : result.note})` : "";
      item.append(label, el("span", `st ${result.state}`, `${t(`s_${result.state}`)}${note}`));
      results.appendChild(item);
    });
    parts.push(results);
    const row = el("div", "row");
    const fresh = el("button", "btn primary", t("newList"));
    fresh.type = "button";
    fresh.addEventListener("click", clearRun);
    row.appendChild(fresh);
    parts.push(row);
    return parts;
  }

  // ---------- where the icon goes: just left of the chat's title ----------

  function place(header) {
    const { host } = ui;
    const { row, title } = header;
    titleWatch?.disconnect();
    titleWatch = null;
    const box = "width:28px;height:28px;flex:0 0 28px;box-sizing:border-box;z-index:1;";
    if (title && getComputedStyle(title).position === "absolute") {
      if (host.parentElement !== row) {
        row.appendChild(host);
      }
      // a centred title: as far left of the middle as Quick Buttons sits right of it
      host.style.cssText = `position:absolute;top:50%;margin-top:-14px;left:auto;right:calc(50% + var(--km-bulk-offset, 24px));transform:none;${box}`;
      const setOffset = (width) => host.style.setProperty("--km-bulk-offset", `${Math.ceil(width / 2) + 6}px`);
      setOffset(title.offsetWidth);
      if (typeof ResizeObserver === "function") {
        titleWatch = new ResizeObserver((entries) => {
          const size = entries[0]?.borderBoxSize?.[0];
          setOffset(size ? size.inlineSize : entries[0].contentRect.width);
        });
        titleWatch.observe(title);
      }
      return;
    }
    const container = title ? title.parentElement : row;
    const before = title?.tagName === "H2" ? title.nextElementSibling : title || row.firstElementChild;
    if (before === host) return;
    if (host.parentElement !== container || host.nextSibling !== before) {
      container.insertBefore(host, before);
    }
    host.style.cssText = `position:relative;inset:auto;margin-inline:6px;align-self:center;transform:none;${box}`;
  }

  function unmount() {
    setOpen(false);
    titleWatch?.disconnect();
    titleWatch = null;
    ui?.host.remove();
    mounted = null;
  }

  function scan() {
    scanTimer = 0;
    if (!alive()) {
      observer?.disconnect();
      unmount();
      return;
    }
    const chat = tools();
    // off, or not this user's channel to run: no icon, and the panel is never built
    if (!enabled || !chat || !chat.hasRole() || !chat.currentChannel()) {
      if (ui?.host.isConnected) {
        unmount();
      }
      mounted = null;
      if (run?.status === "running" && !enabled) {
        pause();
      }
      return;
    }
    const still = mounted && mounted.href === location.href && mounted.row.isConnected && ui?.host.isConnected && (!mounted.title || mounted.title.isConnected);
    if (still) {
      return;
    }
    const header = chat.findHeader();
    if (!header) {
      if (ui?.host.isConnected) {
        unmount();
      }
      return;
    }
    if (!ui) {
      build();
    }
    place(header);
    mounted = { ...header, href: location.href };
    warmFonts(); // the panel's faces are ready before it is first opened
    render(); // the run is in memory: the icon and panel come back as they were
  }

  function scanSoon() {
    if (!scanTimer) {
      scanTimer = setTimeout(scan, SCAN_MS);
    }
  }

  function start() {
    restore();
    observer = new MutationObserver(scanSoon);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener(
      "pointerdown",
      (event) => {
        if (open && ui) {
          const path = event.composedPath();
          if (!path.includes(ui.host) && !path.includes(ui.layer)) {
            setOpen(false);
          }
        }
      },
      true
    );
    const follow = () => open && (ui?.host.isConnected ? alignPanel() : setOpen(false));
    addEventListener("scroll", follow, { capture: true, passive: true });
    addEventListener("resize", follow, { passive: true });
    addEventListener("popstate", scanSoon);
    globalThis.navigation?.addEventListener?.("currententrychange", scanSoon);
    scan();
  }

  const cleanCooldown = (value) => (Number.isInteger(value) ? Math.min(COOLDOWN_MAX_S, Math.max(COOLDOWN_MIN_S, value)) : COOLDOWN_DEFAULT_S);

  chrome.storage.local
    .get([ON_KEY, COOLDOWN_KEY, LANG_KEY])
    .then((data) => {
      enabled = data[ON_KEY] === true;
      cooldownS = cleanCooldown(data[COOLDOWN_KEY]);
      lang = resolveLang(data[LANG_KEY] || navigator.language);
      start();
    })
    .catch(() => {});

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !alive()) {
      return;
    }
    if (changes[ON_KEY]) {
      enabled = changes[ON_KEY].newValue === true;
      scan(); // off: the icon goes, and a running list pauses
    }
    if (changes[COOLDOWN_KEY]) {
      cooldownS = cleanCooldown(changes[COOLDOWN_KEY].newValue);
      if (run && !run.rateLimits) {
        run.cooldownMs = cooldownS * 1000; // a raised wait after a rate limit is kept
      }
      render();
    }
    if (changes[LANG_KEY]) {
      lang = resolveLang(changes[LANG_KEY].newValue || navigator.language);
      if (ui?.host.isConnected) {
        warmFonts();
      }
      render();
    }
  });

  addEventListener("pagehide", () => {
    if (run) {
      run.savedAt = Date.now();
      save();
    }
  });

  // for KickMod's own tests: the validator, nothing else
  globalThis.__kickmodBulkModParse = parseList;
})();
