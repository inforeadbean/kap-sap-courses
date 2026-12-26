# Google Play: KAP (Kitchen Auto Pilot)

Everything to paste into the Play Console for the first release. Images are in `graphics/`.
Check every answer against the app before you submit: the forms are a legal declaration by the account owner.

## 1. App details

| Field | Value |
|---|---|
| App name (max 30) | KAP |
| Default language | English (India), en-IN |
| App or game | App |
| Free or paid | Free (courses are sold outside the app, see section 6) |
| Category | Education |
| Tags | Education, Business |
| Contact email | info@redbeanhospitality.com |
| Website | https://kitchenfoodconsultant.in |
| Privacy policy | https://kitchenfoodconsultant.in/privacy |
| Account deletion link | https://kitchenfoodconsultant.in/delete-account |
| Package name | com.redbeanhospitality.kitchenautopilot (confirmed by the user on Dec 24, 2026; can never change after the first upload) |

## 2. Store listing, English

**Short description** (max 80):

```
Bobby Singh's contract food courses: live classes, video lessons, certificates.
```

**Full description** (max 4000):

```
KAP (Kitchen Auto Pilot) is the student app for the contract food business courses of Bobby Singh, MD of Red Bean Hospitality.

Learn how to set up, run and grow kitchens for hospitals, corporate offices, institutions and industries, step by step, until your kitchen runs itself.

WHAT YOU CAN DO IN THE APP
• Watch your course video lessons, and carry on from where you stopped
• Join your live class every Sunday with one tap
• See your class calendar and past class recordings
• Ask a question about any lesson and read the answers from our team
• Track your progress, week by week
• Get your certificate with a QR code anyone can verify
• Read notices from our team
• Use the app in English or Hindi

THE COURSES
Kitchen Auto Pilot: a 52-week live program (52 Sundays × 2 hours) in five phases: Foundation, Operations, Management, Autopilot and Practice.
Sales Auto Pilot: a self-paced course on finding, pitching and closing food contracts.

WHO IT IS FOR
Owners and teams of contract catering businesses, caterers moving into steady contract work, and first-time founders who want to enter contract food the right way.

HOW TO SIGN IN
Students sign in with the username and password our team gives them, or with a one-time code. Courses are joined through our team on kitchenfoodconsultant.in; the app is where enrolled students learn.

Need help? Write to info@redbeanhospitality.com.
```

## 3. Store listing, Hindi (add as a translation, hi-IN)

**Short description:**

```
बॉबी सिंह के कॉन्ट्रैक्ट फ़ूड कोर्स: लाइव क्लास, वीडियो लेसन और सर्टिफ़िकेट।
```

**Full description:**

```
KAP (Kitchen Auto Pilot), Red Bean Hospitality के MD बॉबी सिंह के कॉन्ट्रैक्ट फ़ूड बिज़नेस कोर्स का स्टूडेंट ऐप है।

हॉस्पिटल, कॉर्पोरेट ऑफ़िस, संस्थान और इंडस्ट्री के लिए किचन सेट करना, चलाना और बढ़ाना सीखें, क़दम दर क़दम, जब तक आपका किचन अपने आप न चलने लगे।

ऐप में आप क्या कर सकते हैं
• अपने कोर्स के वीडियो लेसन देखें, जहाँ रुके थे वहीं से आगे
• हर रविवार की लाइव क्लास एक टैप में जॉइन करें
• क्लास कैलेंडर और पुरानी क्लास की रिकॉर्डिंग देखें
• किसी भी लेसन पर सवाल पूछें और हमारी टीम के जवाब पढ़ें
• हफ़्ते दर हफ़्ते अपनी प्रगति देखें
• QR कोड वाला सर्टिफ़िकेट पाएँ, जिसे कोई भी जाँच सकता है
• हमारी टीम की सूचनाएँ पढ़ें
• ऐप अंग्रेज़ी या हिंदी में चलाएँ

कोर्स
Kitchen Auto Pilot: 52 हफ़्ते का लाइव प्रोग्राम (52 रविवार × 2 घंटे), पाँच हिस्सों में: Foundation, Operations, Management, Autopilot और Practice।
Sales Auto Pilot: अपनी रफ़्तार से सीखने वाला कोर्स: फ़ूड कॉन्ट्रैक्ट ढूँढना, पिच करना और पक्का करना।

साइन इन कैसे करें
स्टूडेंट हमारी टीम से मिले यूज़रनेम और पासवर्ड से, या OTP से साइन इन करते हैं। कोर्स में दाख़िला kitchenfoodconsultant.in पर हमारी टीम के ज़रिए होता है; ऐप में दाख़िल स्टूडेंट पढ़ाई करते हैं।

मदद चाहिए? info@redbeanhospitality.com पर लिखें।
```

