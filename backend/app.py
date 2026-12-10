from collections import defaultdict, deque
import os
from pathlib import Path
import re
import threading
import time

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
import mysql.connector
from mysql.connector import pooling

load_dotenv(Path(__file__).resolve().parent.parent / '.env')

EMAIL_RE = re.compile(r'^[^\s@]+@[^\s@]+\.[^\s@]{2,}$')
MAX_NAME_LEN = 120
MAX_EMAIL_LEN = 255
MAX_MESSAGE_LEN = 5000
MAX_BODY_BYTES = 32 * 1024


class SlidingWindowRateLimiter:
    """Thread-safe in-memory per-IP sliding-window rate limiter."""

    def __init__(self, max_requests: int = 10, window_seconds: int = 60):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            bucket = self._hits[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= self.max_requests:
                return False
            bucket.append(now)
            return True

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


_pool_lock = threading.Lock()
_db_pool: pooling.MySQLConnectionPool | None = None


def _db_config() -> dict:
    host = os.getenv('DB_HOST', 'localhost').strip() or 'localhost'
    # Avoid Windows IPv6 localhost resolution delay when connecting to local MySQL.
    if host == 'localhost' and os.name == 'nt':
        host = '127.0.0.1'
    return {
        'host': host,
        'port': int(os.getenv('DB_PORT', '3306')),
        'user': os.getenv('DB_USER', 'root'),
        'password': os.getenv('DB_PASSWORD', ''),
        'database': os.getenv('DB_NAME', 'ashish_portfolio'),
        'connection_timeout': int(os.getenv('DB_CONNECT_TIMEOUT', '5')),
    }


def _get_pool() -> pooling.MySQLConnectionPool:
    global _db_pool
    if _db_pool is None:
        with _pool_lock:
            if _db_pool is None:
                pool_size = max(1, min(int(os.getenv('DB_POOL_SIZE', '20')), 32))
                _db_pool = pooling.MySQLConnectionPool(
                    pool_name='portfolio_pool',
                    pool_size=pool_size,
                    pool_reset_session=True,
                    **_db_config(),
                )
    return _db_pool


def reset_db_pool() -> None:
    """Reset the cached connection pool (useful when DB configuration changes in tests)."""
    global _db_pool
    with _pool_lock:
        _db_pool = None


def db():
    """Return a pooled MySQL connection."""
    return _get_pool().get_connection()


def _parse_cors_origins():
    raw = os.getenv('CORS_ORIGINS', '').strip()
    if not raw:
        return '*'
    origins = [o.strip() for o in raw.split(',') if o.strip()]
    return origins or '*'


def _client_ip() -> str:
    forwarded = request.headers.get('X-Forwarded-For', '')
    if forwarded:
        return forwarded.split(',')[0].strip() or 'unknown'
    return request.remote_addr or 'unknown'


def create_app() -> Flask:
    flask_app = Flask(__name__)
    flask_app.config['MAX_CONTENT_LENGTH'] = MAX_BODY_BYTES

    CORS(
        flask_app,
        resources={r'/api/*': {'origins': _parse_cors_origins()}},
        methods=['GET', 'POST', 'OPTIONS'],
        allow_headers=['Content-Type'],
        supports_credentials=False,
    )

    rate_limiter = SlidingWindowRateLimiter(
        max_requests=int(os.getenv('CONTACT_RATE_LIMIT', '10')),
        window_seconds=int(os.getenv('CONTACT_RATE_WINDOW', '60')),
    )
    flask_app.extensions['contact_rate_limiter'] = rate_limiter

    @flask_app.after_request
    def add_security_headers(response):
        response.headers.setdefault('X-Content-Type-Options', 'nosniff')
        response.headers.setdefault('X-Frame-Options', 'DENY')
        response.headers.setdefault('Referrer-Policy', 'strict-origin-when-cross-origin')
        if request.path.startswith('/api/'):
            response.headers.setdefault('Cache-Control', 'no-store')
        return response

    @flask_app.errorhandler(404)
    def handle_not_found(_err):
        return jsonify({'error': 'Resource not found.'}), 404

    @flask_app.errorhandler(405)
    def handle_method_not_allowed(_err):
        return jsonify({'error': 'Method not allowed.'}), 405

    @flask_app.errorhandler(413)
    def handle_payload_too_large(_err):
        return jsonify({'error': 'Request payload too large.'}), 413

    @flask_app.errorhandler(500)
    def handle_internal_error(_err):
        return jsonify({'error': 'Internal server error.'}), 500

    @flask_app.get('/api/health')
    def health():
        conn = None
        cur = None
        try:
            conn = db()
            cur = conn.cursor()
            cur.execute('SELECT 1')
            cur.fetchone()
            return jsonify({'status': 'ok', 'database': 'ok'})
        except mysql.connector.Error:
            return jsonify({'status': 'error', 'database': 'unavailable'}), 503
        finally:
            if cur is not None:
                cur.close()
            if conn is not None:
                conn.close()

    @flask_app.get('/api/projects')
    def projects():
        conn = None
        cur = None
        try:
            conn = db()
            cur = conn.cursor(dictionary=True)
            cur.execute(
                'SELECT id,title,category,description,project_url FROM projects ORDER BY id DESC'
            )
            rows = cur.fetchall()
            return jsonify(rows)
        except mysql.connector.Error:
            return jsonify({'error': 'Unable to load projects right now.'}), 503
        finally:
            if cur is not None:
                cur.close()
            if conn is not None:
                conn.close()

    @flask_app.post('/api/contact')
    def contact():
        if not rate_limiter.allow(_client_ip()):
            return jsonify({'error': 'Too many requests. Please try again shortly.'}), 429

        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify({'error': 'Invalid JSON payload.'}), 400

        raw_name = data.get('name')
        raw_email = data.get('email')
        raw_message = data.get('message')

        if not all(isinstance(v, str) for v in (raw_name, raw_email, raw_message)):
            return jsonify({'error': 'Name, email and message are required.'}), 400

        name = raw_name.strip()
        email = raw_email.strip()
        message = raw_message.strip()

        if not name or not email or not message:
            return jsonify({'error': 'Name, email and message are required.'}), 400

        if any('\x00' in v for v in (name, email, message)):
            return jsonify({'error': 'Invalid characters in input.'}), 400

        if len(name) > MAX_NAME_LEN:
            return jsonify({'error': f'Name must be {MAX_NAME_LEN} characters or fewer.'}), 400
        if len(email) > MAX_EMAIL_LEN or not EMAIL_RE.match(email):
            return jsonify({'error': 'Please provide a valid email address.'}), 400
        if len(message) > MAX_MESSAGE_LEN:
            return jsonify({'error': f'Message must be {MAX_MESSAGE_LEN} characters or fewer.'}), 400

        conn = None
        cur = None
        try:
            conn = db()
            cur = conn.cursor()
            cur.execute(
                'INSERT INTO contact_messages(name,email,message) VALUES(%s,%s,%s)',
                (name, email, message),
            )
            conn.commit()
            return jsonify({'message': 'Saved'}), 201
        except mysql.connector.Error:
            if conn is not None:
                try:
                    conn.rollback()
                except mysql.connector.Error:
                    pass
            return jsonify({'error': 'Unable to save message right now.'}), 503
        finally:
            if cur is not None:
                cur.close()
            if conn is not None:
                conn.close()

    return flask_app


app = create_app()

if __name__ == '__main__':
    debug_enabled = os.getenv('FLASK_DEBUG', '').strip().lower() in ('1', 'true', 'yes')
    host = os.getenv('HOST', '0.0.0.0')
    port = int(os.getenv('PORT', '5000'))
    app.run(host=host, port=port, debug=debug_enabled)
