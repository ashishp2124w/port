CREATE DATABASE IF NOT EXISTS ashish_portfolio;
USE ashish_portfolio;
CREATE TABLE IF NOT EXISTS contact_messages(id INT AUTO_INCREMENT PRIMARY KEY,name VARCHAR(120) NOT NULL,email VARCHAR(255) NOT NULL,message TEXT NOT NULL,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS projects(id INT AUTO_INCREMENT PRIMARY KEY,title VARCHAR(160) NOT NULL,category VARCHAR(160),description TEXT,project_url VARCHAR(500),created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
INSERT INTO projects(title,category,description,project_url) SELECT 'SaaS Dashboard','React · Python · MySQL','Analytics dashboard concept.','https://example.com/saas-dashboard' WHERE NOT EXISTS(SELECT 1 FROM projects);