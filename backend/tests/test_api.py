"""
CivicAI backend test suite.

Runs against a throw-away data folder, so your real database and uploads are
never touched, and with the AI disabled, so no network calls or credits are used.

    cd backend
    python -m unittest discover -s tests -v
"""
import io
import json
import os
import shutil
import sys
import tempfile
import unittest

# ── isolated environment (must be set before app is imported) ────────────────
_TMP = tempfile.mkdtemp(prefix='civicai-test-')
os.environ['CIVICAI_DATA_DIR'] = _TMP
os.environ['CIVICAI_DISABLE_SCHEDULER'] = '1'
os.environ['OPENROUTER_API_KEY'] = ''          # offline: keyword answers + data fallbacks
os.environ['GEMINI_API_KEY'] = ''
os.environ['ADMIN_USERNAME'] = 'admin'
os.environ['ADMIN_PASSWORD'] = 'test-admin-pw'
os.environ['DEMO_SHOW_OTP'] = 'true'

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import app as civic  # noqa: E402

PDF_BYTES = b'%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'


def tearDownModule():
    shutil.rmtree(_TMP, ignore_errors=True)


class Base(unittest.TestCase):
    _n = 0

    def setUp(self):
        civic.app.config['TESTING'] = True
        self.c = civic.app.test_client()

    def register(self, **extra):
        Base._n += 1
        payload = {'name': 'Test Student', 'email': f'student{Base._n}@example.com',
                   'password': 'secret123', 'category': 'General', 'dob': '2006-05-20'}
        payload.update(extra)
        r = self.c.post('/api/auth/register', json=payload)
        self.assertEqual(r.status_code, 200, r.get_json())
        data = r.get_json()
        data['_password'] = payload['password']
        return data

    @staticmethod
    def auth(user):
        return {'Authorization': f"Bearer {user['token']}"}


class TestAuth(Base):
    def test_register_validates_input(self):
        self.assertEqual(self.c.post('/api/auth/register', json={}).status_code, 400)
        r = self.c.post('/api/auth/register', json={'name': 'A', 'email': 'bad', 'password': 'secret123'})
        self.assertEqual(r.status_code, 400)
        r = self.c.post('/api/auth/register', json={'name': 'A', 'email': 'a@b.co', 'password': '123'})
        self.assertEqual(r.status_code, 400)

    def test_register_login_and_duplicate(self):
        u = self.register()
        self.assertIn('token', u)
        self.assertNotIn('password', u)
        dup = self.c.post('/api/auth/register', json={'name': 'X', 'email': u['email'], 'password': 'secret123'})
        self.assertEqual(dup.status_code, 409)
        ok = self.c.post('/api/auth/login', json={'email': u['email'], 'password': 'secret123'})
        self.assertEqual(ok.status_code, 200)
        bad = self.c.post('/api/auth/login', json={'email': u['email'], 'password': 'wrong-pw'})
        self.assertEqual(bad.status_code, 401)

    def test_protected_routes_need_valid_token(self):
        r = self.c.get('/api/auth/profile')
        self.assertEqual(r.status_code, 401)
        self.assertEqual(r.headers.get('X-Auth-Expired'), '1')
        r = self.c.get('/api/auth/profile', headers={'Authorization': 'Bearer forged.token.value'})
        self.assertEqual(r.status_code, 401)

    def test_password_change_invalidates_old_token(self):
        u = self.register()
        r = self.c.post('/api/auth/change_password', headers=self.auth(u),
                        json={'old_password': 'secret123', 'new_password': 'newsecret456'})
        self.assertEqual(r.status_code, 200)
        new_token = r.get_json()['token']
        self.assertEqual(self.c.get('/api/auth/profile', headers=self.auth(u)).status_code, 401)
        self.assertEqual(self.c.get('/api/auth/profile',
                                    headers={'Authorization': f'Bearer {new_token}'}).status_code, 200)

    def test_otp_reset_flow(self):
        u = self.register()
        r = self.c.post('/api/auth/forgot-password', json={'email': u['email']})
        otp = r.get_json()['otp']
        wrong = '000000' if otp != '000000' else '111111'
        self.assertEqual(self.c.post('/api/auth/reset-password', json={
            'email': u['email'], 'otp': wrong, 'new_password': 'reset789'}).status_code, 400)
        self.assertEqual(self.c.post('/api/auth/reset-password', json={
            'email': u['email'], 'otp': otp, 'new_password': 'reset789'}).status_code, 200)
        self.assertEqual(self.c.post('/api/auth/login', json={
            'email': u['email'], 'password': 'reset789'}).status_code, 200)

    def test_unknown_email_does_not_leak(self):
        r = self.c.post('/api/auth/forgot-password', json={'email': 'nobody@example.com'})
        self.assertEqual(r.status_code, 200)
        self.assertNotIn('otp', r.get_json())

    def test_delete_account_removes_everything(self):
        u = self.register()
        self.c.post('/api/documents/upload', headers=self.auth(u),
                    data={'file': (io.BytesIO(PDF_BYTES), 'marksheet.pdf')},
                    content_type='multipart/form-data')
        self.assertEqual(self.c.delete('/api/auth/account', headers=self.auth(u),
                                       json={'password': 'wrong'}).status_code, 401)
        self.assertEqual(self.c.delete('/api/auth/account', headers=self.auth(u),
                                       json={'password': 'secret123'}).status_code, 200)
        self.assertEqual(self.c.post('/api/auth/login', json={
            'email': u['email'], 'password': 'secret123'}).status_code, 401)


