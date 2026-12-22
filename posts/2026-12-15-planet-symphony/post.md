---
title: 1st place at DurHack
date: 2026-12-15
link: https://lnkd.in/p/e6y48yy7
image: 1.jpg 1280x853 | Six people standing in a row on a stage lit purple and green, two of them in QRT jackets holding microphones
---
Last month, I won something! 🏆

Me, Malachi Bance, Matthew Brennan, and Sarunas Bendoraitis travelled back to Durham to participate in this year's DurHack! We came away with 1st Place in Qube Research & Technologies' "Information Hidden in Plain Sight" challenge.

Our project, Planet Symphony, started from a tongue-in-cheek complaint: information transfer is too quick, too efficient and too silent. So we made it slower, louder and a lot more musical. 🎶

Durhack's main theme this year was composition, so we took that literally, along with the information hidden in plain sight idea. Composing a message, which we compose into music, and hiding the information in plain sound inside of a melody!

How it works:
🔤 Type a message, then pick a key and scale (our demo used F# major pentatonic)
🎼 An encoder turns the message into an alien melody (and the music has to sound nice!)
🔊 A transmitter plays it out loud
👂 A receiver listens, works out which notes were played and passes them to a decoder, which turns them back into the original message

The encoding is deterministic, so as long as the receiver doesn't miss a note, the message comes back with zero errors.

My part was the receiver. I built a CNN in PyTorch that recognises notes from spectrograms of the audio, and it was more accurate than plain audio analysis. It was also the hardest part to schedule: I couldn't train the model until the transmitter was mostly working. That taught me a lot about how a team's dependencies shape a 24-hour build.

Big thanks to my teammates, making sure our music sounded good using a basis in music theory, the transmitter ensuring the music sounds good and clear even in adversarial environments (like a huge room of other hackers 🫣), and the visual and GUI elements ensuring we have a unique identity for our program!

Next, we'd like to add more instruments, chords, tempo changes and percussion. Maybe one day the aliens will write back. 👽

🔗 https://lnkd.in/ewaszEJK
