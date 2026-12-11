# KisanConnect Backend

FastAPI backend for KisanConnect - Agricultural Marketplace Platform.

## Tech Stack

- **Framework**: FastAPI 0.115+
- **Database**: PostgreSQL 17 with SQLAlchemy 2.0
- **Authentication**: JWT with python-jose
- **Password Hashing**: bcrypt via passlib
- **Real-time**: Socket.IO
- **Image Storage**: Cloudinary
- **Payments**: Razorpay
- **Caching**: Redis
- **Validation**: Pydantic 2

## Project Structure

```
backend/
├── app/
│   ├── api/
│   │   └── v1/
│   │       ├── router.py
│   │       ├── auth.py
│   │       ├── products.py
│   │       ├── orders.py
│   │       ├── negotiations.py
│   │       ├── deliveries.py
│   │       ├── notifications.py
│   │       ├── reviews.py
│   │       ├── admin.py
│   │       └── health.py
│   ├── core/
│   │   ├── config.py
│   │   ├── errors.py
│   │   ├── logging.py
│   │   ├── security.py
│   │   └── database.py
│   ├── db/
│   │   ├── base.py
│   │   ├── session.py
│   │   └── init_db.py
│   ├── models/
│   │   ├── __init__.py
│   │   ├── user.py
│   │   ├── profile.py
│   │   ├── farmer_profile.py
│   │   ├── consumer_profile.py
│   │   ├── transport_provider.py
│   │   ├── vehicle.py
│   │   ├── category.py
│   │   ├── product.py
│   │   ├── cart.py
│   │   ├── order.py
│   │   ├── order_item.py
│   │   ├── conversation.py
│   │   ├── message.py
│   │   ├── negotiation.py
│   │   ├── price_offer.py
│   │   ├── delivery.py
│   │   ├── payment.py
│   │   ├── notification.py
│   │   ├── review.py
│   │   └── complaint.py
│   ├── schemas/
│   │   ├── __init__.py
│   │   ├── auth.py
│   │   ├── user.py
│   │   ├── product.py
│   │   ├── order.py
│   │   ├── negotiation.py
│   │   ├── delivery.py
│   │   ├── notification.py
│   │   ├── review.py
│   │   └── admin.py
│   ├── services/
│   │   ├── __init__.py
│   │   ├── auth_service.py
│   │   ├── product_service.py
│   │   ├── order_service.py
│   │   ├── negotiation_service.py
│   │   ├── delivery_service.py
│   │   ├── payment_service.py
│   │   ├── notification_service.py
│   │   ├── review_service.py
│   │   └── cloudinary_service.py
│   ├── repositories/
│   │   ├── __init__.py
│   │   ├── user_repo.py
│   │   ├── product_repo.py
│   │   ├── order_repo.py
│   │   └── ...
│   ├── sockets/
│   │   ├── __init__.py
│   │   ├── connection_manager.py
│   │   ├── chat_handler.py
│   │   ├── negotiation_handler.py
│   │   └── notification_handler.py
│   ├── middleware/
│   │   ├── __init__.py
│   │   ├── auth_middleware.py
│   │   └── rate_limiter.py
│   ├── utils/
│   │   ├── __init__.py
│   │   ├── validators.py
│   │   └── helpers.py
│   └── main.py
├── tests/
├── Dockerfile
├── pyproject.toml
└── .env.example
```

## Getting Started

### Prerequisites

- Python 3.12+
- PostgreSQL 17+
- Redis 7+ (optional, for caching/sessions)

### Installation

```bash
# Create virtual environment
python -m venv .venv
source .venv/bin/activate  # Linux/Mac
# .venv\Scripts\activate  # Windows

# Install dependencies
pip install poetry
poetry install
```

### Configuration

Copy `.env.example` to `.env` and update values:

```bash
cp .env.example .env
# Edit .env with your configuration
```

### Database Setup

```bash
# Run migrations (Alembic)
alembic upgrade head
```

### Running the Server

```bash
# Development
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Production
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### API Documentation

- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## API Endpoints

### Authentication
- `POST /api/v1/auth/register` - Register new user
- `POST /api/v1/auth/login` - Login
- `POST /api/v1/auth/refresh` - Refresh access token
- `POST /api/v1/auth/logout` - Logout
- `GET /api/v1/auth/me` - Get current user

### Products
- `GET /api/v1/products` - List products (with filters)
- `GET /api/v1/products/{id}` - Get product details
- `POST /api/v1/products` - Create product (farmer only)
- `PUT /api/v1/products/{id}` - Update product (owner only)
- `DELETE /api/v1/products/{id}` - Delete product (owner only)

### Orders
- `POST /api/v1/orders` - Create order
- `GET /api/v1/orders` - List orders
- `GET /api/v1/orders/{id}` - Get order details
- `PATCH /api/v1/orders/{id}/status` - Update order status

### Negotiations
- `GET /api/v1/conversations` - List conversations
- `POST /api/v1/conversations` - Start conversation
- `GET /api/v1/conversations/{id}/messages` - Get messages
- `POST /api/v1/conversations/{id}/messages` - Send message
- `POST /api/v1/offers` - Create price offer
- `PATCH /api/v1/offers/{id}` - Accept/reject/counter offer

### Deliveries (Gaadi Connect)
- `POST /api/v1/deliveries/request` - Request delivery
- `GET /api/v1/deliveries` - List deliveries
- `PATCH /api/v1/deliveries/{id}/status` - Update delivery status

### Admin
- `GET /api/v1/admin/dashboard` - Admin dashboard stats
- `GET /api/v1/admin/users` - List users
- `PATCH /api/v1/admin/users/{id}/verify` - Verify user
- `GET /api/v1/admin/orders` - Monitor orders
- `GET /api/v1/admin/analytics` - Platform analytics

## Testing

```bash
# Run tests
pytest

# Run with coverage
pytest --cov=app --cov-report=html
```

## Deployment

### Docker

```bash
docker-compose up -d
```

### Manual

1. Set production environment variables
2. Run database migrations
3. Start with gunicorn/uvicorn workers
4. Configure reverse proxy (nginx)
5. Set up SSL certificates