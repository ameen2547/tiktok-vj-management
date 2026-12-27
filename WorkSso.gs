/* =====================================================================
 * ACE CENTRAL: เข้าระบบต่อจาก ACE WORK ATTENDANCE (docs/WORK_SSO.md)
 * ACE WORK ส่งตั๋ว ?sso= ที่เซ็นด้วย Script Property ACE_SSO_SECRET (ค่าเดียวกันทุกโปรเจกต์)
 * ตั๋วใช้ได้ครั้งเดียว อายุ 2 นาที และไม่มีรหัสผ่านอยู่ในตั๋ว
 * ครั้งแรกต้องยืนยันชื่อผู้ใช้และรหัสผ่านของระบบนี้หนึ่งครั้งเพื่อเชื่อมบัญชี (เก็บในชีต SSO_Links)
 * ===================================================================== */
const ACE_SSO_SELF_ = 'tiktok';
const ACE_SSO_SHEET_ = 'SSO_Links';

function aceSsoBase64_(bytes) { return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, ''); }

/** Returns the ticket's payload, or null. A valid ticket is used up by this call. */
function aceSsoReadTicket_(ticket) {
  const secret = String(PropertiesService.getScriptProperties().getProperty('ACE_SSO_SECRET') || '').trim();
  const parts = String(ticket || '').split('.');
  if (secret.length < 32 || parts.length !== 2 || String(ticket).length > 2000 || !/^[\w-]+$/.test(parts[0]) || !/^[\w-]+$/.test(parts[1])) return null;
  const expected = aceSsoBase64_(Utilities.computeHmacSha256Signature(parts[0], secret, Utilities.Charset.UTF_8));
  if (expected.length !== parts[1].length) return null;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ parts[1].charCodeAt(i);
  if (diff) return null;
  let data;
  try {
    const padded = parts[0] + '==='.slice((parts[0].length + 3) % 4);
    data = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(padded)).getDataAsString('UTF-8'));
  } catch (error) { return null; }
  if (!data || data.v !== 1 || data.iss !== 'work' || data.aud !== ACE_SSO_SELF_ || !/^[AE]:.{1,200}$/.test(data.sub || '') || !/^[a-f0-9]{32}$/i.test(data.jti || '')) return null;
  const left = Number(data.exp) - Date.now();
  if (!(left > 0 && left <= 5 * 60 * 1000)) return null;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return null;
  try {
    const cache = CacheService.getScriptCache(), usedKey = 'ACE_SSO_USED_' + data.jti;
    if (cache.get(usedKey)) return null;
    cache.put(usedKey, '1', 900);
  } finally { lock.releaseLock(); }
  return data;
}

/** A short-lived step kept on the server; the page only gets a random key. */
function aceSsoHold_(data) {
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  CacheService.getScriptCache().put('ACE_SSO_LINK_' + token, JSON.stringify(data), 600);
  return token;
}
function aceSsoHeld_(token) {
  if (!/^[a-f0-9]{64}$/i.test(String(token || ''))) return null;
  return JSON.parse(CacheService.getScriptCache().get('ACE_SSO_LINK_' + token) || 'null');
}

/** SSO_Links: WorkAccount | Account (Admins username) | WorkName | LinkedAt. Delete a row to unlink. */
function aceSsoFindLink_(ss, subject) {
  const sheet = ss.getSheetByName(ACE_SSO_SHEET_);
  if (!sheet || sheet.getLastRow() < 2) return null;
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  for (let i = 0; i < rows.length; i++) if (String(rows[i][0]) === subject) return { row: i + 2, account: String(rows[i][1]).trim().toLowerCase() };
  return null;
}
function aceSsoSaveLink_(ss, subject, account, workName) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('ระบบกำลังทำงานอยู่ กรุณาลองใหม่');
  try {
    let sheet = ss.getSheetByName(ACE_SSO_SHEET_);
    if (!sheet) {
      sheet = ss.insertSheet(ACE_SSO_SHEET_);
      sheet.getRange(1, 1, 1, 4).setValues([['WorkAccount', 'Account', 'WorkName', 'LinkedAt']]);
    }
    const old = aceSsoFindLink_(ss, subject);
    const range = sheet.getRange(old ? old.row : sheet.getLastRow() + 1, 1, 1, 4);
    range.setNumberFormat('@');
    range.setValues([[subject, account, String(workName || '').replace(/^[=+@-]+/, ''), new Date().toISOString()]]);
  } finally { lock.releaseLock(); }
}

