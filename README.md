# EASY... GURU: a voice tutor powered by Sarvam AI

A jovial guru asks Class 10 exam questions aloud. The student answers by speaking, in English or in an Indian language. The guru marks the answer the way a board examiner does, point by point, and gently says what to add.

![Screens](screens.png)

**Try it:** install [`android/EasyGuru-Sarvam.apk`](android/EasyGuru-Sarvam.apk) (under 1 MB, Android 7+), open **Voice check**, and paste your own Sarvam API key.

## Sarvam products used

| Product | What it does here | API |
|---|---|---|
| Saaras v4 | Writes down the spoken answer. Answers in Indian languages are turned into English for marking. Key terms help with names like Hyder Ali. | `/speech-to-text` |
| Bulbul v3 | The guru's voice | `/text-to-speech` |
| Sarvam-105B | Judges the meaning of the answer against the marking points, writes full descriptive answers and a kind tip, and explains any question | `/v1/chat/completions` |
| Sarvam Translate | Shows and speaks questions and guidance in Kannada, Hindi, Tamil, Telugu, Malayalam, Marathi or Bengali | `/translate` |

All four calls are in [`Sarvam.java`](android/src/com/mittu/tutor/Sarvam.java).

## How it works
1. The guru reads the question and waits.
2. `Ear.java` listens, cuts the sound at each pause and sends each sentence to Saaras.
3. The words appear in an editable box that is always on screen.
4. A local marker finds the points. Sarvam-105B then adds points said in other words. If Sarvam cannot be reached, the local marks still stand.
5. The guru speaks the marks and what to add, and shows a full answer sized for the marks.

**Interrupting:** the mic stays open while the guru speaks. `Ear.java` learns how much of his voice returns through the mic and wakes only for something clearly louder, so a student can cut in with the answer. He stops, listens, and checks it after a pause.

Also included: 507 questions with answers, practice by chapter or marks, a model exam in the board pattern, a question map, answer trees, and new textbooks or papers from PDF. Every button also works by voice.

## The API key
There is no key in this repo. The user's key is kept in the app's private storage on the phone, left out of backups, and sent only to `api.sarvam.ai`.

## Build (Ubuntu)
    sudo apt install default-jdk aapt apksigner zipalign libandroid-23-java dalvik-exchange
    bash android/build.sh

## Credits
Built with help from Claude. pdf.js (Apache 2.0), Fredoka and Nunito fonts (SIL OFL). Questions follow the Karnataka SSLC Social Science pattern.
