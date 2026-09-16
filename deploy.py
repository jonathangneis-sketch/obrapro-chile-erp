import os
import subprocess
import sys

def run_command(command):
    print(f"\n=> Ejecutando: {command}")
    result = subprocess.run(command, shell=True)
    if result.returncode != 0:
        print(f"\n[ERROR] Fallo el comando: {command}")
        sys.exit(1)
    return result

def main():
    print("?? Iniciando Despliegue Rapido (GitHub + Vercel)")
    print("-" * 50)
    
    commit_msg = input("?? Ingresa un mensaje para el commit (o presiona Enter para usar 'actualizacion rapida'): ").strip()
    if not commit_msg:
        commit_msg = "actualizacion rapida"
        
    run_command("git add -A")
    print(f"\n=> Ejecutando: git commit -m \"{commit_msg}\"")
    subprocess.run(f'git commit -m "{commit_msg}"', shell=True)
    
    run_command("git push")
    print("\n? [1/2] Codigo subido correctamente a GitHub.")
    
    print("\n?? [2/2] Desplegando en Vercel (Produccion)...")
    run_command("npx vercel --prod --yes")
    print("\n?? ¡Despliegue completado con exito! Tu sitio esta en vivo.")

if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n\n? Despliegue cancelado por el usuario.")
        sys.exit(0)

