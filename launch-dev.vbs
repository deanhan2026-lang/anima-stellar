' STELLAR NYX 3.0 — Dev Launcher (with DevTools, still hides CMD window)
' Fixes ELECTRON_RUN_AS_NODE pollution via run-electron.cmd
Dim shell, fso, scriptPath, cmd
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
scriptPath = fso.GetParentFolderName(WScript.ScriptFullName)
shell.CurrentDirectory = scriptPath
cmd = """" & scriptPath & "\run-electron.cmd"" . --dev "
shell.Run cmd, 0, False
