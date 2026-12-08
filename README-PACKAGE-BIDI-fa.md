# بستهٔ اصلاح تراز متن و ترتیب دوسویه (Bidi) — MyApp (۱۴۰۵/۰۹/۱۶)

این بسته نسخهٔ کامل و اجرایی اپلیکیشن را همراه با دو اصلاح در بر دارد:

1. **چپ‌چین/وسط‌چین/راست‌چین (و دوطرفه)** در همهٔ Rich Textboxها و **حفظ تراز هنگام Paste**
   (`CHANGE-NOTES-ALIGN-fa.md`)
2. **ترتیب درست «چپ‌به‌راست» و «راست‌به‌چپ»**: کدها و شماره‌هایی مثل `22557–0285` دیگر در متن
   فارسی برعکس (`0285–22557`) نمایش داده نمی‌شوند (`CHANGE-NOTES-BIDI-fa.md`)

## ساختار

```
MyApp-Align-Fix/
├─ app/                       ← نسخهٔ نهایی (همین‌ها را جای‌گزین کنید)
│  ├─ index.html              ← فایل اصلی اصلاح‌شده
│  ├─ source-format.js        ← اصلاح‌شده (بدون تحمیل direction/text-align)
│  ├─ cloud.js, supabase.js, supabase-js.js, purify.min.js,
│  │  bootstrap*.css/js      ← بدون تغییر
│  ├─ server.js               ← سرور سادهٔ محلی
│  ├─ CHANGE-NOTES-BIDI-fa.md  ← اصلاح ترتیب دوسویه (تازه)
│  ├─ CHANGE-NOTES-ALIGN-fa.md ← اصلاح تراز
│  ├─ CHANGE-NOTES-PASTE-fa.md
│  ├─ CHANGE-NOTES-TYPO-fa.md
│  ├─ CHANGE-NOTES-fa.md
│  ├─ README-PASTE-SPECIAL-fa.md
│  └─ README-RESPONSIVE-fa.txt
├─ original-backup/           ← نسخهٔ اصلی و دست‌نخورده (برای بازگشت کامل)
│  ├─ index.html
│  └─ source-format.js
├─ previous-version/          ← نسخهٔ قبل از اصلاح Bidi (با اصلاح تراز)
│  └─ index.html
├─ tests/                     ← تست‌های خودکار Playwright + شاهد تصویری
│  ├─ bidi-e2e.js             (۱۱/۱۱)
│  ├─ bidi-paste-ltr.js       (۴/۴)
│  ├─ bidi-local.js           (۳/۳)
│  ├─ bidi-app-before.png / bidi-app-after.png  (شاهد تصویری)
│  ├─ align-e2e.js            (۱۴/۱۴)
│  ├─ align-boxes.js          (۵/۵)
│  ├─ align-shot.js           (تولید تصویر شاهد)
│  ├─ align-check.png         (پاراگراف راست/وسط/چپ/دوطرفه بعد از Paste)
│  ├─ e2e.js                  (۱۱/۱۱)
│  ├─ measure.js              (۳۶/۳۶)
│  ├─ mk-test.js              (ساخت نسخهٔ تستِ index-test.html)
│  └─ typo-lang.js, typo-all.js, typo-isolation.js, ...
└─ README-fa.md               ← همین فایل
```

## چه چیزی تغییر کرده است؟

فقط دو فایل: `app/index.html` و `app/source-format.js`.

1. **تراز بدون `execCommand`**: تابع جدید `alignSelection()` مقدار `text-align` صریح (`left/center/right/justify`) را روی بلوک‌های داخل انتخاب می‌نویسد؛ روی متنِ راست‌چینِ پیش‌فرض هم «راست‌چین» حالا واقعاً ثبت می‌شود و در ذخیره می‌ماند.
2. **دکمهٔ فعال درست**: `aria-pressed` از `text-align` محاسبه‌شدهٔ بلوک جاری خوانده می‌شود.
3. **Paste وفادار به بلوک‌ها**: `pasteInsertBlocks()` پاراگراف جاری را نصف می‌کند و بلوک‌های چسبیده را بین دو نیمه درج می‌کند (هم در Paste معمولی، هم «چسباندن ویژه»)؛ دیگر `<p>`های چسبیده به `<span>` درون‌خطی تبدیل نمی‌شوند.
4. **بدون تحمیل جهت**: `source-format.js` دیگر `direction: ltr` / `unicode-bidi` / `vertical-align` را تزریق نمی‌کند مگر منبع خودش نوشته باشد؛ `text-align: start|end` به `left|right` فیزیکی تبدیل می‌شود و روی `<table>` نوشته نمی‌شود.
5. **ترتیب دوسویه (BidiText)**: هر «جزیرهٔ» چپ‌به‌راست (کد/شماره/واژهٔ لاتین) در یک `<bdi dir="ltr">` ایزوله می‌شود تا در متن راست‌به‌چپ برعکس نشود؛ در حالت انگلیسی، جزیره‌های فارسی در `<bdi dir="rtl">`. متن ذخیره‌شده دست‌نخورده می‌ماند (تگ‌ها هنگام ذخیره حذف می‌شوند)، مکان‌نما و Undo سالم است و روی همهٔ کادرها، Paste، تایپ زنده و نسخهٔ محلی اعمال می‌شود.

جزئیات کامل: `app/CHANGE-NOTES-ALIGN-fa.md` و `app/CHANGE-NOTES-BIDI-fa.md`.

## اجرا

```bash
cd app
node -e "require('./server.js')(8099)"
# سپس مرورگر: http://localhost:8099/
```
یا فقط `app/index.html` را در مرورگر باز کنید.

## بازگشت به نسخهٔ قبل

```bash
# فقط این اصلاح را برگردانید (نسخهٔ قبل از Bidi):
cp previous-version/index.html app/index.html

# یا بازگشت کامل به نسخهٔ اولیه:
cp original-backup/index.html app/index.html
cp original-backup/source-format.js app/source-format.js
```

## اجرای تست‌ها (اختیاری)

```bash
npm i playwright        # یا: npx playwright install chromium
node tests/mk-test.js   # ساخت index-test.html از app/index.html
npx serve -l 8123 .     # سرو پوشهٔ بسته روی پورت ۸۱۲۳
node tests/bidi-e2e.js
node tests/bidi-paste-ltr.js
node tests/align-e2e.js
node tests/align-boxes.js
node tests/e2e.js
node tests/measure.js
```

> توجه: نسخهٔ Local read-only (آفلاین، بدون ورود) با نام
> `MyApp-Local-ReadOnly-1405-09-16.zip` هم **با همین اصلاحات دوباره ساخته شده** و
> اصلاح Bidi در آن فعال است (چون آن نسخه هم محتوا را نمایش می‌دهد).
