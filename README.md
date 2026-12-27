# TikTok User & VJ Management Web App

ระบบคัดกรองและจัดการข้อมูล User / VJ TikTok เชื่อมต่อกับ Google Sheets พร้อมหน้า Web App สำหรับคัดกรอง แสดงผลสถิติ และนำเข้าข้อมูล Excel / Bulk Text

---

## 📁 โครงสร้างไฟล์ใน Repository

```text
.
├── Code.gs             # โค้ดฝั่ง Server (Google Apps Script)
├── Index.html          # หน้าจอ Web App (HTML / Tailwind CSS / JavaScript)
├── WorkSso.gs          # เข้าระบบต่อจาก ACE WORK ATTENDANCE (ดู docs/WORK_SSO.md)
├── work_sso.html       # หน้าต่างเชื่อมบัญชีครั้งแรก
├── appsscript.json     # ไฟล์ Manifest สำหรับตั้งค่า Google Apps Script
├── .clasp.json.sample  # ตัวอย่างไฟล์ตั้งค่า Clasp (สำหรับใช้ Clasp CLI)
├── .gitignore          # ละเว้นไฟล์ที่ไม่ต้องการอัปขึ้น GitHub
└── README.md           # เอกสารอธิบายการใช้งานและการติดตั้ง
```

---

## 🚀 วิธีนำโปรเจกต์ขึ้น Google Apps Script & GitHub

### วิธีที่ 1: อัปโหลดผ่าน GitHub และคัดลอกลง Google Apps Script (แนะนำสำหรับมือใหม่)

1. **สร้าง Repository ใหม่บน GitHub:**
   - ไปที่ [GitHub](https://github.com/new) แล้วสร้าง Repository ใหม่ (เช่น `tiktok-vj-management`)
   - อัปโหลดไฟล์ทั้งหมดในโฟลเดอร์นี้ขึ้นไปบน Repository

2. **นำโค้ดไปใส่ใน Google Apps Script:**
   - เปิด Google Sheets ของคุณ
   - ไปที่เมนู **ส่วนขยาย (Extensions)** > **Apps Script**
   - สร้างไฟล์ใหม่ 4 ไฟล์:
     - `Code.gs` : คัดลอกเนื้อหาจากไฟล์ `Code.gs`
     - `Index.html` : คัดลอกเนื้อหาจากไฟล์ `Index.html`
     - `WorkSso.gs` และ `work_sso.html` : คัดลอกจากไฟล์ชื่อเดียวกัน (จำเป็น ถ้าขาด หน้าเว็บจะเปิดไม่ได้)
   - (ตัวเลือก) เปิดการมองเห็น `appsscript.json` ในตั้งค่าโครงการ และวางเนื้อหาจาก `appsscript.json`

3. **Deploy Web App:**
   - กดปุ่ม **การทำให้ใช้งานได้ (Deploy)** > **การทำให้ใช้งานได้รายการใหม่ (New deployment)**
   - เลือกประเภทเป็น **เว็บแอป (Web App)**
   - เลือก **ดำเนินการในฐานะ (Execute as):** `ฉัน (Me)`
   - เลือก **ผู้มีสิทธิ์เข้าถึง (Who has access):** `ทุกคน (Anyone)`
   - กด **ทำให้ใช้งานได้ (Deploy)** และคัดลอก Web App URL ไปใช้งาน

---

### วิธีที่ 2: ใช้ Clasp CLI (สำหรับ Developer)

1. **ติดตั้ง Clasp:**
   ```bash
   npm install -g @google/clasp
   ```

2. **Login เข้าสู่ Google Account:**
   ```bash
   clasp login
   ```

3. **คัดลอก `.clasp.json.sample` ไปเป็น `.clasp.json`:**
   ```bash
   cp .clasp.json.sample .clasp.json
   ```
   จากนั้นแก้ไข `scriptId` ให้ตรงกับ Script ID ของโครงการ Google Apps Script ของคุณ

4. **Push โค้ดไปยัง Google Apps Script:**
   ```bash
   clasp push
   ```

---

## 📊 โครงสร้าง Sheet ใน Google Sheets

ระบบจะใช้งาน Sheet ทั้งหมด 4 หน้าหลัก ดังนี้:
1. `User_Mapping` - เก็บข้อมูล User, VJ, ทีม, จำนวนเหรียญ และประวัติการส่ง
2. `vj mc all` - เก็บรายชื่อ VJ, ทีม และ TikTok ID
3. `Admins` - เก็บข้อมูลผู้ใช้งานระบบ (Username, Password, Role)
4. `Logs` - บันทึกประวัติการเข้าใช้งานและกิจกรรมในระบบ

---

## 🛡️ การรักษาความปลอดภัย

- อย่าลืมเปลี่ยน Password ของ Admin เริ่มต้นใน Sheet `Admins`
- ไฟล์ `.clasp.json` ถูกระบุไว้ใน `.gitignore` แล้ว เพื่อป้องกันไม่ให้ Script ID หลุดขึ้น Repository สาธารณะ
