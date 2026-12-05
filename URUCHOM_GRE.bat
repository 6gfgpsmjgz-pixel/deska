@echo off
rem Uruchamia gre na laptopie: http://localhost:8000
cd /d "%~dp0"
where py >nul 2>nul && (py serwer.py & goto :koniec)
where python >nul 2>nul && (python serwer.py & goto :koniec)
echo Nie znaleziono Pythona. Zainstaluj go z https://www.python.org/downloads/
pause
:koniec
