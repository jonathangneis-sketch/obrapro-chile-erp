const fs = require('fs');
const path = require('path');

const logPath = 'C:\\Users\\jonat\\.gemini\\antigravity\\brain\\a02275de-1ff6-4bd3-ac67-1343050cb4fb\\.system_generated\\logs\\transcript.jsonl';
const fileContent = fs.readFileSync(logPath, 'utf8');
const lines = fileContent.trim().split('\n');

for (let i = lines.length - 1; i >= 0; i--) {
  try {
    const obj = JSON.parse(lines[i]);
    if (obj.source === 'USER_EXPLICIT' || obj.type === 'USER_INPUT') {
      console.log('Found user input at index', i);
      console.log('Length:', obj.content.length);
      fs.writeFileSync('C:\\Users\\jonat\\OneDrive\\Desktop\\Estudios MVP\\user_request_raw.txt', obj.content, 'utf8');
      console.log('Wrote content to user_request_raw.txt');
      break;
    }
  } catch (e) {
    console.error('Error parsing line', i, e);
  }
}