/** The Admins row for a username as the user object checkLogin returns, or null. With a password, it must match too. */
function aceSsoAccount_(ss, username, password) {
  const sheet = ss.getSheetByName(ADMIN_SHEET_NAME);
  const key = String(username || '').trim().toLowerCase();
  if (!sheet || !key) return null;
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    const u = String(data[i][0] || '').trim().toLowerCase();
    if (u !== key) continue;
    if (password !== undefined && String(data[i][1] || '').trim() !== String(password || '').trim()) return null;
    return { username: u, displayName: String(data[i][2] || '').trim() || u, role: String(data[i][5] || '').trim() || 'ADMIN' };
  }
  return null;
}

/** Reads ?sso= once while doGet runs. Never throws: a bad ticket only means the normal sign-in page. */
function aceWorkSsoStart_(ticket) {
  if (!ticket) return null;
  try {
    const who = aceSsoReadTicket_(ticket);
    if (!who) return { status: 'ERROR', message: 'ลิงก์จาก ACE WORK หมดอายุหรือถูกใช้ไปแล้ว กรุณากดเปิดใหม่ หรือเข้าสู่ระบบตามปกติ' };
    const ss = getSpreadsheet(), link = aceSsoFindLink_(ss, who.sub);
    const user = link ? aceSsoAccount_(ss, link.account) : null;
    if (user) {
      recordLog(user.role, user.displayName, 'LOGIN', 'เข้าสู่ระบบจาก ACE WORK (' + who.sub + ')', 'ACE WORK', 'Browser', 'SUCCESS');
      return { status: 'SIGNED_IN', user: user };
    }
    return { status: 'LINK', workName: String(who.name || ''), linkToken: aceSsoHold_({ sub: who.sub, name: String(who.name || '') }) };
  } catch (error) {
    console.error('Work SSO failed: ' + error);
    return { status: 'ERROR', message: 'เข้าระบบจาก ACE WORK ไม่สำเร็จ กรุณาเข้าสู่ระบบตามปกติ' };
  }
}

/** The page with the ACE WORK result placed at the top of <head>, so it runs before the page's own script. */
function aceWorkSsoPage_(html, result) {
  if (!result) return html;
  const json = JSON.stringify(result).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
  const script = '<script>window.ACE_WORK_SSO_ = ' + json + ';</script>' + HtmlService.createHtmlOutputFromFile('work_sso').getContent();
  return html.indexOf('<head>') >= 0 ? html.replace('<head>', function() { return '<head>' + script; }) : script + html;
}

/** Public: first visit only. Checks this system's username and password once, then remembers the link. */
function linkWorkAccount(linkToken, username, password, clientInfo) {
  try {
    const held = aceSsoHeld_(linkToken);
    if (!held) return { success: false, message: 'หมดเวลาเชื่อมบัญชี กรุณาเปิดจาก ACE WORK ใหม่' };
    const ss = getSpreadsheet(), ip = clientInfo ? clientInfo.ip : 'Unknown IP', device = clientInfo ? clientInfo.device : 'Unknown Device';
    const user = aceSsoAccount_(ss, username, password);
    if (!user) {
      recordLog('GUEST', String(username || 'Unknown'), 'LOGIN_FAILED', 'เชื่อมบัญชี ACE WORK: ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', ip, device, 'FAILED');
      return { success: false, retry: true, message: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' };
    }
    aceSsoSaveLink_(ss, held.sub, user.username, held.name);
    CacheService.getScriptCache().remove('ACE_SSO_LINK_' + linkToken);
    recordLog(user.role, user.displayName, 'SSO_LINKED', 'เชื่อมกับบัญชี ACE WORK: ' + held.name + ' (' + held.sub + ')', ip, device, 'SUCCESS');
    return { success: true, user: user, message: 'เชื่อมบัญชีแล้ว ครั้งต่อไปเปิดจาก ACE WORK ได้เลย' };
  } catch (error) {
    return { success: false, message: 'เชื่อมบัญชีไม่สำเร็จ กรุณาลองใหม่' };
  }
}
