-- Öffnet das Curbside Admin Dashboard (startet den lokalen Server, falls nötig).
on run
	set projDir to "/Users/steffenortelbach/Documents/GitHub/curbside-magazine"
	try
		do shell script "export PATH=/opt/homebrew/bin:/usr/local/bin:$PATH; cd " & quoted form of projDir & " && /bin/bash './Start Admin.command' </dev/null >/dev/null 2>&1"
	on error
		display dialog "Das Admin Dashboard konnte nicht gestartet werden." & return & "Details stehen in server.log im Projektordner." buttons {"OK"} default button 1 with title "Curbside Admin" with icon caution
	end try
end run