class TestEligibility(Base):
    def test_validation(self):
        u = self.register()
        r = self.c.post('/api/eligibility', headers=self.auth(u), json={'age': 'abc', 'income': 1})
        self.assertEqual(r.status_code, 400)
        r = self.c.post('/api/eligibility', headers=self.auth(u), json={'age': 20, 'income': -5})
        self.assertEqual(r.status_code, 400)

    def test_matching_respects_age_income_category_gender(self):
        u = self.register()
        r = self.c.post('/api/eligibility', headers=self.auth(u),
                        json={'age': 19, 'income': 400000, 'category': 'General', 'gender': 'Male'})
        names = [s['name'] for s in r.get_json()['schemes']]
        self.assertIn('PM-Vidyalaxmi Scheme', names)
        self.assertNotIn('AICTE Pragati Scholarship', names)            # girls only
        self.assertNotIn('Post-Matric Scholarship for SC Students', names)  # SC only
        r = self.c.post('/api/eligibility', headers=self.auth(u),
                        json={'age': 19, 'income': 400000, 'category': 'General', 'gender': 'Female'})
        self.assertIn('AICTE Pragati Scholarship', [s['name'] for s in r.get_json()['schemes']])
        r = self.c.post('/api/eligibility', headers=self.auth(u),
                        json={'age': 19, 'income': 400000, 'category': 'SC'})
        names = [s['name'] for s in r.get_json()['schemes']]
        self.assertNotIn('Post-Matric Scholarship for SC Students', names)  # income limit ₹2.5 lakh
        self.assertIn('Top Class Education Scheme for SC Students', names)
        r = self.c.post('/api/eligibility', headers=self.auth(u),
                        json={'age': 19, 'income': 200000, 'category': 'SC'})
        self.assertIn('Post-Matric Scholarship for SC Students', [s['name'] for s in r.get_json()['schemes']])
        scores = [s['match'] for s in r.get_json()['schemes']]
        self.assertEqual(scores, sorted(scores, reverse=True))

    def test_recommendations_use_last_check_then_profile(self):
        u = self.register(dob='2005-01-15', category='OBC')
        r = self.c.get('/api/recommendations', headers=self.auth(u)).get_json()
        self.assertEqual(r['source'], 'profile')
        self.assertLessEqual(len(r['schemes']), 3)
        self.c.post('/api/eligibility', headers=self.auth(u), json={'age': 22, 'income': 200000, 'category': 'OBC'})
        r = self.c.get('/api/recommendations', headers=self.auth(u)).get_json()
        self.assertEqual(r['source'], 'last_check')
        self.assertGreater(r['count'], 0)

    def test_recommendations_without_age(self):
        u = self.register(dob='')
        r = self.c.get('/api/recommendations', headers=self.auth(u)).get_json()
        self.assertEqual(r['source'], 'none')


class TestDocuments(Base):
    def upload(self, user, content=PDF_BYTES, name='income.pdf', password=None):
        data = {'file': (io.BytesIO(content), name)}
        if password:
            data['doc_password'] = password
        return self.c.post('/api/documents/upload', headers=self.auth(user), data=data,
                           content_type='multipart/form-data')

    def test_rejects_fake_file(self):
        u = self.register()
        self.assertEqual(self.upload(u, content=b'MZ\x90 not a pdf').status_code, 400)
        self.assertEqual(self.upload(u, name='virus.exe').status_code, 400)

    def test_owner_isolation_and_password(self):
        alice, bob = self.register(), self.register()
        doc = self.upload(alice, password='pin1234').get_json()
        self.assertTrue(doc['has_password'])
        # Bob cannot see, unlock or delete Alice's document
        self.assertEqual(self.c.get('/api/documents', headers=self.auth(bob)).get_json(), [])
        self.assertEqual(self.c.post(f"/api/documents/{doc['id']}/unlock", headers=self.auth(bob),
                                     json={'password': 'pin1234'}).status_code, 404)
        self.assertEqual(self.c.delete(f"/api/documents/{doc['id']}", headers=self.auth(bob)).status_code, 404)
        # Alice needs the right password to get a view link
        self.assertEqual(self.c.post(f"/api/documents/{doc['id']}/unlock", headers=self.auth(alice),
                                     json={'password': 'nope'}).status_code, 401)
        vt = self.c.post(f"/api/documents/{doc['id']}/unlock", headers=self.auth(alice),
                         json={'password': 'pin1234'}).get_json()['view_token']
        view = self.c.get(f"/api/documents/{doc['id']}/view?vt={vt}")
        self.assertEqual(view.status_code, 200)
        self.assertTrue(view.data.startswith(b'%PDF'))
        view.close()
        self.assertEqual(self.c.get(f"/api/documents/{doc['id']}/view?vt=forged").status_code, 403)
        self.assertEqual(self.c.delete(f"/api/documents/{doc['id']}", headers=self.auth(alice)).status_code, 200)


