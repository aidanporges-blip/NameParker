/* Guess hoo? session photo receiver (Google Apps Script).

   Saves a consented participant photo to the "Guess hoo? session photos" Drive folder. This is SEPARATE
   from the session log Sheet: photos are not anonymous, and the moderator takes them with the participant's
   consent (CLAUDE.md allows a consented participant photo in moderated sessions; never a student).

   The app's storage.js sends one photo at a time as JSON:
     { "device": "…", "session": "…", "image": "data:image/jpeg;base64,…" }
   Each photo becomes one file named <device>-<time>.jpg, so it can be matched to that device's log rows.

   This script needs Drive access, so its permission prompt is broader than the Sheet one. That is expected
   for saving a file. Stop if it asks for anything beyond Google Drive.

   How to deploy (the folder's owner does this once):
     1. Go to script.google.com → New project. Paste this file. Save.
     2. Deploy → New deployment → type "Web app". Execute as: Me. Who has access: Anyone.
     3. Approve the permission prompt (it mentions Google Drive).
     4. Copy the web app URL into PHOTO_SEND_URL in storage.js.
   To stop: Deploy → Manage deployments → Archive.
   To delete photos: open the folder in Drive. */

const FOLDER_ID = "1CSoyOKh-y1MzcX38_O0S7FGQ81o5r2SY"; // "Guess hoo? session photos"
const MAX_BASE64 = 8 * 1024 * 1024; // ~6 MB image; refuse anything larger

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return reply({ ok: false, error: "Send JSON." });
  }
  const device = String(body.device || "unknown").slice(0, 60).replace(/[^\w-]/g, "") || "unknown";
  const image = String(body.image || "");
  const m = image.match(/^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return reply({ ok: false, error: "Send one JPEG or PNG data URL." });
  if (m[2].length > MAX_BASE64) return reply({ ok: false, error: "Image too large." });

  const ext = m[1] === "image/png" ? ".png" : ".jpg";
  const name = `${device}-${new Date().toISOString().replace(/[:.]/g, "-")}${ext}`;
  const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], name);
  DriveApp.getFolderById(FOLDER_ID).createFile(blob);
  return reply({ ok: true, name });
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
