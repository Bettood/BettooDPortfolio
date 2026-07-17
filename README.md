# Portfolio — เว็บรวมผลงาน (static + admin ผ่าน GitHub)

เว็บพอร์ตโฟลิโอแบบ static (HTML/CSS/JS ล้วน ไม่มีเซิร์ฟเวอร์) ธีม light-minimal หรูๆ
เลือกดูตามหมวดหมู่ได้ คลิกดูรายละเอียดแต่ละงาน (มีลิงก์ได้หลายฝั่ง)
มี **หน้าแอดมิน** ที่แก้ข้อมูล/อัปรูป แล้ว commit เข้า GitHub ให้เอง — แก้จากที่ไหนก็ได้ รวมมือถือ

## ไฟล์ในโปรเจกต์

| ไฟล์ | หน้าที่ |
|---|---|
| `index.html` | หน้าสาธารณะ (แกลเลอรี + filter + modal รายละเอียด) |
| `admin.html` | หน้าแอดมิน (เชื่อม GitHub ด้วย token) |
| `assets/css/styles.css` | ธีมใช้ร่วมกัน |
| `assets/js/app.js` | โหลด/เรนเดอร์/ฟิลเตอร์ ฝั่งสาธารณะ |
| `assets/js/admin.js` | ฟอร์มแอดมิน + GitHub Contents API |
| `data/works.json` | ข้อมูลผลงานทั้งหมด (แอดมินแก้ไฟล์นี้) |
| `images/` | รูปหน้าปก (แอดมิน commit เข้ามา) |

---

## วิธี deploy (ครั้งแรก)

### 1. สร้าง GitHub repo
- ไปที่ [github.com/new](https://github.com/new) สร้าง repo **public** (เพื่อใช้ Pages ฟรี) เช่น `film-portfolio`

### 2. push โฟลเดอร์นี้ขึ้น repo
ในโฟลเดอร์ `portfolio/`:
```bash
git init
git add .
git commit -m "Initial portfolio"
git branch -M main
git remote add origin https://github.com/<username>/<repo>.git
git push -u origin main
```
> ถ้ามี `gh` CLI: `gh repo create <repo> --public --source . --push`

### 3. เปิด GitHub Pages
- ใน repo → **Settings → Pages**
- **Source: Deploy from a branch** → **Branch: `main` / root (`/`)** → Save
- รอสักครู่ เว็บจะขึ้นที่ `https://<username>.github.io/<repo>/`

### 4. สร้าง token สำหรับหน้าแอดมิน
- [github.com/settings/tokens](https://github.com/settings/tokens) → **Fine-grained tokens → Generate new token**
- **Repository access:** Only select repositories → เลือก repo นี้
- **Permissions → Repository permissions → Contents: Read and write**
- Generate → **คัดลอก token เก็บไว้** (จะเห็นครั้งเดียว)

### 5. เริ่มใช้หน้าแอดมิน
- เปิด `https://<username>.github.io/<repo>/admin.html`
- กรอก **owner** (username), **repo**, **branch** (`main`), **token** → กด **เชื่อม & โหลดข้อมูล**
- แก้ชื่อเว็บ / ข้อความแนะนำตัว / หมวดหมู่ และ เพิ่ม-แก้-ลบ-เรียงผลงาน + อัปรูป
- กด **💾 บันทึกขึ้น GitHub** → เว็บอัปเดตอัตโนมัติใน ~1 นาที

---

## ความปลอดภัยของ token

- token เก็บใน **localStorage ของเบราว์เซอร์เครื่องที่คุณใช้** เท่านั้น ไม่ถูกส่งไปที่ไหนนอกจาก `api.github.com`
- ใช้ **fine-grained PAT** ที่ให้สิทธิ์ **เฉพาะ repo นี้** และ **เฉพาะ Contents** — ถ้าหลุดก็จำกัดความเสียหาย
- ปุ่ม **ล้าง token** ในหน้าแอดมินไว้ลบออกจากเครื่อง (เช่น เครื่องสาธารณะ)
- อย่าใช้หน้าแอดมินบนเครื่องที่ไม่ไว้ใจ

## สำรองข้อมูล
- หน้าแอดมินมีปุ่ม **Export JSON** (ดาวน์โหลด `works.json` ปัจจุบัน) และ **Import JSON**
  เผื่อทำ backup หรือย้ายข้อมูล

---

## แก้ไข/ดูในเครื่อง (นักพัฒนา)
เว็บเป็น static แต่ต้องเสิร์ฟผ่าน http (เพราะ `fetch` ไฟล์ json):
```bash
npx --yes http-server portfolio -p 8765
# เปิด http://localhost:8765/index.html
```
> ฝั่งแอดมินเชื่อม GitHub จริงต้องใช้ token — ทดสอบ logic ในเครื่องได้ผ่านปุ่ม Export/Import
