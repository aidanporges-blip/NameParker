   # Guess hoo (NameParker)
   App to help professors learn student names with a 4-minute pre-class drill.
   - Plain HTML, CSS, and JavaScript. No frameworks.
   - Use only fake student data. Never a real student's name or photo. Two exceptions, never students:
     - In a moderated usability session, the app may take a photo of the participant testing it, with their consent, and send it to the team (see tools/apps-script/photo-receiver.gs).
     - The "Coding With GPT: NameParker" demo class shows our teammates' real names and headshots, with their consent. It lives only in the git-ignored local/ folder and loads only on localhost: never commit, push or deploy it.
   - Show me a plan before writing code.
   - Keep each change small and tell me which files you changed.
   - All saving and loading goes through storage.js. Don't use localStorage anywhere else.