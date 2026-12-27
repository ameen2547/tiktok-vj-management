# ACE CENTRAL: เข้า TikTok User Management ต่อจาก ACE WORK

กดเปิด **TikTok User Management** จากเมนู QR & ระบบ ACE ใน ACE WORK ATTENDANCE แล้วเข้าได้เลยโดยไม่ต้องใส่รหัสซ้ำ
โค้ดอยู่ใน `WorkSso.gs` และ `work_sso.html` (ต้องเพิ่มทั้งสองไฟล์ในโปรเจกต์ Apps Script)

## ตั้งค่า (ครั้งเดียว)

1. ACE WORK ATTENDANCE > QR & ระบบ ACE > ลิงก์ของแต่ละระบบ: ใส่ลิงก์ `/exec` ของ TikTok User Management แล้วบันทึก
2. โปรเจกต์ Apps Script ของ TikTok User Management > การตั้งค่าโปรเจ็กต์ > Script Properties > เพิ่ม `ACE_SSO_SECRET` เป็นรหัสเดียวกับ ACE WORK (ปุ่ม **สร้างรหัสเชื่อม** ใน ACE WORK)
3. Deploy เวอร์ชันใหม่ของ Web App

ไม่ตั้ง `ACE_SSO_SECRET` = ปิดใช้งาน การเข้าสู่ระบบเดิมไม่เปลี่ยน

## กติกา

- ตั๋วในลิงก์ `?sso=` เซ็นด้วย HMAC-SHA256 ใช้ได้ครั้งเดียว อายุ 2 นาที รับเฉพาะตั๋วที่ระบุ `aud: tiktok` และไม่มีรหัสผ่านในตั๋ว
- ครั้งแรก: ใส่ชื่อผู้ใช้และรหัสผ่านของระบบนี้ (ชีต `Admins`) 1 ครั้งเพื่อเชื่อมบัญชี เก็บในชีต `SSO_Links` (ลบแถว = ยกเลิกการเชื่อม)
- ครั้งต่อไป: เข้าบัญชีที่เชื่อมไว้ ด้วยชื่อและสิทธิ์ตามชีต `Admins` ตอนนั้น ถ้าบัญชีถูกลบ ระบบจะให้เชื่อมใหม่
- ACE WORK ไม่ออกตั๋วให้บัญชีที่ถูกล็อก ลาออก หรือถูกลบ

ทดสอบ: `node --test tests/*.test.js`
