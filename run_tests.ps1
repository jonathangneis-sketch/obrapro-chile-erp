$ErrorActionPreference = "Stop"
Write-Host "Downloading JRE 21..."
Invoke-WebRequest -Uri "https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.4%2B7/OpenJDK21U-jre_x64_windows_hotspot_21.0.4_7.zip" -OutFile "jre21.zip"
Write-Host "Extracting JRE 21..."
Expand-Archive -Path "jre21.zip" -DestinationPath "jre21" -Force
$jdkPath = (Get-ChildItem -Path "jre21" -Directory)[0].FullName
$env:PATH = "$jdkPath\bin;" + $env:PATH
Write-Host "Java version:"
java -version
Write-Host "Running Firebase Emulator Tests..."
npx firebase emulators:exec "npx vitest run src/__tests__/firestore.rules.test.ts" --project demo-estudios-mvp
