# KisanConnect

**From Farm to Home, Without the Middleman.**

- **Live Demo (GitHub Pages — Permanent Free):** https://rishi-tomarji.github.io/KisanConnect/

KisanConnect is a complete agricultural marketplace platform connecting Indian farmers directly with consumers and transportation providers. Built as a modern, production-ready application with real-time communication, secure payments, and scalable architecture.

## 🎯 Project Vision

KisanConnect aims to reduce the gap between farmers and consumers by eliminating intermediaries, ensuring farmers receive fair prices while consumers get fresh produce at competitive rates. The platform includes:

- **Direct Farmer-to-Consumer Marketplace** - List, discover, and purchase agricultural products
- **Real-time Price Negotiation** - WhatsApp-style chat with structured offer/counteroffer system
- **GaadiConnect** - Uber-like agricultural transport marketplace
- **Role-based Dashboards** - Dedicated interfaces for farmers, consumers, transport providers, and admins

## 🏗️ Architecture

```
KisanConnect/
├── frontend/          # React + TypeScript + Vite
├── backend/           # FastAPI + Python 3.12+
├── docker-compose.yml # Container orchestration
└── .env.example       # Environment configuration template
```

### Technology Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Zustand, Socket.IO Client |
| **Backend** | FastAPI, SQLAlchemy 2.0, PostgreSQL 17, Redis, Socket.IO, JWT Auth |
| **Database** | PostgreSQL with SQLAlchemy ORM |
| **Real-time** | Socket.IO for chat, negotiations, notifications, delivery tracking |
| **Payments** | Razorpay integration (UPI, Cards, Net Banking, COD) |
| **Images** | Cloudinary for product image storage |
| **Maps** | Google Maps API (planned for delivery tracking) |

## 🚀 Quick Start

### Prerequisites

- **Docker & Docker Compose** (recommended)
- **Node.js 20+** (for frontend development)
- **Python 3.12+** (for backend development)
- **PostgreSQL 17+** (if running without Docker)

### Using Docker (Recommended)

```bash
# Clone the repository
cd KisanConnect

# Copy environment template and configure
cp .env.example .env
# Edit .env with your configuration

# Start all services
docker-compose up -d

# Services will be available at:
# Frontend: http://localhost:3000
# Backend API: http://localhost:8000
# API Docs: http://localhost:8000/docs
```

### Manual Development Setup

#### Backend

```bash
cd backend

# Create virtual environment
python -m venv .venv
source .venv/bin/activate  # Linux/Mac
# .venv\Scripts\activate   # Windows

# Install dependencies
pip install poetry
poetry install

# Configure environment
cp .env.example .env
# Edit .env with your database URL, secrets, etc.

# Run migrations (if using Alembic)
alembic upgrade head

# Start development server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

#### Frontend

```bash
cd frontend

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with API and Socket URLs

