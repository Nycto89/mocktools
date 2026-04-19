---
mode: ask
model: claude-sonnet-4-6
description: "Security review — XSS, injection, SSRF, ReDoS, Mongo injection"
---

Perform a focused security review of the referenced file (pass it as `#file:<path>`).

This is a SOC internal tooling site. Users are authenticated employees. Tools process analyst-supplied input: URLs, IPs, file hashes, email headers, regex patterns, and similar operational data. Treat all payload fields as untrusted even from authenticated users.

## Check for these vulnerability classes

### 1. XSS
- `{{ var|safe }}` or `mark_safe(...)` — is the value server-generated or user-controlled?
- `innerHTML = data.xxx` in JS — is the value from the server escaped before insertion?
- `data.highlighted` or similar fields from the backend injected into DOM — is it HTML-escaped server-side?

### 2. Command injection
- `subprocess.run(...)`, `subprocess.Popen(...)`, `os.system(...)`, `os.popen(...)`
- Is user-supplied input passed in a `shell=True` context or concatenated into shell args?
- Use `shlex.quote()` or pass as list (not string) to mitigate.

### 3. Server-Side Request Forgery (SSRF)
- `requests.get(url)`, `urllib.request.urlopen(url)`, `httpx.get(url)` where `url` is user-controlled
- Can an analyst trigger requests to `169.254.169.254` (cloud metadata), internal services, or localhost?
- Mitigate: allowlist of URL schemes/hosts, or sandbox the HTTP call.

### 4. ReDoS (Regex Denial of Service)
- User-supplied regex patterns compiled with `re.compile(pattern)` — can a pathological pattern (catastrophic backtracking) hang the process?
- The regex tester tool is the primary risk surface.
- Mitigate: `timeout` parameter via `re` module, or run regex in a subprocess with a timeout.

### 5. MongoDB query injection
- Any raw query construction: `{"$where": user_input}`, `filter(**user_dict)`, `RawQuery(user_string)`
- User-controlled dict spread into `.filter()` or `.aggregate()` calls
- Mitigate: whitelist allowed field names before spreading user input into queries.

### 6. Path traversal
- File operations using user-supplied filenames: `open(user_path)`, `Path(user_input)`, `send_file(user_input)`
- Can `../` sequences escape the intended directory?
- Mitigate: `Path(...).resolve().is_relative_to(BASE_DIR)` check.

### 7. Insecure deserialization
- `pickle.loads(user_data)`, `yaml.load(user_data)` (use `safe_load`)
- `eval(user_input)`, `exec(user_input)`

---

## Report format

For each finding:
```
[CRITICAL|HIGH|MEDIUM|INFO] <Vulnerability class> at line <N>
  Input source: <where the untrusted data comes from>
  Sink: <the dangerous call or output>
  Scenario: <one-sentence attack scenario>
  Fix: <concrete remediation>
```

If no issues:
```
✅ No security issues found in this file.
```

Order findings by severity (CRITICAL first). Do not omit INFO-level findings — they inform the next reviewer.
