# KisanConnect Frontend

React + TypeScript + Vite frontend for KisanConnect - Agricultural Marketplace Platform.

## Tech Stack

- **Framework**: React 18+ with Vite
- **Language**: TypeScript
- **Styling**: Tailwind CSS 3.4+
- **Routing**: React Router DOM 6
- **State Management**: Zustand + React Query (TanStack Query)
- **Forms**: React Hook Form + Zod validation
- **Real-time**: Socket.IO Client
- **Icons**: Lucide React
- **Notifications**: React Hot Toast
- **HTTP Client**: Axios

## Project Structure

```
frontend/
├── public/
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── ui/              # Reusable UI components
│   │   ├── icon.tsx         # Icon system
│   │   ├── site-header.tsx  # Main navigation
│   │   ├── site-footer.tsx  # Footer
│   │   └── ...
│   ├── pages/
│   │   ├── auth/            # Login, Register
│   │   ├── marketplace/     # Product listings, details, cart, checkout
│   │   ├── farmer/          # Farmer dashboard pages
│   │   ├── consumer/        # Consumer dashboard pages
│   │   ├── transport/       # Transport provider dashboard
│   │   ├── admin/           # Admin dashboard pages
│   │   └── chat/            # Real-time chat
│   ├── layouts/
│   │   ├── Layout.tsx       # Main authenticated layout
│   │   └── PublicLayout.tsx # Public page layout
│   ├── contexts/
│   │   ├── AuthContext.tsx  # Authentication state
│   │   └── SocketContext.tsx # Real-time communication
│   ├── services/
│   │   ├── api.ts           # Axios API client
│   │   └── socket.ts        # Socket.IO client
│   ├── hooks/
│   │   ├── useAuth.ts       # Auth hook
│   │   └── useSocket.ts     # Socket hook
│   ├── types/
│   │   ├── auth.ts          # Auth types
│   │   ├── socket.ts        # Socket types
│   │   └── product.ts       # Product types
│   ├── utils/
│   │   ├── cn.ts            # Classname utility
│   │   └── helpers.ts       # Helper functions
│   ├── assets/
│   │   └── styles/          # Global styles
│   ├── App.tsx              # Main app with routes
│   ├── main.tsx             # Entry point
│   └── index.css            # Global styles with Tailwind
├── index.html
├── package.json
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts
├── tailwind.config.js
├── postcss.config.js
├── Dockerfile
└── .env.example
```

## Getting Started

### Prerequisites

- Node.js 20+
- npm 10+

### Installation

```bash
cd frontend
npm install
```

### Configuration

Copy `.env.example` to `.env` and update values:

```bash
cp .env.example .env
```

Required environment variables:
- `VITE_API_URL` - Backend API URL (default: http://localhost:8000/api/v1)
- `VITE_SOCKET_URL` - Socket.IO server URL (default: http://localhost:8000)
- `VITE_APP_URL` - Frontend URL (default: http://localhost:3000)

### Development

```bash
npm run dev
```

The app will be available at http://localhost:3000

### Building for Production

```bash
npm run build
npm run preview  # Preview production build
```

### Type Checking

```bash
npm run typecheck
```

### Linting

```bash
npm run lint
```

## Features

### Public Pages
- **Home** - Landing page with hero, marketplace preview, benefits
- **Marketplace** - Product listings with search and filters
- **Product Detail** - Detailed product view with negotiation
- **Login/Register** - Authentication pages

### Farmer Dashboard
- **Dashboard** - Overview of products, orders, earnings
- **Products** - Manage product listings (CRUD)
- **Orders** - View and manage orders
- **Negotiations** - Active price negotiations
- **Earnings** - Sales analytics
- **Profile** - Profile management

### Consumer Dashboard
- **Dashboard** - Order history, saved items
- **Orders** - Order tracking
- **Profile** - Addresses, preferences

### Transport Provider Dashboard (GaadiConnect)
- **Dashboard** - Delivery requests, earnings
- **Vehicles** - Vehicle management
- **Deliveries** - Active and completed deliveries
- **Earnings** - Delivery earnings

### Admin Dashboard
- **Dashboard** - Platform analytics
- **Users** - User management and verification
- **Products** - Product moderation
- **Orders** - Order monitoring
- **Analytics** - Business metrics

### Real-time Features
- **Chat** - WhatsApp-style messaging
- **Price Negotiation** - Structured offer/counteroffer system
- **Notifications** - Real-time alerts
- **Delivery Tracking** - Live delivery updates

## Architecture

### State Management
- **Zustand** for global client state (UI state, form data)
- **React Query** for server state (caching, synchronization)
- **React Context** for auth and socket providers

### API Layer
- **Axios** instance with interceptors for auth
- **Automatic token refresh** on 401 responses
- **Type-safe** API calls with TypeScript

### Real-time Communication
- **Socket.IO Client** for WebSocket connections
- **Auto-reconnection** with exponential backoff
- **Event-based** handlers for messages, offers, deliveries

### Styling
- **Tailwind CSS** with custom design system
- **CSS Variables** for theming
- **Component-based** styling with CVA variants
- **Mobile-first** responsive design

## Deployment

### Docker

```bash
docker build -t kisanconnect-frontend .
docker run -p 3000:3000 kisanconnect-frontend
```

### Vercel/Netlify

1. Connect repository
2. Set build command: `npm run build`
3. Set output directory: `dist`
4. Add environment variables

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_API_URL` | Backend API base URL | `http://localhost:8000/api/v1` |
| `VITE_SOCKET_URL` | Socket.IO server URL | `http://localhost:8000` |
| `VITE_APP_URL` | Frontend application URL | `http://localhost:3000` |

## Contributing

1. Follow the existing code style
2. Run `npm run lint` before committing
3. Run `npm run typecheck` to verify types
4. Write tests for new features
5. Update documentation as needed

## License

MIT License - see LICENSE file for details