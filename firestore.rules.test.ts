import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('firestore.rules enforces default deny, RBAC, size guards, and verified users', () => {
  const rules = fs.readFileSync('firestore.rules', 'utf8');
  assert.match(rules, /rules_version\s*=\s*'2'/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /isValidId\(/);
  assert.match(rules, /isValidUserProfile\(/);
  assert.match(rules, /isValidBusiness\(/);
  assert.match(rules, /isValidMember\(/);
  assert.match(rules, /isValidRecord\(/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rules, /data\.permissions\[0\] is string/);
  assert.match(rules, /!\('status' in existing\(\)\) \|\| existing\(\)\.status != 'voided'/);
});
