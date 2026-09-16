const fs = require("fs");
const cp = require("child_process");

const envContent = fs.readFileSync(".env.local", "utf8");
const lines = envContent.split("\n");

for (let line of lines) {
    line = line.trim();
    if (!line || line.startsWith("#")) continue;
    
    // Split by first =
    const index = line.indexOf("=");
    if (index === -1) continue;
    
    const key = line.substring(0, index);
    let value = line.substring(index + 1);
    
    // Remove surrounding quotes if any
    if (value.startsWith(`"`) && value.endsWith(`"`)) {
        value = value.substring(1, value.length - 1);
    }
    if (value.startsWith(`'`) && value.endsWith(`'`)) {
        value = value.substring(1, value.length - 1);
    }
    
    console.log(`Syncing ${key}...`);
    
    const envs = ["production", "preview", "development"];
    for (const env of envs) {
        try {
            // Write value to a temp file to avoid quoting issues
            fs.writeFileSync("temp-env-val.txt", value);
            cp.execSync(`npx vercel env add ${key} ${env} --force < temp-env-val.txt`, { stdio: "ignore" });
        } catch (e) {
            console.error(`Failed to sync ${key} to ${env}`);
        }
    }
}
if (fs.existsSync("temp-env-val.txt")) fs.unlinkSync("temp-env-val.txt");
console.log("Done syncing env vars!");
