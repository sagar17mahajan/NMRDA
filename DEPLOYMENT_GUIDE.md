# PMRDA Task Reference System - Self-Hosted Deployment Guide

## Prerequisites
- Ubuntu 20.04+ / CentOS 8+ / Any Linux server
- Node.js v16+ 
- Python 3.8+
- MongoDB 4.4+
- Nginx (for reverse proxy)
- Domain name (optional but recommended)

## Step 1: Server Setup

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install Python 3 and pip
sudo apt install -y python3 python3-pip python3-venv

# Install MongoDB
wget -qO - https://www.mongodb.org/static/pgp/server-6.0.asc | sudo apt-key add -
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu focal/mongodb-org/6.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-6.0.list
sudo apt update
sudo apt install -y mongodb-org
sudo systemctl start mongod
sudo systemctl enable mongod

# Install Nginx
sudo apt install -y nginx

# Install Yarn
npm install -g yarn

# Install PM2 (process manager)
npm install -g pm2
```

## Step 2: Clone/Upload Code

```bash
# Create app directory
sudo mkdir -p /var/www/pmrda
cd /var/www/pmrda

# Option A: Clone from GitHub
git clone <your-github-repo-url> .

# Option B: Upload files via SCP
# scp -r /local/path/to/app/* user@server:/var/www/pmrda/
```

## Step 3: Configure Backend

```bash
cd /var/www/pmrda/backend

# Create virtual environment
python3 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Create .env file
cat > .env << 'EOF'
MONGO_URL=mongodb://localhost:27017
DB_NAME=pmrda_database
CORS_ORIGINS=https://yourdomain.com,http://localhost:3000
JWT_SECRET=your-super-secure-secret-key-change-this
BACKEND_URL=https://yourdomain.com
EOF

# Test backend
uvicorn server:app --host 0.0.0.0 --port 8001
```

## Step 4: Configure Frontend

```bash
cd /var/www/pmrda/frontend

# Create .env file
cat > .env << 'EOF'
REACT_APP_BACKEND_URL=https://yourdomain.com
EOF

# Install dependencies
yarn install

# Build production
yarn build
```

## Step 5: Restore Database (Optional)

```bash
# Upload backup file to server then:
tar -xzvf pmrda_database_backup.tar.gz
mongorestore --uri="mongodb://localhost:27017" --db=pmrda_database test_database/
```

## Step 6: Setup PM2 for Backend

```bash
cd /var/www/pmrda

# Create PM2 ecosystem file
cat > ecosystem.config.js << 'EOF'
module.exports = {
  apps: [
    {
      name: 'pmrda-backend',
      cwd: '/var/www/pmrda/backend',
      script: 'venv/bin/uvicorn',
      args: 'server:app --host 0.0.0.0 --port 8001',
      env: {
        NODE_ENV: 'production'
      }
    }
  ]
};
EOF

# Start backend with PM2
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

## Step 7: Configure Nginx

```bash
sudo cat > /etc/nginx/sites-available/pmrda << 'EOF'
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;

    # Frontend (React build)
    location / {
        root /var/www/pmrda/frontend/build;
        index index.html;
        try_files $uri $uri/ /index.html;
    }

    # Backend API
    location /api {
        proxy_pass http://127.0.0.1:8001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        client_max_body_size 50M;
    }

    # File uploads
    location /uploads {
        alias /var/www/pmrda/backend/uploads;
    }
}
EOF

# Enable site
sudo ln -s /etc/nginx/sites-available/pmrda /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

## Step 8: Setup SSL (HTTPS)

```bash
# Install Certbot
sudo apt install -y certbot python3-certbot-nginx

# Get SSL certificate
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com

# Auto-renewal
sudo certbot renew --dry-run
```

## Step 9: Firewall Setup

```bash
sudo ufw allow 22
sudo ufw allow 80
sudo ufw allow 443
sudo ufw enable
```

## Admin Login Credentials
- **Username:** admin
- **Password:** Yatharth 2143

## Directory Structure
```
/var/www/pmrda/
├── backend/
│   ├── server.py
│   ├── requirements.txt
│   ├── .env
│   ├── uploads/
│   └── venv/
├── frontend/
│   ├── build/         # Production build
│   ├── src/
│   ├── package.json
│   └── .env
└── ecosystem.config.js
```

## Useful Commands

```bash
# Check backend logs
pm2 logs pmrda-backend

# Restart backend
pm2 restart pmrda-backend

# Check Nginx status
sudo systemctl status nginx

# Check MongoDB status
sudo systemctl status mongod

# Rebuild frontend after changes
cd /var/www/pmrda/frontend && yarn build
```

## Troubleshooting

1. **502 Bad Gateway**: Backend not running - check `pm2 status`
2. **CORS errors**: Update CORS_ORIGINS in backend/.env
3. **Database connection failed**: Check MongoDB is running
4. **File upload issues**: Check permissions on uploads folder

## Support
For issues, contact: support@emergent.sh
