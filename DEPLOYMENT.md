# blogcadence – Full Deployment Guide
## From Zero to Live in ~30 Minutes

---

## STEP 1: Get a Domain + VPS Server

### Recommended Providers (budget-friendly for India):

**Domain:**
- Namecheap.com → Search for your domain (~$10-15/year)  
- GoDaddy.com → India pricing available
- BigRock.in → Indian registrar, INR pricing

**VPS Hosting (pick one):**
| Provider | Plan | Price | RAM | Recommended |
|----------|------|-------|-----|-------------|
| Hetzner Cloud | CX22 | ~€4/mo | 4GB | ⭐ Best value |
| DigitalOcean | Basic Droplet | $12/mo | 2GB | Easy UI |
| Vultr | Regular Cloud | $12/mo | 2GB | Fast global |
| Hostinger VPS | KVM 2 | ₹549/mo | 2GB | India pricing |
| Linode/Akamai | Shared | $12/mo | 2GB | Reliable |

**Minimum server requirements:**
- RAM: 2GB (4GB recommended)  
- Storage: 20GB SSD  
- OS: Ubuntu 22.04 LTS  

---

## STEP 2: Point Your Domain to Your Server

1. After buying your VPS, note the **server IP address** (e.g. 157.90.x.x)
2. Go to your domain registrar's **DNS settings**
3. Add these DNS records:
   ```
   Type: A    Name: @          Value: YOUR_SERVER_IP
   Type: A    Name: www        Value: YOUR_SERVER_IP
   ```
4. Wait 5-30 minutes for DNS propagation

---

## STEP 3: Set Up the Server

SSH into your server:
```bash
ssh root@YOUR_SERVER_IP
```

Install dependencies:
```bash
# Update system
apt update && apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com | sh
systemctl enable docker
systemctl start docker

# Install Docker Compose
curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
chmod +x /usr/local/bin/docker-compose

# Install Git
apt install git -y

# Verify installs
docker --version
docker-compose --version
```

---

## STEP 4: Upload Your Code

### Option A: Clone from GitHub (recommended)
```bash
# On your server:
git clone https://github.com/YOUR_USERNAME/blogcadence.git
cd blogcadence
```

### Option B: Upload via SCP (from your local machine)
```bash
# Zip the project first (excluding node_modules)
zip -r blogcadence.zip blogcadence/ --exclude "*/node_modules/*" --exclude "*/.git/*"

# Upload to server
scp blogcadence.zip root@YOUR_SERVER_IP:/root/

# On server: unzip
unzip blogcadence.zip
cd blogcadence
```

---

## STEP 5: Configure Environment Variables

```bash
# Copy the example and edit it
cp backend/.env.example .env.production

nano .env.production
```

Fill in ALL these values:

```env
# ── REQUIRED ─────────────────────────────────────
DB_PASSWORD=choose_a_strong_password_here
JWT_SECRET=at_least_32_random_characters_here

# Anthropic Claude API
# Get from: https://console.anthropic.com/
ANTHROPIC_API_KEY=sk-ant-api03-xxxxxxxx

# Razorpay (get from https://dashboard.razorpay.com/)
# Use TEST keys first, switch to LIVE when ready
RAZORPAY_KEY_ID=rzp_test_xxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxx

# Email (Gmail App Password recommended)
# Enable 2FA on Gmail → Account → Security → App Passwords
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your@gmail.com
SMTP_PASS=your_16_char_app_password
EMAIL_FROM=blogcadence <noreply@yourdomain.com>

# Your domain
FRONTEND_URL=https://yourdomain.com
```

---

## STEP 6: Configure Nginx with Your Domain

```bash
# Replace YOUR_DOMAIN with your actual domain in nginx config
sed -i 's/YOUR_DOMAIN/yourdomain.com/g' nginx/nginx.conf
```

---

## STEP 7: Get SSL Certificate (HTTPS)

```bash
# Install Certbot
apt install certbot -y

# Get certificate (replace with your domain and email)
certbot certonly --standalone \
  -d yourdomain.com \
  -d www.yourdomain.com \
  --email your@email.com \
  --agree-tos \
  --non-interactive

# Verify cert was created
ls /etc/letsencrypt/live/yourdomain.com/
```

---

## STEP 8: Launch Everything

```bash
# Start all services
docker-compose --env-file .env.production up -d --build

# Watch logs (optional)
docker-compose logs -f

# Check all containers are running
docker-compose ps
```

Expected output — all should show "Up":
```
blogcadence_db        Up (healthy)
blogcadence_api       Up
blogcadence_frontend  Up
blogcadence_nginx     Up
blogcadence_certbot   Up
```

---

## STEP 9: Create Admin User

```bash
# Connect to database
docker exec -it blogcadence_db psql -U blogcadence_user -d blogcadence_db

# Run this SQL to make your account admin (after registering):
UPDATE users SET role = 'admin' WHERE email = 'your_email@mail.com';

# Exit psql
\q
```

---

## STEP 10: Configure Razorpay Webhook

1. Go to Razorpay Dashboard → Settings → Webhooks
2. Add webhook URL: `https://yourdomain.com/api/payments/webhook`
3. Select events: `subscription.charged`, `subscription.cancelled`
4. Copy the webhook secret and add to your .env.production as `RAZORPAY_WEBHOOK_SECRET`

---

## STEP 11: Test Everything

Visit these URLs:
- `https://yourdomain.com` → Landing page
- `https://yourdomain.com/register` → Sign up
- `https://yourdomain.com/dashboard` → Dashboard
- `https://yourdomain.com/health` → API health check (should return JSON)

---

## Maintenance Commands

```bash
# View logs
docker-compose logs -f backend

# Restart a service
docker-compose restart backend

# Update code and redeploy
git pull
docker-compose up -d --build

# Database backup
docker exec blogcadence_db pg_dump -U blogcadence_user blogcadence_db > backup_$(date +%Y%m%d).sql

# SSL renewal (auto-runs, but manual if needed)
certbot renew
docker-compose restart nginx
```

---

## Cost Summary (Monthly)

| Item | Cost |
|------|------|
| Hetzner CX22 VPS | ~₹370/mo |
| Domain (annualized) | ~₹100/mo |
| Anthropic Claude API | ~₹400-800/mo (usage-based) |
| Razorpay | 2% per transaction |
| **Total to run** | **~₹900-1,300/mo** |
| **Revenue at 10 Starter users** | **₹19,990/mo** |

---

## Need Help?

- Anthropic API: https://docs.anthropic.com
- Razorpay Docs: https://razorpay.com/docs
- Docker Docs: https://docs.docker.com
- Let's Encrypt: https://letsencrypt.org/docs

---
