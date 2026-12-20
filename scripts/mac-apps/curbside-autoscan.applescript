-- Startet den Curbside-Autoscan unsichtbar im Hintergrund (ohne Terminal).
-- Ausgabe: autoscan.log im Projektordner.
on run
	set projDir to "/Users/steffenortelbach/Documents/GitHub/curbside-magazine"
	try
		do shell script "export PATH=/opt/homebrew/bin:/usr/local/bin:$PATH; cd " & quoted form of projDir & " && AUTOSCAN_HEADLESS=1 /bin/bash ./Autoscan.command </dev/null >autoscan.log 2>&1"
	end try
end run
