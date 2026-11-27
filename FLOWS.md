# Main flows

## Patient booking
- Start: #/ (حجز موعد)
- Steps: type name + phone → التالي → pick symptoms → التالي → choose رقية/حجامة, day, free slot → التالي → تأكيد الحجز
- Expect: "تم تأكيد حجزك"; booked slots show "محجوز"; double booking returns error

## Raqi login
- Start: #/raqi; enter PIN 1234 → دخول
- Expect: tabs المواعيد / التشخيص والعلاج / سجل الحالات / دليل الحالات / الإعدادات

## Appointments
- List shows patient rows, buttons التشخيص / تذكير / done / cancel; حجز يدوي dialog books

## Diagnosis
- Select symptoms → ranked cases with قوي/متوسط/ضعيف → plan tabs (وصف الحالة، الآيات، الأدعية، البرنامج المنزلي، إرسال واتساب) → wa.me link with message; حفظ في السجل

## Cases log
- Saved cases listed; فتح / إعادة إرسال / delete

## Settings
- Edit hours/durations/videos → حفظ الإعدادات → toast

# Requested change checks
- More cases & symptoms from deeper research (new categories visible in guide + diagnosis)
- Guide (دليل الحالات) very organized: per case sections (تعريف، علامات، الآيات، الأدعية، البرامج)
- Each case has ≥2 programs (named, sourced, day-by-day steps); easy to pick program
- Guide case sendable via WhatsApp nicely formatted (phone input + preview)
- Diagnosis plan lets raqi pick program and the WA message includes chosen program
- Simple, clean display
