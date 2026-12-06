; Sharpen Studio installer hooks (bundle.windows.nsis.installerHooks).

; The app registers its notification name and icon for the current user on start
; (src/toast.rs). Remove that registration with the app.
!macro NSIS_HOOK_POSTUNINSTALL
  DeleteRegKey HKCU "Software\Classes\AppUserModelId\com.jorgeadev.sharpenstudio"
!macroend
