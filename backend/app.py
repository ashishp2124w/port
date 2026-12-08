import os
from pathlib import Path
from flask import Flask,request,jsonify
from flask_cors import CORS
import mysql.connector
from dotenv import load_dotenv
load_dotenv(Path(__file__).resolve().parent.parent / '.env')
app=Flask(__name__); CORS(app)
def db(): return mysql.connector.connect(host=os.getenv('DB_HOST','localhost'),user=os.getenv('DB_USER','root'),password=os.getenv('DB_PASSWORD',''),database=os.getenv('DB_NAME','ashish_portfolio'))
@app.get('/')
def home():
    return jsonify({
        'status': 'success',
        'message': 'Ashish Portfolio Backend API is running!',
        'endpoints': [
            '/api/health',
            '/api/projects',
            '/api/contact'
        ]
    })
@app.get('/api/health')
def health(): return jsonify({'status':'ok'})
@app.get('/api/projects')
def projects():
 c=db(); cur=c.cursor(dictionary=True); cur.execute('SELECT id,title,category,description,project_url FROM projects ORDER BY id DESC'); rows=cur.fetchall(); cur.close(); c.close(); return jsonify(rows)
@app.post('/api/contact')
def contact():
 d=request.get_json(silent=True) or {}; name=str(d.get('name','')).strip(); email=str(d.get('email','')).strip(); message=str(d.get('message','')).strip()
 if not name or not email or not message: return jsonify({'error':'Name, email and message are required.'}),400
 c=db(); cur=c.cursor(); cur.execute('INSERT INTO contact_messages(name,email,message) VALUES(%s,%s,%s)',(name,email,message)); c.commit(); cur.close(); c.close(); return jsonify({'message':'Saved'}),201
if __name__=='__main__': app.run(host='0.0.0.0',port=5000,debug=True)
