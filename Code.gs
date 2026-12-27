/**
 * TikTok User & VJ Management Web App
 * Google Sheet ID: 12Y62ZJ1iGAYl55u3hcp26PATNAadHf0Kf0bRdFxFl9Y
 */

const SPREADSHEET_ID = '12Y62ZJ1iGAYl55u3hcp26PATNAadHf0Kf0bRdFxFl9Y'; 
const USER_SHEET_NAME = 'User_Mapping';
const VJ_SHEET_NAME = 'vj mc all';
const ADMIN_SHEET_NAME = 'Admins';
const LOG_SHEET_NAME = 'Logs';

function getSpreadsheet() {
  try {
    return SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SPREADSHEET_ID);
  } catch (e) {
    return SpreadsheetApp.openById(SPREADSHEET_ID);
  }
}

function doGet(e) {
  // ACE CENTRAL: opened from ACE WORK with a one-time ?sso= ticket (WorkSso.gs).
  const sso = aceWorkSsoStart_(e && e.parameter ? e.parameter.sso : '');
  const page = HtmlService.createHtmlOutputFromFile('Index');
  return (sso ? HtmlService.createHtmlOutput(aceWorkSsoPage_(page.getContent(), sso)) : page)
    .setTitle('TikTok User & VJ Filter System (08:00 AM Cutoff)')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function getDataVersion() {
  try {
    const ss = getSpreadsheet();
    const sheet = ss.getSheetByName(USER_SHEET_NAME);
    if (!sheet) return { version: '0' };
    const lastRow = sheet.getLastRow();
    return { version: lastRow + '_' + sheet.getLastColumn() };
  } catch (e) {
    return { version: Date.now().toString() };
  }
}

/**
 * คำนวณวันทำการของระบบโดยตัดรอบที่เวลา 08:00 น.
 */
function getDateStr(d) {
  try {
    const date = d ? new Date(d) : new Date();
    if (isNaN(date.getTime())) return '';
    // ลบเวลาออก 8 ชั่วโมง เพื่อให้เวลา 00:00 - 07:59 น. ตกเป็นของวันทำการเดิม
    const opDate = new Date(date.getTime() - (8 * 60 * 60 * 1000));
    const day = String(opDate.getDate()).padStart(2, '0');
    const month = String(opDate.getMonth() + 1).padStart(2, '0');
    const year = opDate.getFullYear();
    return day + '/' + month + '/' + year;
  } catch (e) {
    return '';
  }
}

function getDateTimeStr(d) {
  try {
    const date = d ? new Date(d) : new Date();
    if (isNaN(date.getTime())) return '';
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    return day + '/' + month + '/' + year + ' ' + hours + ':' + minutes + ':' + seconds;
  } catch (e) {
    return '';
  }
}

function parseInputDate(dateStr) {
  if (!dateStr) return new Date();
  if (typeof dateStr === 'string' && dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
    const parts = dateStr.split('-');
    const now = new Date();
    // ตั้งค่าเวลาเป็น 08:00 น. เพื่อให้ตรงตามรอบวันทำการที่เลือก
    return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 8, 0, 0);
  }
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? new Date() : d;
}

function normalizeVjName(rawVj, knownVjs) {
  if (!rawVj || !rawVj.toString().trim()) return '-';
  let str = rawVj.toString().trim();

  if (str.toLowerCase().includes('nickname') || str.toLowerCase().includes('cast 1') || str.includes('主播')) {
    if (str.includes('/') && (str.includes('nickname') || str.includes('cast'))) return '-';
  }

  let clean = str.replace(/^(Z[-_]?|VJ[-_]?|MC[-_]?|主播\d*[-_]?|Cast\d*[-_]?)/i, '').trim();
  if (!clean) clean = str;

  if (knownVjs && Array.isArray(knownVjs) && knownVjs.length > 0) {
    for (let kv of knownVjs) {
      if (!kv || !kv.vj) continue;
      const sysVj = kv.vj.trim();
      if (clean.toLowerCase() === sysVj.toLowerCase() || str.toLowerCase() === sysVj.toLowerCase()) {
        return sysVj;
      }
      if (clean.toLowerCase().includes(sysVj.toLowerCase()) || sysVj.toLowerCase().includes(clean.toLowerCase())) {
        return sysVj;
      }
    }
  }

  return clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
}

