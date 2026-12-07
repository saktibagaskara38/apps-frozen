#!/usr/bin/env python3
"""Mengambil keluaran MCP generate_typescript_types (berkas JSON) menjadi lib/supabase/database.types.ts."""
import json, sys
t = open(sys.argv[1]).read()
try:
    j = json.loads(t)
    t = j["types"] if isinstance(j, dict) else t
except ValueError:
    pass
open("lib/supabase/database.types.ts", "w").write(t if t.endswith("\n") else t + "\n")