## 4. Graphics (in `graphics/`)

| Play asks for | File |
|---|---|
| App icon, 512 × 512 PNG | `icon-512.png` |
| Feature graphic, 1024 × 500 | `feature-graphic.jpg` (source: `../feature-graphic.html`) |
| Phone screenshots, 2 to 8 | `screenshot-1-home.jpg`, `screenshot-2-lesson.jpg`, `screenshot-3-courses.jpg`, 1080 × 1920 |

They show the real courses and class 1 lessons. Add My classes and My profile shots from the live app once real classes and students exist (no sample people or made-up classes).

## 5. App content forms

**Privacy policy:** https://kitchenfoodconsultant.in/privacy

**Ads:** No, the app has no ads.

**App access:** All or some functionality is restricted. Give the reviewer a working student login:
1. After the live deploy, in Admin → Batches make sure a batch exists, then Admin → Students → Add student, name "Play Review", with a username and a strong password.
2. Paste that username and password only into the Play Console "App access" form (never into the repo or a chat).
3. Instructions for the reviewer: "Tap Sign in, choose Password login, enter the username and password."
4. Keep that account active while the app is in review, and switch it off afterwards.

**Content rating questionnaire:** Category "Education / Reference / Utility". Answer No to violence, sexual content, bad language, controlled substances, gambling and user-to-user chat. Users can send questions to our team, which only the team reads (not shared with other users). Expected rating: Everyone / 3+.

**Target audience:** 18 and over. The app is not designed for children.

**News app:** No. **Government app:** No. **Financial features:** None. **Health:** None.

**Data safety** (what the app collects, all sent over HTTPS, nothing sold, nothing shared with third parties):

| Data type | Collected | Why | Optional |
|---|---|---|---|
| Name | Yes | Account management | Required |
| Email address | Yes | Account management, sign-in codes | Required |
| Phone number | Yes | Account management, sign-in codes, team contact | Required |
| Other info: city, state, preferred language | Yes | Account management, app functionality | Required |
| Photos: profile photo | Yes | App functionality (shown on the profile) | Optional |
| App activity: lesson progress, class attendance | Yes | App functionality, certificates | Required |
| App activity: questions the student writes | Yes | App functionality (answered by the team) | Optional |
| Device or other IDs: Firebase notification token | Yes | App functionality (notifications) | Optional |
| Crash logs, diagnostics, location, contacts | No | | |

- Data is encrypted in transit: Yes.
- Users can ask for their data to be deleted: Yes, in the app (My profile → Delete my account) and at https://kitchenfoodconsultant.in/delete-account.
- If crash reporting (Sentry) is added later, add "Crash logs" and "Diagnostics" (App functionality, Analytics: no) before that release.

**Permissions the app asks for:** Notifications (Android 13+), after the first sign-in. Camera and Photos, only when the student chooses to take or pick a profile photo. Microphone, overlay and background audio are blocked in `app.json`.

## 6. Selling courses

The app does not sell anything: no prices with a buy button that takes money, no payment screen. Courses are joined through the team on the website. Keep it like that for the first release. If "Buy now" in the app ever takes a payment for course access, Google Play Billing rules apply: check them before shipping it.

## 7. Release

1. Play Console → Create app → fill sections 1 to 5.
2. Testing → Internal testing → Create release → upload `app-release.aab`. Let Google manage the app signing key (Play App Signing); our file `kitchen-auto-pilot-upload.jks` is the upload key.
3. Add your own Gmail as a tester, install from the opt-in link, test on a real phone.
4. New personal developer accounts must run a closed test with at least 12 testers for 14 days before production access. Ask students or the team to join.
5. Then Production → Create release with the same AAB (or a newer one with a higher versionCode in `mobile/app.json`).

Build the AAB on the dev machine (see CLAUDE.md "Run the app in Android Studio"): in `E:\m\android`,
`gradlew bundleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a` with `EXPO_PUBLIC_API_URL=https://kitchenfoodconsultant.in/api/v1`
and the `KAP_UPLOAD_*` lines in `E:\gradle-home\gradle.properties`. Output: `E:\m\android\app\build\outputs\bundle\release\app-release.aab`.
