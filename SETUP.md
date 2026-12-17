# MediQueue: free setup (Firebase Spark plan, card nahin chahiye)
1. console.firebase.google.com > Create project. Plan **Spark** hi rehne dein.
2. Authentication > Sign-in method > **Google** enable karein.
3. Authentication > Settings > Authorized domains > `mediqueue-tau-six.vercel.app` jodein.
4. Project settings > Your apps > Web > config ko `js/config.js` mein `PASTE_...` ki jagah daalein.
5. Firestore Database > Create (production mode) > Rules mein `firestore.rules` paste karke Publish.
6. GitHub par push karein. Purani `api/send-otp.js` aur `js/otp-service.js` delete honi chahiye.
7. Staff: chemist Google se login kare, screen par UID dikhega. Firestore > collection `staff` > Document ID = UID, field `role: "pharmacist"`.

## Dhyan dein
- Mobile number verify NAHIN hota (patient khud likhta hai). Call karke confirm karein.
- SMS OTP chahiye to Blaze plan lein aur `AUTH_MODE = "phone"` karein.
- Free plan ki roz ki limit hai. Prescription database mein jagah leti hai, isliye usage dekhte rahein.

## Test karein
Login, token banana, staff ke doosre phone par dikhna, status badalna, prescription kholna, doosre patient ko order na dikhna.

## Admin, delivery aur patient panel (panel.html)
1. Pehle `firestore.rules` dobara Publish karein.
2. panel.html par apne Google account se login karein, UID copy karein.
3. Firestore mein collection `admins` > Document ID = aapka UID > field `name`.
4. Page reload karein. Ab chemist aur delivery boy ko unke UID se jod sakte hain.

## Abhi baaki
OTP, multiple pharmacy, counter management, system settings, apne aap stock ghatna, chemist ka bill confirm/sudhaar, offline queue, behtar OCR. Audit log app likhti hai, isliye poori tarah tamper-proof nahin hai.
