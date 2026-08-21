' STELLAR NYX 3.0 — Silent Launcher (fixes ELECTRON_RUN_AS_NODE pollution)
' Launches Electron with zero visible windows
Dim shell, fso, scriptPath, cmd
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
scriptPath = fso.GetParentFolderName(WScript.ScriptFullName)
shell.CurrentDirectory = scriptPath

' Run electron via run-electron.cmd (removes ELECTRON_RUN_AS_NODE, hides console)
cmd = """" & scriptPath & "\run-electron.cmd"" . "
shell.Run cmd, 0, False
