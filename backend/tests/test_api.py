import os
import sys
import unittest
from unittest.mock import MagicMock, patch

import mysql.connector

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
import app as backend_app


class FakeCursor:
    def __init__(self, fetchall_result=None, fetchone_result=(1,), raise_on_execute=None):
        self.fetchall_result = fetchall_result if fetchall_result is not None else []
        self.fetchone_result = fetchone_result
        self.raise_on_execute = raise_on_execute
        self.executed = []
        self.closed = False

    def execute(self, sql, params=None):
        self.executed.append((sql, params))
        if self.raise_on_execute is not None:
            raise self.raise_on_execute

    def fetchall(self):
        return self.fetchall_result

    def fetchone(self):
        return self.fetchone_result

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor_obj):
        self.cursor_obj = cursor_obj
        self.committed = False
        self.rolled_back = False
        self.closed = False

    def cursor(self, dictionary=False):
        return self.cursor_obj

    def commit(self):
        self.committed = True

    def rollback(self):
        self.rolled_back = True

    def close(self):
        self.closed = True


class BackendApiTests(unittest.TestCase):
    def setUp(self):
        self.app = backend_app.create_app()
        self.client = self.app.test_client()
        self.app.extensions['contact_rate_limiter'].reset()

    def test_health_ok(self):
        cur = FakeCursor(fetchone_result=(1,))
        conn = FakeConnection(cur)
        with patch.object(backend_app, 'db', return_value=conn):
            res = self.client.get('/api/health')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json(), {'status': 'ok', 'database': 'ok'})
        self.assertTrue(cur.closed)
        self.assertTrue(conn.closed)

    def test_health_db_unavailable_returns_503(self):
        with patch.object(backend_app, 'db', side_effect=mysql.connector.Error('down')):
            res = self.client.get('/api/health')
        self.assertEqual(res.status_code, 503)
        self.assertEqual(res.get_json()['database'], 'unavailable')

    def test_projects_success_and_cleanup(self):
        rows = [{'id': 1, 'title': 'SaaS', 'category': 'React', 'description': 'Desc', 'project_url': 'https://example.com'}]
        cur = FakeCursor(fetchall_result=rows)
        conn = FakeConnection(cur)
        with patch.object(backend_app, 'db', return_value=conn):
            res = self.client.get('/api/projects')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json(), rows)
        self.assertTrue(cur.closed)
        self.assertTrue(conn.closed)

    def test_projects_db_error_closes_connection(self):
        cur = FakeCursor(raise_on_execute=mysql.connector.Error('query failed'))
        conn = FakeConnection(cur)
        with patch.object(backend_app, 'db', return_value=conn):
            res = self.client.get('/api/projects')
        self.assertEqual(res.status_code, 503)
        self.assertIn('error', res.get_json())
        self.assertTrue(cur.closed)
        self.assertTrue(conn.closed)

    def test_contact_valid_submission_strips_and_saves(self):
        cur = FakeCursor()
        conn = FakeConnection(cur)
        with patch.object(backend_app, 'db', return_value=conn):
            res = self.client.post(
                '/api/contact',
                json={'name': '  Alice  ', 'email': ' alice@example.com ', 'message': '  Hello world  '},
            )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.get_json(), {'message': 'Saved'})
        self.assertTrue(conn.committed)
        self.assertTrue(cur.closed)
        self.assertTrue(conn.closed)
        self.assertEqual(cur.executed[0][1], ('Alice', 'alice@example.com', 'Hello world'))

    def test_contact_rejects_non_dict_json(self):
        for payload in ('[1, 2, 3]', '"hello"', '123', '{invalid'):
            res = self.client.post('/api/contact', data=payload, content_type='application/json')
            self.assertEqual(res.status_code, 400, f'Expected 400 for {payload}')
            self.assertIn('error', res.get_json())

    def test_contact_rejects_null_and_non_string_fields(self):
        for body in [
            {'name': None, 'email': 'a@b.com', 'message': 'hi'},
            {'name': 123, 'email': 'a@b.com', 'message': 'hi'},
            {'name': '   ', 'email': 'a@b.com', 'message': 'hi'},
            {'name': 'Alice', 'email': 'a@b.com', 'message': 'hi\x00'},
        ]:
            res = self.client.post('/api/contact', json=body)
            self.assertEqual(res.status_code, 400)
            self.assertIn('error', res.get_json())

    def test_contact_rejects_invalid_email_and_oversized_fields(self):
        invalid_cases = [
            {'name': 'Alice', 'email': 'not-an-email', 'message': 'hello'},
            {'name': 'Alice', 'email': 'a@b', 'message': 'hello'},
            {'name': 'A' * 121, 'email': 'alice@example.com', 'message': 'hello'},
            {'name': 'Alice', 'email': ('a' * 250) + '@example.com', 'message': 'hello'},
            {'name': 'Alice', 'email': 'alice@example.com', 'message': 'M' * 5001},
        ]
        for body in invalid_cases:
            res = self.client.post('/api/contact', json=body)
            self.assertEqual(res.status_code, 400, f'Expected 400 for {body}')
            self.assertIn('error', res.get_json())

    def test_contact_db_failure_rolls_back_and_closes(self):
        cur = FakeCursor(raise_on_execute=mysql.connector.Error('insert failed'))
        conn = FakeConnection(cur)
        with patch.object(backend_app, 'db', return_value=conn):
            res = self.client.post(
                '/api/contact',
                json={'name': 'Alice', 'email': 'alice@example.com', 'message': 'Hello'},
            )
        self.assertEqual(res.status_code, 503)
        self.assertTrue(conn.rolled_back)
        self.assertTrue(cur.closed)
        self.assertTrue(conn.closed)

    def test_contact_rate_limiting(self):
        cur = FakeCursor()
        conn = FakeConnection(cur)
        limiter = self.app.extensions['contact_rate_limiter']
        limiter.max_requests = 2
        with patch.object(backend_app, 'db', return_value=conn):
            for _ in range(2):
                res = self.client.post(
                    '/api/contact',
                    json={'name': 'Alice', 'email': 'alice@example.com', 'message': 'Hello'},
                )
                self.assertEqual(res.status_code, 201)
            blocked = self.client.post(
                '/api/contact',
                json={'name': 'Alice', 'email': 'alice@example.com', 'message': 'Hello'},
            )
        self.assertEqual(blocked.status_code, 429)
        self.assertIn('error', blocked.get_json())

    def test_payload_too_large_returns_413_json(self):
        res = self.client.post(
            '/api/contact',
            data='{"name":"A","email":"a@b.com","message":"' + ('x' * 40000) + '"}',
            content_type='application/json',
        )
        self.assertEqual(res.status_code, 413)
        self.assertIn('error', res.get_json())

    def test_404_and_405_return_json_and_security_headers(self):
        r404 = self.client.get('/api/unknown')
        self.assertEqual(r404.status_code, 404)
        self.assertEqual(r404.get_json(), {'error': 'Resource not found.'})
        self.assertEqual(r404.headers.get('X-Content-Type-Options'), 'nosniff')
        self.assertEqual(r404.headers.get('X-Frame-Options'), 'DENY')
        self.assertEqual(r404.headers.get('Cache-Control'), 'no-store')

        r405 = self.client.get('/api/contact')
        self.assertEqual(r405.status_code, 405)
        self.assertEqual(r405.get_json(), {'error': 'Method not allowed.'})

    def test_cors_respects_configured_origins(self):
        with patch.dict(os.environ, {'CORS_ORIGINS': 'https://portfolio.example'}):
            restricted_app = backend_app.create_app()
            c = restricted_app.test_client()
            ok = c.get('/api/health', headers={'Origin': 'https://portfolio.example'})
            bad = c.get('/api/health', headers={'Origin': 'https://evil.example'})
            self.assertEqual(ok.headers.get('Access-Control-Allow-Origin'), 'https://portfolio.example')
            self.assertIsNone(bad.headers.get('Access-Control-Allow-Origin'))


if __name__ == '__main__':
    unittest.main()
