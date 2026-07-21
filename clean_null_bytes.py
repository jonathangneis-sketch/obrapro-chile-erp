import os, glob

base = "src"
count = 0
files = glob.glob(f"{base}/**/*.tsx", recursive=True) + glob.glob(f"{base}/**/*.ts", recursive=True)

for path in files:
    with open(path, 'rb') as f:
        data = f.read()
    if b'\x00' in data:
        cleaned = data.replace(b'\x00', b'')
        with open(path, 'wb') as f:
            f.write(cleaned)
        print(f"Fixed null bytes: {path}")
        count += 1

print(f"\nFinished cleaning null bytes in {count} files.")