# Start development server
npm run dev
```

## 📁 Project Structure

### Backend (`/backend`)

```
backend/
├── app/
│   ├── api/v1/           # API routes (auth, products, orders, etc.)
│   ├── core/             # Config, security, errors, logging
│   ├── db/               # Database session, base models
│   ├── models/           # SQLAlchemy models (19+ models)
│   ├── schemas/          # Pydantic request/response schemas
│   ├── services/         # Business logic services
│   ├── repositories/     # Data access layer
│   ├── sockets/          # Socket.IO handlers
│   └── main.py           # FastAPI application entry
├── tests/                # Pytest test suite
├── pyproject.toml        # Poetry dependencies
├── Dockerfile
└── README.md
```

### Frontend (`/frontend`)

```
frontend/
├── public/               # Static assets
├── src/
│   ├── components/
│   │   └── ui/           # Reusable UI components (Button, Input, Card, Modal, etc.)
│   ├── contexts/         # React Context providers (Auth, Socket)
│   ├── hooks/            # Custom React hooks
│   ├── layouts/          # Page layouts
│   ├── pages/            # Page components
│   │   ├── auth/         # Login, Register
│   │   ├── marketplace/  # Product listings, details
│   │   ├── farmer/       # Farmer dashboard
│   │   ├── consumer/     # Consumer dashboard
│   │   ├── transport/    # Transport dashboard (GaadiConnect)
│   │   ├── admin/        # Admin dashboard
│   │   └── chat/         # Real-time chat
│   ├── services/         # API and Socket services
│   ├── types/            # TypeScript type definitions
│   ├── utils/            # Utility functions
│   ├── App.tsx           # Main app with routing
│   ├── main.tsx          # Entry point
│   └── index.css         # Global styles + Tailwind
├── package.json
├── vite.config.ts
├── tailwind.config.js
└── Dockerfile
```

## 🗄️ Database Models

The platform includes 19+ comprehensive models:

| Model | Purpose |
|-------|---------|
| **User** | Core user authentication and roles |
| **Profile** | Basic user profile information |
| **FarmerProfile** | Farm details, verification, metrics |
| **ConsumerProfile** | Delivery addresses, purchase history |
| **TransportProvider** | Vehicle fleet, service areas, verification |
| **Vehicle** | Transport vehicle details and tracking |
| **Category** | Product categories with hierarchy |
| **Product** | Agricultural product listings |
| **ProductImage** | Product image gallery |
| **Cart/CartItem** | Shopping cart management |
| **Order/OrderItem** | Complete order lifecycle |
| **Conversation/Message** | Real-time messaging |
| **Negotiation/PriceOffer** | Structured price negotiation |
| **Delivery/DeliveryRequest** | GaadiConnect transport requests |
| **Payment** | Payment processing and tracking |
| **Notification** | In-app notification system |
| **Review** | Ratings and reviews |
| **Complaint** | Dispute resolution |

## 🔐 Security Features

- **JWT Authentication** with access/refresh token rotation
- **bcrypt Password Hashing** with configurable rounds
- **Role-Based Access Control** (Farmer, Consumer, Transport, Admin)
- **Input Validation** with Pydantic/Zod on both ends
- **Rate Limiting** on API endpoints
- **CORS Configuration** with allowed origins
- **Secure Headers** (Helmet equivalent)
- **File Upload Validation** (type, size, malware scanning)
- **SQL Injection Protection** via SQLAlchemy ORM
- **XSS Prevention** via React's built-in escaping
- **CSRF Protection** for state-changing operations

## 🌟 Key Features

### For Farmers
- ✅ Product listing with multi-image upload
- ✅ Inventory management (stock, pricing, units)
- ✅ Order management (accept/reject/prepare/ship)
- ✅ Real-time price negotiation
- ✅ Sales analytics and earnings tracking
- ✅ Profile and farm verification

### For Consumers
- ✅ Product discovery with advanced filters
- ✅ Location-based nearby farmers
- ✅ Shopping cart with multiple farmers
- ✅ Price comparison and negotiation
- ✅ Order tracking and history
- ✅ Reviews and ratings

### For Transport Providers (GaadiConnect)
- ✅ Vehicle registration and management
- ✅ Delivery request notifications
- ✅ Accept/reject delivery requests
- ✅ Real-time delivery status updates
- ✅ Earnings and delivery history
- ✅ Service area configuration

### For Admins
- ✅ User management and verification
- ✅ Product moderation
- ✅ Order monitoring
- ✅ Platform analytics dashboard
- ✅ Review/complaint management
- ✅ Category management

## 📡 API Documentation

Once the backend is running, visit:
- **Swagger UI**: http://localhost:8000/docs
- **ReDoc**: http://localhost:8000/redoc

### Core API Endpoints

| Module | Endpoints |
|--------|-----------|
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh` |
| **Products** | `GET/POST /products`, `GET/PUT/DELETE /products/{id}` |
| **Orders** | `POST /orders`, `GET /orders`, `PATCH /orders/{id}/status` |
| **Negotiations** | `GET/POST /negotiations`, `POST /offers`, `PATCH /offers/{id}` |
| **Deliveries** | `POST /deliveries/request`, `GET /deliveries`, `PATCH /deliveries/{id}/status` |
| **Admin** | `GET /admin/dashboard`, `GET /admin/users`, `PATCH /admin/users/{id}/verify` |

## 🔧 Environment Variables

### Backend (`.env`)

```env
# Database
DATABASE_URL=postgresql+psycopg://user:pass@localhost:5432/kisanconnect

# JWT
JWT_SECRET_KEY=your-secure-random-secret
JWT_ALGORITHM=HS256
JWT_ACCESS_TOKEN_EXPIRE_MINUTES=1440

# External Services
CLOUDINARY_CLOUD_NAME=your-cloud
CLOUDINARY_API_KEY=your-key
CLOUDINARY_API_SECRET=your-secret
RAZORPAY_KEY_ID=your-key
RAZORPAY_KEY_SECRET=your-secret
GOOGLE_MAPS_API_KEY=your-key
```

### Frontend (`.env`)

```env
VITE_API_URL=http://localhost:8000/api/v1
VITE_SOCKET_URL=http://localhost:8000
VITE_APP_URL=http://localhost:3000
```

## 🧪 Testing

### Backend Tests

```bash
cd backend
pytest                    # Run all tests
pytest --cov=app          # With coverage
pytest -v                 # Verbose output
```

### Frontend Tests

```bash
cd frontend
npm run test              # Run all tests
npm run test:coverage     # With coverage
```

## 📦 Deployment

### Docker Production

```bash
# Build images
docker-compose -f docker-compose.yml -f docker-compose.prod.yml build

# Deploy
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

### Manual Production

1. **Backend**: Use Gunicorn with Uvicorn workers behind Nginx
2. **Frontend**: Build with `npm run build`, serve static files via Nginx
3. **Database**: Use managed PostgreSQL (AWS RDS, Google Cloud SQL, etc.)
4. **Redis**: Use managed Redis for caching/sessions
5. **SSL**: Configure with Let's Encrypt or cloud provider certificates

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Code Style

- **Backend**: Ruff for linting, Black for formatting, MyPy for type checking
- **Frontend**: ESLint + Prettier, TypeScript strict mode
- **Commits**: Conventional Commits specification

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- Built for Indian farmers to connect directly with consumers
- Inspired by the need for fair agricultural pricing
- Designed with accessibility and mobile-first principles

---

**KisanConnect** - Empowering farmers, benefiting consumers, connecting communities. 🌾