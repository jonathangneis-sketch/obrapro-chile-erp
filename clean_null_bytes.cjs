const fs = require('fs');
const path = require('path');

function walk(dir, done) {
  let results = [];
  fs.readdir(dir, function(err, list) {
    if (err) return done(err);
    let i = 0;
    (function next() {
      let file = list[i++];
      if (!file) return done(null, results);
      file = path.resolve(dir, file);
      fs.stat(file, function(err, stat) {
        if (stat && stat.isDirectory()) {
          walk(file, function(err, res) {
            results = results.concat(res);
            next();
          });
        } else {
          results.push(file);
          next();
        }
      });
    })();
  });
}

walk('src', function(err, results) {
  if (err) throw err;
  let count = 0;
  for (const file of results) {
    if (file.endsWith('.ts') || file.endsWith('.tsx')) {
      const data = fs.readFileSync(file);
      if (data.includes(0x00)) {
        const cleaned = Buffer.from(data.filter(b => b !== 0x00));
        fs.writeFileSync(file, cleaned);
        console.log(`Fixed null bytes: ${file}`);
        count++;
      }
    }
  }
  console.log(`Finished cleaning null bytes in ${count} files.`);
});
