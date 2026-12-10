#!/usr/bin/env bash
# Lo ejecuta `screenshots-android.yml` con el emulador ya arrancado.
# Paso a paso: docs/desarrollo/CAPTURAS_TIENDAS.md.
set -x
mkdir -p out
adb install -r universal.apk
# Navegación por gestos: en tabletas con Android 14 esconde la barra de tareas.
adb shell cmd overlay enable com.android.internal.systemui.navbar.gestural
# Que el sistema termine de arrancar y cerrar avisos («… isn't responding»).
sleep 45
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS
adb shell input keyevent KEYCODE_HOME
# MCM App está bloqueada en vertical: en la tableta (apaisada de fábrica) se
# gira la pantalla a vertical para que la app la llene sin bandas negras.
case "$(adb shell wm size)" in
  *2560x1600*) adb shell cmd window user-rotation lock 1 || adb shell settings put system user_rotation 1 ;;
esac
adb shell wm size > out/tamano.txt
# Barra de estado limpia (modo demo de SystemUI): 9:41, batería llena, wifi.
adb shell settings put global sysui_demo_allowed 1
demo() { adb shell am broadcast -a com.android.systemui.demo -e command "$@"; }
demo enter
demo clock -e hhmm 0941
demo battery -e level 100 -e plugged false
demo network -e wifi show -e level 4 -e mobile show -e datatype none -e level 4
demo notifications -e visible false
# Con tope: si el emulador se congela (le pasaba a la tableta en Fotos), no se
# comen los 40 min del job y las capturas hechas se suben igual.
timeout 20m maestro test --test-output-dir "$PWD/out" .maestro/screenshots/flow-android.yaml || true
timeout 30s adb exec-out screencap -p > out/zz-final.png || true
# Árbol de la pantalla final: sirve para ajustar los textos del flujo.
timeout 60s maestro hierarchy > out/zz-jerarquia.json 2>/dev/null || true
ls -la out