function extractTikTokId(text) {
  if (!text) return '';
  let str = text.toString().trim();

  const urlMatch = str.match(/tiktok\.com\/@([a-zA-Z0-9_\.\-]+)/i);
  if (urlMatch && urlMatch[1]) {
    return urlMatch[1].replace(/[\/\?#].*$/, '').trim();
  }

  const handleMatch = str.match(/@([a-zA-Z0-9_\.\-]+)/);
  if (handleMatch && handleMatch[1]) {
    return handleMatch[1].replace(/[\/\?#].*$/, '').trim();
  }

  if (str.includes('tiktok.com')) {
    let clean = str.replace(/^https?:\/\//i, '').replace(/[\?#].*$/, '');
    let parts = clean.split('/').filter(Boolean);
    for (let p of parts) {
      if (p.startsWith('@')) {
        return p.substring(1).trim();
      }
    }
  }

  let cleaned = str.split(/[\?\s\/,]/)[0].replace(/^@/, '').trim();
  return cleaned;
}

function parseDateTimeAD(input) {
  if (!input) return { dateStr: '', timestamp: 0, opDateStr: '' };
  
  if (input instanceof Date) {
    if (!isNaN(input.getTime())) {
      return {
        dateStr: getDateTimeStr(input),
        opDateStr: getDateStr(input),
        timestamp: input.getTime()
      };
    }
    return { dateStr: '', timestamp: 0, opDateStr: '' };
  }

  let str = input.toString().trim();
  
  const match = str.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (match) {
    const day = parseInt(match[1], 10);
    const month = parseInt(match[2], 10);
    let year = parseInt(match[3], 10);
    if (year > 2400) year -= 543;
    
    const hours = match[4] ? parseInt(match[4], 10) : 0;
    const minutes = match[5] ? parseInt(match[5], 10) : 0;
    const seconds = match[6] ? parseInt(match[6], 10) : 0;

    const d = new Date(year, month - 1, day, hours, minutes, seconds);
    const dayStr = String(day).padStart(2, '0');
    const monthStr = String(month).padStart(2, '0');
    const timePart = match[4] ? ' ' + String(hours).padStart(2, '0') + ':' + String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0') : '';
    
    return {
      dateStr: dayStr + '/' + monthStr + '/' + year + timePart,
      opDateStr: getDateStr(d),
      timestamp: d.getTime()
    };
  }

  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    return {
      dateStr: getDateTimeStr(d),
      opDateStr: getDateStr(d),
      timestamp: d.getTime()
    };
  }

  return { dateStr: str, opDateStr: str.split(' ')[0], timestamp: 0 };
}

function sanitizeDateStr(input) {
  if (!input) return '';
  const info = parseDateTimeAD(input);
  return info.opDateStr || (info.dateStr ? info.dateStr.split(' ')[0] : '');
}

function recordLog(role, stageName, action, details, ip, device, status) {
  try {
    const ss = getSpreadsheet();
    let sheet = ss.getSheetByName(LOG_SHEET_NAME);
    
    if (!sheet) {
      sheet = ss.insertSheet(LOG_SHEET_NAME);
      sheet.appendRow(['Timestamp', 'Role', 'Stage Name', 'Action / Event', 'Details', 'IP', 'Device', 'Details / Status']);
      sheet.getRange(1, 1, 1, 8).setFontWeight('bold').setBackground('#e5e7eb');
    }
    
    sheet.appendRow([
      new Date(),
      role || 'GUEST',
      stageName || 'Visitor',
      action || 'EVENT',
      details || '-',
      ip || 'Unknown IP',
      device || 'Browser',
      status || 'SUCCESS'
    ]);
  } catch (e) {
    Logger.log('Error log: ' + e.message);
  }
}

function getLogData() {
  try {
    const ss = getSpreadsheet();
    const sheet = ss.getSheetByName(LOG_SHEET_NAME);
    if (!sheet) return [];
    
    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) return [];
    
    const logs = [];
    for (let i = data.length - 1; i >= 1; i--) {
      const row = data[i];
      if (row[0]) {
        logs.push({
          timestamp: row[0] ? new Date(row[0]).toLocaleString('th-TH') : '',
          role: row[1] ? row[1].toString().trim() : '-',
          stageName: row[2] ? row[2].toString().trim() : '-',
          action: row[3] ? row[3].toString().trim() : '-',
          details: row[4] ? row[4].toString().trim() : '-',
          ip: row[5] ? row[5].toString().trim() : '-',
          device: row[6] ? row[6].toString().trim() : '-',
          status: row[7] ? row[7].toString().trim() : '-'
        });
      }
    }
    return logs;
  } catch (e) {
    return [];
  }
}

function checkLogin(username, password, clientInfo) {
  try {
    const ss = getSpreadsheet();
    let sheet = ss.getSheetByName(ADMIN_SHEET_NAME);
    
    if (!sheet) {
      sheet = ss.insertSheet(ADMIN_SHEET_NAME);
      sheet.appendRow(['Username', 'Password', 'DisplayName', 'CreatedAt', '', 'CreatedByRole']);
      sheet.getRange(1, 1, 1, 6).setFontWeight('bold').setBackground('#e5e7eb');
      sheet.appendRow(['admin', 'admin1234', 'System Admin', new Date(), '', 'SUPER_ADMIN']);
    }
    
    const data = sheet.getDataRange().getValues();
    const cleanUser = username ? username.toString().trim().toLowerCase() : '';
    const cleanPass = password ? password.toString().trim() : '';
    const ip = clientInfo ? clientInfo.ip : 'Unknown IP';
    const device = clientInfo ? clientInfo.device : 'Unknown Device';

    for (let i = 1; i < data.length; i++) {
      const u = data[i][0] ? data[i][0].toString().trim().toLowerCase() : '';
      const p = data[i][1] ? data[i][1].toString().trim() : '';
      const displayName = data[i][2] ? data[i][2].toString().trim() : u;
      const role = data[i][5] ? data[i][5].toString().trim() : 'ADMIN';

      if (u === cleanUser && p === cleanPass) {
        recordLog(role, displayName, 'LOGIN', 'เข้าสู่ระบบสำเร็จ', ip, device, 'SUCCESS');
        return { success: true, user: { username: u, displayName: displayName, role: role } };
      }
    }

    recordLog('GUEST', cleanUser || 'Unknown', 'LOGIN_FAILED', 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', ip, device, 'FAILED');
    return { success: false, message: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง / 用户名หรือ密码错误' };
  } catch (e) {
    return { success: false, message: 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ: ' + e.message };
  }
}

function logClientEvent(role, stageName, action, details, clientInfo) {
  const ip = clientInfo ? clientInfo.ip : 'Unknown IP';
  const device = clientInfo ? clientInfo.device : 'Unknown Device';
  recordLog(role, stageName, action, details, ip, device, 'SUCCESS');
  return { success: true };
}

function getUploaderList() {
  try {
    const ss = getSpreadsheet();
    const uploadersSet = new Set();

    const adminSheet = ss.getSheetByName(ADMIN_SHEET_NAME);
    if (adminSheet) {
      const adminData = adminSheet.getDataRange().getValues();
      for (let i = 1; i < adminData.length; i++) {
        const name = adminData[i][2] ? adminData[i][2].toString().trim() : (adminData[i][0] ? adminData[i][0].toString().trim() : '');
        if (name) uploadersSet.add(name);
      }
    }

    const vjSheet = ss.getSheetByName(VJ_SHEET_NAME);
    if (vjSheet) {
      const vjData = vjSheet.getDataRange().getValues();
      for (let i = 1; i < vjData.length; i++) {
        const name = vjData[i][1] ? vjData[i][1].toString().trim() : '';
        if (name) uploadersSet.add(name);
      }
    }

    if (uploadersSet.size === 0) uploadersSet.add('System Admin');
    return Array.from(uploadersSet).sort();
  } catch (e) {
    return ['System Admin'];
  }
}

function getVjAndTeamData() {
  try {
    const ss = getSpreadsheet();
    const sheet = ss.getSheetByName(VJ_SHEET_NAME);
    const uploaderList = getUploaderList();
    const defaultTeams = ['C-ACE', '103 - ACE', 'A - ACE', 'B - ACE', '106-ACE', 'Z-ACE', 'ACE-108', 'T-ACE'];

    if (!sheet) {
      return { teams: defaultTeams, vjList: [], uploaders: uploaderList };
    }
    
    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) return { teams: defaultTeams, vjList: [], uploaders: uploaderList };

    const tiktokCol = 0; // Col A
    const vjCol = 1;     // Col B
    const teamCol = 2;   // Col C

    const teamSet = new Set(defaultTeams);
    const vjList = [];
    const vjMap = {};

    for (let i = 1; i < data.length; i++) {
      const vjNameRaw = data[i][vjCol] ? data[i][vjCol].toString().trim() : '';
      const teamNameRaw = data[i][teamCol] ? data[i][teamCol].toString().trim() : '';
      const vjTiktokIdRaw = data[i][tiktokCol] ? data[i][tiktokCol].toString().trim().replace(/^@/, '') : '';

      if (vjNameRaw && vjNameRaw.toUpperCase() !== 'NAME' && vjNameRaw.toUpperCase() !== 'VJ NAME') {
        const vjName = vjNameRaw;
        const teamName = teamNameRaw || 'ไม่ระบุทีม';

        if (teamName && teamName !== 'ไม่ระบุทีม' && teamName !== '-') {
          teamSet.add(teamName);
        }

        const cleanKey = vjName.toLowerCase();
        if (!vjMap[cleanKey]) {
          vjMap[cleanKey] = {
            vj: vjName,
            team: teamName,
            vjTiktokId: vjTiktokIdRaw || vjName
          };
          vjList.push(vjMap[cleanKey]);
        } else {
          if (teamName && teamName !== 'ไม่ระบุทีม' && teamName !== '-') {
            vjMap[cleanKey].team = teamName;
          }
        }
      }
    }
    
    const sortedTeams = Array.from(teamSet).sort();
    vjList.sort((a, b) => a.vj.localeCompare(b.vj));
    
    return { teams: sortedTeams, vjList: vjList, uploaders: uploaderList };
  } catch (e) {
    return { teams: ['C-ACE', '103 - ACE', 'A - ACE', 'B - ACE', '106-ACE', 'Z-ACE', 'ACE-108', 'T-ACE'], vjList: [], uploaders: ['System Admin'] };
  }
}

function getTeamByVjName(vjName, vjList) {
  if (!vjName || vjName === '-') return 'ไม่ระบุทีม';
  const cleanVj = vjName.trim().toLowerCase();

  if (!vjList || !Array.isArray(vjList) || vjList.length === 0) return 'ไม่ระบุทีม';

  for (let item of vjList) {
    if (item && item.vj && item.vj.trim().toLowerCase() === cleanVj) {
      return item.team || 'ไม่ระบุทีม';
    }
  }

  for (let item of vjList) {
    if (!item || !item.vj) continue;
    const sysVj = item.vj.trim().toLowerCase();
    if (cleanVj.includes(sysVj) || sysVj.includes(cleanVj)) {
      return item.team || 'ไม่ระบุทีม';
    }
  }

  return 'ไม่ระบุทีม';
}

function getUserData() {
  try {
    const ss = getSpreadsheet();
    let sheet = ss.getSheetByName(USER_SHEET_NAME);
    const newHeader = ['ID TikTok', 'User Name', 'TikTok URL', 'Assigned VJ', 'Team', 'เหรียญวันนี้', 'เหรียญเดือนนี้', 'Last Updated', 'Uploaded By', 'Total Days', 'Submission Dates'];

    if (!sheet) {
      sheet = ss.insertSheet(USER_SHEET_NAME);
      sheet.appendRow(newHeader);
      sheet.getRange(1, 1, 1, 11).setFontWeight('bold').setBackground('#e5e7eb');
      return { users: [], dataVersion: '0', cutoffTimeNotice: '08:00 น.' };
    }

    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) return { users: [], dataVersion: '1_0', cutoffTimeNotice: '08:00 น.' };

    const vjData = getVjAndTeamData();
    const vjTiktokMap = {};
    if (vjData && vjData.vjList) {
      vjData.vjList.forEach(item => {
        if (item.vj) {
          vjTiktokMap[item.vj.toLowerCase()] = item.vjTiktokId || item.vj;
        }
      });
    }

    // คำนวณวันทำการ ณ ปัจจุบันโดยตัดรอบที่เวลา 08:00 น.
    const todayDateStr = getDateStr(new Date());
    const users = [];
    const hasCoinCols = data[0].length >= 11;

    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (row[0] || row[2]) {
        let rawId = row[0] ? row[0].toString().trim() : '';
        let rawUrl = row[2] ? row[2].toString().trim() : '';

        const tiktokId = extractTikTokId(rawUrl) || extractTikTokId(rawId) || rawId.replace(/^@/, '');
        if (!tiktokId) continue;

        const userName = (row[1] && row[1].toString().trim()) ? row[1].toString().trim() : tiktokId;
        const tiktokUrl = 'https://www.tiktok.com/@' + tiktokId;
        
        const rawVj = row[3] ? row[3].toString().trim() : '-';
        const vjNameVal = normalizeVjName(rawVj, vjData.vjList);
        const vjTiktokIdVal = vjTiktokMap[vjNameVal.toLowerCase()] || vjNameVal;

        let teamName = getTeamByVjName(vjNameVal, vjData.vjList);
        if (teamName === 'ไม่ระบุทีม' && row[4]) {
          teamName = row[4].toString().trim();
        }

        let todayCoins = 0;
        let monthlyCoins = 0;
        let dtInfo, updatedAtStr, updatedAtTime, uploadedBy, rawDatesStr, totalDaysIdx, datesIdx;

        if (hasCoinCols) {
          todayCoins = parseFloat(row[5]) || 0;
          monthlyCoins = parseFloat(row[6]) || 0;
          dtInfo = parseDateTimeAD(row[7]);
          uploadedBy = row[8] ? row[8].toString().trim() : '-';
          totalDaysIdx = 9;
          datesIdx = 10;
        } else {
          dtInfo = parseDateTimeAD(row[5]);
          uploadedBy = row[6] ? row[6].toString().trim() : '-';
          totalDaysIdx = 7;
          datesIdx = 8;
        }

        updatedAtStr = dtInfo.dateStr;
        updatedAtTime = dtInfo.timestamp;

        rawDatesStr = row[datesIdx] ? row[datesIdx].toString().trim() : '';
        let datesArr = [];
        if (rawDatesStr) {
          datesArr = rawDatesStr.split(',')
            .map(s => sanitizeDateStr(s))
            .filter(s => s.length > 0);
        }

        if (datesArr.length === 0 && updatedAtStr) {
          const dStr = sanitizeDateStr(updatedAtStr);
          if (dStr) datesArr.push(dStr);
        }

        const uniqueDates = Array.from(new Set(datesArr));
        let totalDays = parseInt(row[totalDaysIdx]) || uniqueDates.length || 1;
        if (uniqueDates.length > 0) totalDays = uniqueDates.length;

        const isToday = uniqueDates.includes(todayDateStr) || (sanitizeDateStr(updatedAtStr) === todayDateStr);

        users.push({
          rowNum: i + 1,
          tiktokId: tiktokId,
          userName: userName,
          tiktokUrl: tiktokUrl,
          vjName: vjNameVal,
          vjTiktokId: vjTiktokIdVal,
          teamName: teamName,
          todayCoins: todayCoins,
          monthlyCoins: monthlyCoins,
          updatedAt: updatedAtStr,
          updatedAtTime: updatedAtTime,
          uploadedBy: uploadedBy,
          isUpdatedToday: isToday,
          totalDays: totalDays,
          submissionDates: uniqueDates
        });
      }
    }

    users.sort((a, b) => b.updatedAtTime - a.updatedAtTime);
    const versionObj = getDataVersion();

    return { users: users, dataVersion: versionObj.version, cutoffTimeNotice: '08:00 น.' };
  } catch (e) {
    throw new Error('ไม่สามารถดึงข้อมูล User ได้: ' + e.message);
  }
}

function processParsedExcelData(items, customDateStr, customUploader, userInfo, clientInfo) {
  try {
    if (!items || !Array.isArray(items) || items.length === 0) {
      return { success: false, message: 'ไม่พบข้อมูลในไฟล์ Excel ที่อัปโหลด' };
    }

    const ss = getSpreadsheet();
    let sheet = ss.getSheetByName(USER_SHEET_NAME);
    const newHeader = ['ID TikTok', 'User Name', 'TikTok URL', 'Assigned VJ', 'Team', 'เหรียญวันนี้', 'เหรียญเดือนนี้', 'Last Updated', 'Uploaded By', 'Total Days', 'Submission Dates'];
    
    if (!sheet) {
      sheet = ss.insertSheet(USER_SHEET_NAME);
      sheet.appendRow(newHeader);
      sheet.getRange(1, 1, 1, 11).setFontWeight('bold').setBackground('#e5e7eb');
    } else {
      if (sheet.getLastColumn() < 11) {
        sheet.getRange(1, 1, 1, 11).setValues([newHeader]).setFontWeight('bold').setBackground('#e5e7eb');
      }
    }

    const vjData = getVjAndTeamData();

    const existingData = sheet.getDataRange().getValues();
    const existingMap = new Map();

    for (let i = 1; i < existingData.length; i++) {
      const existingId = existingData[i][0] ? existingData[i][0].toString().trim().toLowerCase().replace(/^@/, '') : '';
      const existingVjRaw = existingData[i][3] ? existingData[i][3].toString().trim() : '-';
      const existingVj = normalizeVjName(existingVjRaw, vjData.vjList).toLowerCase();

      if (existingId) {
        existingMap.set(existingId + '|' + existingVj, {
          rowNum: i + 1,
          userName: existingData[i][1] ? existingData[i][1].toString().trim() : '',
          todayCoins: parseFloat(existingData[i][5]) || 0,
          monthlyCoins: parseFloat(existingData[i][6]) || 0,
          lastUpdateStr: existingData[i][7] ? existingData[i][7].toString().trim() : '',
          totalDays: parseInt(existingData[i][9]) || 0,
          submissionDatesStr: existingData[i][10] ? existingData[i][10].toString().trim() : ''
        });
      }
    }

    const uploadTimestamp = parseInputDate(customDateStr);
    const targetDateStr = getDateStr(uploadTimestamp);
    const targetMonthYear = targetDateStr.split('/').slice(1).join('/');
    const uploadDateTimeFormatted = getDateTimeStr(uploadTimestamp);
    
    let uploadedBy = customUploader ? customUploader.trim() : '';
    if (!uploadedBy && userInfo) uploadedBy = userInfo.displayName || userInfo.username;
    if (!uploadedBy) uploadedBy = 'System Admin';

    let addedCount = 0;
    let updatedCount = 0;
    const processedBatchKeys = new Set();
    const rowsToAppend = [];

    items.forEach(item => {
      const tiktokId = extractTikTokId(item.tiktokUrl) || extractTikTokId(item.tiktokId);
      if (!tiktokId) return;

      const userName = item.userName || tiktokId;
      const vjName = normalizeVjName(item.vjName, vjData.vjList);
      let teamName = getTeamByVjName(vjName, vjData.vjList);
      if (teamName === 'ไม่ระบุทีม' && item.teamName && item.teamName !== '-') {
        teamName = item.teamName;
      }

      const coinsInput = parseFloat(item.coins) || 0;
      const tiktokUrl = 'https://www.tiktok.com/@' + tiktokId;
      const compositeKey = tiktokId.toLowerCase() + '|' + vjName.toLowerCase();

      if (processedBatchKeys.has(compositeKey)) return;
      processedBatchKeys.add(compositeKey);

      if (existingMap.has(compositeKey)) {
        const existingItem = existingMap.get(compositeKey);
        const rowNum = existingItem.rowNum;

        let datesArr = existingItem.submissionDatesStr
          ? existingItem.submissionDatesStr.split(',').map(s => sanitizeDateStr(s)).filter(s => s.length > 0)
          : [];

        if (datesArr.length === 0 && existingItem.lastUpdateStr) {
          const dStr = sanitizeDateStr(existingItem.lastUpdateStr);
          if (dStr) datesArr.push(dStr);
        }

        if (!datesArr.includes(targetDateStr)) {
          datesArr.unshift(targetDateStr);
        }

        const uniqueDates = Array.from(new Set(datesArr));
        const totalDays = uniqueDates.length;
        const datesStr = uniqueDates.join(',');
        const finalUserName = (userName && userName !== tiktokId) ? userName : (existingItem.userName || tiktokId);

        const todayCoins = coinsInput;
        let monthlyCoins = existingItem.monthlyCoins;

        const lastMonthYear = existingItem.lastUpdateStr ? existingItem.lastUpdateStr.split(' ')[0].split('/').slice(1).join('/') : '';
        if (lastMonthYear === targetMonthYear) {
          monthlyCoins = existingItem.monthlyCoins + coinsInput;
        } else {
          monthlyCoins = coinsInput;
        }

        sheet.getRange(rowNum, 1, 1, 11).setValues([[
          tiktokId, finalUserName, tiktokUrl, vjName, teamName,
          todayCoins, monthlyCoins, uploadDateTimeFormatted, uploadedBy, totalDays, datesStr
        ]]);

        updatedCount++;
      } else {
        const uniqueDates = [targetDateStr];
        const totalDays = 1;
        const datesStr = targetDateStr;
        const todayCoins = coinsInput;
        const monthlyCoins = coinsInput;

        rowsToAppend.push([
          tiktokId, userName, tiktokUrl, vjName, teamName,
          todayCoins, monthlyCoins, uploadDateTimeFormatted, uploadedBy, totalDays, datesStr
        ]);

        addedCount++;
      }
    });

    if (rowsToAppend.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, rowsToAppend.length, 11).setValues(rowsToAppend);
    }

    const userRole = userInfo ? userInfo.role : 'ADMIN';
    const stageName = userInfo ? userInfo.displayName : 'Admin';
    const ip = clientInfo ? clientInfo.ip : 'Unknown IP';
    const device = clientInfo ? clientInfo.device : 'Unknown Device';
    
    recordLog(
      userRole, stageName, 'EXCEL_UPLOAD', 
      'อัปโหลดข้อมูล (รอบวันทำการ 08:00 น. | เพิ่มใหม่: ' + addedCount + ' รายการ, อัปเดต: ' + updatedCount + ' รายการ)', 
      ip, device, 'SUCCESS'
    );

    return {
      success: true,
      message: 'นำเข้าข้อมูลเรียบร้อยแล้ว!\n(รอบวันทำการสัดส่วนอัปเดต 08:00 น.)\nเพิ่มใหม่ ' + addedCount + ' รายการ, อัปเดต ' + updatedCount + ' รายการ'
    };

  } catch (e) {
    return { success: false, message: 'เกิดข้อผิดพลาดในการประมวลผลไฟล์ Excel: ' + e.message };
  }
}

function processBulkUpload(rawText, defaultTeam, defaultVj, customDateStr, customUploader, userInfo, clientInfo) {
  try {
    if (!rawText || !rawText.trim()) {
      return { success: false, message: 'กรุณาวางข้อมูลข้อความหรือลิงก์ก่อนอัปโหลด' };
    }

    const vjData = getVjAndTeamData();
    const items = [];
    const lines = rawText.split(/\r?\n/);

    lines.forEach(line => {
      const trimmedLine = line.trim();
      if (!trimmedLine) return;

      const extractedId = extractTikTokId(trimmedLine);
      if (extractedId) {
        const vjName = normalizeVjName(defaultVj, vjData.vjList);
        const teamName = getTeamByVjName(vjName, vjData.vjList) || defaultTeam || '-';
        items.push({
          tiktokId: extractedId,
          userName: extractedId,
          vjName: vjName,
          teamName: teamName,
          coins: 0
        });
      }
    });

    return processParsedExcelData(items, customDateStr, customUploader, userInfo, clientInfo);
  } catch (e) {
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + e.message };
  }
}

function deleteUser(tiktokId, vjName, userInfo, clientInfo) {
  try {
    const ss = getSpreadsheet();
    const sheet = ss.getSheetByName(USER_SHEET_NAME);
    if (!sheet) return { success: false, message: 'ไม่พบ Sheet ข้อมูล' };
    
    const data = sheet.getDataRange().getValues();
    const targetId = tiktokId.toString().trim().toLowerCase().replace(/^@/, '');
    const targetVj = vjName ? vjName.toString().trim().toLowerCase() : '';
    
    for (let i = 1; i < data.length; i++) {
      const currentId = data[i][0] ? data[i][0].toString().trim().toLowerCase().replace(/^@/, '') : '';
      const currentVj = data[i][3] ? data[i][3].toString().trim().toLowerCase() : '';
      
      if (currentId === targetId && (targetVj === '' || currentVj === targetVj)) {
        sheet.deleteRow(i + 1);
        
        const userRole = userInfo ? userInfo.role : 'ADMIN';
        const stageName = userInfo ? userInfo.displayName : 'Admin';
        const ip = clientInfo ? clientInfo.ip : 'Unknown IP';
        const device = clientInfo ? clientInfo.device : 'Unknown Device';
        
        recordLog(userRole, stageName, 'DELETE_USER', 'ลบ User TikTok ID: @' + targetId + ' (VJ: ' + (vjName || '-') + ')', ip, device, 'SUCCESS');
        return { success: true, message: 'ลบข้อมูลเรียบร้อยแล้ว / 已成功删除数据' };
      }
    }
    return { success: false, message: 'ไม่พบรายการที่ต้องการลบ' };
  } catch (error) {
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + error.message };
  }
}
