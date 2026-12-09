// Run once from the signup spreadsheet's Extensions > Apps Script editor.
function configureSignupSheet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  for (const title of ['Consumers', 'Investors']) signupTab(book, title);
  PropertiesService.getScriptProperties().setProperty('SIGNUP_SHEET_ID', book.getId());
}

function signupTab(book, title) {
  const tab = book.getSheetByName(title);
  if (!tab) throw new Error('Missing signup tab');
  const headers = tab.getRange(1, 1, 1, 2).getDisplayValues()[0];
  if (headers[0] !== 'Received (UTC)' || headers[1] !== 'Email address') {
    throw new Error('Unexpected signup columns');
  }
  return tab;
}

function receipt(status) {
  return ContentService.createTextOutput(JSON.stringify({status}))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(event) {
  if (!event || !(event.contentLength > 0 && event.contentLength <= 2048)) return receipt('invalid');
  const {audience, email} = event.parameter;
  const title = audience === 'consumer' ? 'Consumers' : audience === 'investor' ? 'Investors' : '';
  const address = String(email || '').trim();
  const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i;
  if (!title || address.length > 254 || !emailPattern.test(address)) return receipt('invalid');

  const lock = LockService.getScriptLock();
  try {
    if (!lock.tryLock(9000)) return receipt('retry');
    const id = PropertiesService.getScriptProperties().getProperty('SIGNUP_SHEET_ID');
    const tab = signupTab(SpreadsheetApp.openById(id), title);
    const lastRow = tab.getLastRow();
    const existing = lastRow > 1 && tab.getRange(2, 2, lastRow - 1, 1)
      .createTextFinder(address).useRegularExpression(false).matchCase(false).matchEntireCell(true).findNext();
    if (!existing) {
      if (lastRow === tab.getMaxRows()) tab.insertRowsAfter(lastRow, 100);
      // Literal text also preserves addresses starting with spreadsheet operators.
      const cells = [new Date().toISOString(), address].map(value =>
        SpreadsheetApp.newRichTextValue().setText(value).build());
      tab.getRange(lastRow + 1, 1, 1, 2).setRichTextValues([cells]);
      SpreadsheetApp.flush();
    }
    return receipt('saved');
  } catch {
    return receipt('retry');
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}