class TestSchemesAndChat(Base):
    def test_schemes_catalogue(self):
        all_schemes = self.c.get('/api/schemes').get_json()
        self.assertEqual(len(all_schemes), 23)
        edu = self.c.get('/api/schemes?category=education').get_json()
        self.assertTrue(edu and all(s['category'] == 'education' for s in edu))
        found = self.c.get('/api/schemes?search=mudra').get_json()
        self.assertTrue(any('Mudra' in s['name'] for s in found))

    def test_saved_schemes_roundtrip_with_slash_in_name(self):
        u = self.register()
        scheme = {'name': 'Test/Scheme', 'category': 'education'}
        self.c.post('/api/saved-schemes', headers=self.auth(u), json={'scheme': scheme})
        again = self.c.post('/api/saved-schemes', headers=self.auth(u), json={'scheme': scheme}).get_json()
        self.assertTrue(again['already_saved'])
        self.assertEqual(len(self.c.get('/api/saved-schemes', headers=self.auth(u)).get_json()), 1)
        self.c.delete('/api/saved-schemes/Test%2FScheme', headers=self.auth(u))
        self.assertEqual(self.c.get('/api/saved-schemes', headers=self.auth(u)).get_json(), [])

    def test_compare_needs_login_and_falls_back_offline(self):
        names = ['PM Mudra Yojana (PMMY)', 'Startup India']
        self.assertEqual(self.c.post('/api/scheme/compare', json={'scheme_names': names}).status_code, 401)
        u = self.register()
        r = self.c.post('/api/scheme/compare', headers=self.auth(u), json={'scheme_names': names[:1]})
        self.assertEqual(r.status_code, 400)
        r = self.c.post('/api/scheme/compare', headers=self.auth(u), json={'scheme_names': names}).get_json()
        self.assertIn('Startup India', r['comparison'])
        self.assertIn('mudra.org.in', r['comparison'])

    def test_apply_guide_offline_uses_scheme_data(self):
        u = self.register()
        r = self.c.post('/api/scheme/apply-guide', headers=self.auth(u),
                        json={'scheme_name': 'PM Kaushal Vikas Yojana (PMKVY)'}).get_json()
        self.assertIn('skillindiadigital.gov.in', r['guide'])

    def test_chat_keyword_answer_and_history(self):
        u = self.register()
        r = self.c.post('/api/chat', headers=self.auth(u), json={'message': 'How do I apply for a passport?'})
        self.assertEqual(r.status_code, 200)
        self.assertIn('passport', r.get_json()['response'].lower())
        self.assertEqual(self.c.post('/api/chat', headers=self.auth(u), json={'message': ''}).status_code, 400)
        hist = self.c.get('/api/chat/history', headers=self.auth(u)).get_json()
        self.assertEqual([h['role'] for h in hist][-2:], ['user', 'ai'])

    def test_health_reports_ai_state(self):
        r = self.c.get('/api/health').get_json()
        self.assertEqual(r['status'], 'ok')
        self.assertEqual(r['ai_status'], 'not_configured')

    def test_json_errors(self):
        r = self.c.get('/api/does-not-exist')
        self.assertEqual(r.status_code, 404)
        self.assertIn('error', r.get_json())
        u = self.register()
        r = self.c.post('/api/chat', headers={**self.auth(u), 'Content-Type': 'application/json'}, data='{bad json')
        self.assertEqual(r.status_code, 400)


class TestNotificationsAndAdmin(Base):
    def test_notifications_are_private(self):
        alice, bob = self.register(), self.register()
        notes = self.c.get('/api/notifications', headers=self.auth(alice)).get_json()
        self.assertTrue(notes)
        nid = notes[0]['id']
        self.c.put(f'/api/notifications/{nid}/read', headers=self.auth(bob))
        again = self.c.get('/api/notifications', headers=self.auth(alice)).get_json()
        self.assertFalse(next(n for n in again if n['id'] == nid)['read'])

    def test_admin_login_and_access(self):
        self.assertEqual(self.c.get('/api/admin/stats').status_code, 401)
        bad = self.c.post('/api/admin/login', json={'username': 'admin', 'password': 'wrong'})
        self.assertEqual(bad.status_code, 401)
        tok = self.c.post('/api/admin/login', json={'username': 'admin', 'password': 'test-admin-pw'}).get_json()['token']
        r = self.c.get('/api/admin/stats', headers={'X-Admin-Token': tok})
        self.assertEqual(r.status_code, 200)
        users = self.c.get('/api/admin/users', headers={'X-Admin-Token': tok}).get_json()
        self.assertTrue(all('password' not in u for u in (users if isinstance(users, list) else users.get('users', []))))
        # a user token is not an admin token
        u = self.register()
        self.assertEqual(self.c.get('/api/admin/stats', headers={'X-Admin-Token': u['token']}).status_code, 401)


if __name__ == '__main__':
    unittest.main(verbosity=2)
