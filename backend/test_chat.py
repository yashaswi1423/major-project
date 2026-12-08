"""Quick manual test of the running backend (start it first with: python app.py).

Creates a temporary test account, runs a few chat + eligibility requests,
then deletes the account again.
"""
import urllib.request, urllib.error, json, time, uuid

BASE = 'http://127.0.0.1:5000'
TOKEN = None


def call(method, path, data=None, timeout=60):
    headers = {'Content-Type': 'application/json'}
    if TOKEN:
        headers['Authorization'] = f'Bearer {TOKEN}'
    req = urllib.request.Request(BASE + path, data=json.dumps(data).encode() if data is not None else None,
                                 headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        return json.loads(e.read())


def chat(msg, lang='en'):
    t = time.time()
    resp = call('POST', '/api/chat', {'message': msg, 'lang': lang})
    print(f'\n[{lang}] ({round(time.time() - t, 1)}s) Q: {msg[:60]}')
    print(f"  A: {(resp.get('response') or resp.get('error', ''))[:200]}")


password = 'test1234'
email = f'test_{uuid.uuid4().hex[:8]}@example.com'
user = call('POST', '/api/auth/register', {'name': 'Test User', 'email': email,
                                           'password': password, 'category': 'SC'})
TOKEN = user['token']
print('Registered temporary user', email)

chat('hello')                       # keyword answer
chat('నమస్కారం', 'te')               # Telugu greeting
chat('what is PMKVY')               # keyword answer
chat('I am 20 year old SC student in engineering. Family income 2 lakh. Which scholarships can I get?')

t = time.time()
d = call('POST', '/api/eligibility', {'age': '20', 'income': '200000', 'category': 'SC'})
print(f'\n[eligibility] ({round(time.time() - t, 1)}s) Matched {d["count"]} schemes')
for s in d['schemes'][:3]:
    print(f'  - {s["name"]} ({s["match"]}%)')

call('DELETE', '/api/auth/account', {'password': password})
print('\nDeleted temporary user')
print('--- All tests done ---')
