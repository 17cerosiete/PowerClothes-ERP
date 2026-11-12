!include "LogicLib.nsh"

!macro customInstall
  DetailPrint "Configurando PostgreSQL para PowerClothes-Server..."
  nsExec::ExecToStack '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\resources\server\instalar-postgresql.ps1" -InstallerPath "$INSTDIR\resources\postgresql\postgresql-16.14-1-windows-x64.exe" -AppPort 3001'
  Pop $0
  Pop $1
  DetailPrint "$1"
  ${If} $0 != 0
    ${If} $1 == ""
      StrCpy $1 "No se recibio detalle del instalador de PostgreSQL."
    ${EndIf}
    MessageBox MB_ICONEXCLAMATION|MB_OK "No se pudo configurar PostgreSQL automaticamente.$\r$\n$\r$\n$1$\r$\n$\r$\nPowerClothes-Server se ha instalado, pero necesitara PostgreSQL para funcionar. Revisa el mensaje anterior o instala PostgreSQL 16 manualmente."
  ${Else}
    Delete "$INSTDIR\resources\postgresql\postgresql-16.14-1-windows-x64.exe"
    RMDir "$INSTDIR\resources\postgresql"
  ${EndIf}
!macroend

!macro customUnInstall
  MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Quieres quitar tambien el servicio de PostgreSQL?$\r$\n$\r$\nLa base de datos y los datos NO se borraran. Si PostgreSQL ya estaba instalado antes de PowerClothes-Server, se conservara." IDNO noRemoveService

  nsExec::ExecToStack '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\resources\server\desinstalar-servicio-postgresql.ps1" -RemoveService -AppPort 3001'
  Pop $0
  Pop $1
  DetailPrint "$1"
  ${If} $0 != 0
    ${If} $1 == ""
      StrCpy $1 "No se recibio detalle del desinstalador de PostgreSQL."
    ${EndIf}
    MessageBox MB_ICONEXCLAMATION|MB_OK "No se pudo quitar el servicio de PostgreSQL.$\r$\n$\r$\n$1$\r$\n$\r$\nLos datos siguen intactos."
  ${EndIf}
  Goto removeDone

  noRemoveService:
    nsExec::ExecToStack '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\resources\server\desinstalar-servicio-postgresql.ps1" -RemoveFirewallOnly -AppPort 3001'
    Pop $0
    Pop $1
    DetailPrint "$1"

  removeDone:
!macroend
