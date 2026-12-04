# ZaNiheza Android — Launch Checklist

Test app first, Play Store second. Tick each box before moving on.

## 1. Test on your phone
- [ ] Open the `android/` folder in Android Studio (branch: `capacitor-android`)
- [ ] Gradle sync finishes with no errors
- [ ] App installs and opens on your phone
- [ ] Sign in with Google works
- [ ] Feed loads, posts and photos show
- [ ] Events list, event page, and "I'm in" work
- [ ] Joining an event shows the right count
- [ ] Host pages, trips, and profiles load
- [ ] No blank screens, no crashes when going back

## 2. Make it look like ZaNiheza
- [ ] App icon replaced with the ZaNiheza logo (not the Capacitor default)
- [ ] Splash screen uses ZaNiheza colours/logo
- [ ] App name shows as "ZaNiheza" on the phone

## 3. Every time the website changes
- [ ] Run `npm run build`
- [ ] Run `npx cap sync`
- [ ] Run again in Android Studio and re-test

## 4. Sign the app
- [ ] In Android Studio: Build → Generate Signed App Bundle
- [ ] Create a keystore file, choose a strong password
- [ ] Save the keystore file AND the password somewhere safe — losing it means you can never update this app again

## 5. Play Store account
- [ ] Create a Google Play developer account ($25, one-time)
- [ ] Create the app in Play Console: name ZaNiheza, package `com.zaniheza.app`

## 6. Store listing
- [ ] Short description (80 characters) and full description
- [ ] App icon (512 × 512)
- [ ] Screenshots: at least 2 phone screenshots
- [ ] Feature graphic (1024 × 500)
- [ ] Privacy policy URL (must be a live page — add one to zaniheza.com if there isn't one yet)
- [ ] Data safety form: what data the app collects (account, photos, location if used) and why
- [ ] Content rating questionnaire completed
- [ ] Category: Social / Travel

## 7. Submit
- [ ] Upload the signed App Bundle (.aab), version 1.0
- [ ] Submit for review
- [ ] Wait for Google's review (usually a few days)
- [ ] Fix anything Google flags, resubmit if needed

## 8. After launch
- [ ] Test the Play Store version on your phone (not just the Studio version)
- [ ] Tell hosts and travellers the app is live
- [ ] For each website update: rebuild, sync, raise the version number, upload a new bundle
