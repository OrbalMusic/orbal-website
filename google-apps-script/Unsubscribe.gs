// Run once from the signup spreadsheet's Extensions > Apps Script editor.
// Deploy this project as a separate web app and paste the deployment URL into
// dist/unsubscribe/index.html's unsubscribe-endpoint meta tag.
function configureUnsubscribeSheet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  for (const title of ['Consumers', 'Investors']) unsubscribeTab(book, title);
  PropertiesService.getScriptProperties().setProperty('UNSUBSCRIBE_SHEET_ID', book.getId());
}

function unsubscribeTab(book, title) {
  const tab = book.getSheetByName(title);
  if (!tab) throw new Error('Missing unsubscribe tab');
  const headers = tab.getRange(1, 1, 1, 2).getDisplayValues()[0];
  if (headers[0] !== 'Received (UTC)' || headers[1] !== 'Email address') {
    throw new Error('Unexpected signup columns');
  }
  return tab;
}

function unsubscribeReceipt(status, message) {
  return ContentService.createTextOutput(JSON.stringify({status, message}))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(event) {
  if (!event) return unsubscribeReceipt('invalid', 'Enter a valid email address.');

  const email = String(event.parameter?.email || '').trim();
  const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i;
  if (!email || email.length > 254 || !emailPattern.test(email)) {
    return unsubscribeReceipt('invalid', 'Enter a valid email address.');
  }

  const lock = LockService.getScriptLock();
  try {
    if (!lock.tryLock(9000)) return unsubscribeReceipt('retry', 'Please try again.');

    const id = PropertiesService.getScriptProperties().getProperty('UNSUBSCRIBE_SHEET_ID');
    if (!id) return unsubscribeReceipt('retry', 'Unsubscribe is unavailable. Please try again.');

    const book = SpreadsheetApp.openById(id);
    let removed = false;

    for (const title of ['Consumers', 'Investors']) {
      const tab = unsubscribeTab(book, title);
      const lastRow = tab.getLastRow();
      if (lastRow < 2) continue;

      const addresses = tab.getRange(2, 2, lastRow - 1, 1).getDisplayValues();
      for (let index = addresses.length - 1; index >= 0; index -= 1) {
        if (String(addresses[index][0]).trim().toLowerCase() === email.toLowerCase()) {
          tab.deleteRow(index + 2);
          removed = true;
        }
      }
    }

    SpreadsheetApp.flush();
    if (!removed) {
      return unsubscribeReceipt('not_found', 'We couldn’t find that email address on our mailing list.');
    }
    return unsubscribeReceipt('saved', 'You have successfully unsubscribed.');
  } catch {
    return unsubscribeReceipt('retry', 'We couldn’t unsubscribe this email. Please try again.');
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}
