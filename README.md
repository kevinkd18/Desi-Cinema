# Maze Cinema 🎬

A full-stack video streaming platform built with React, Node.js, Flask, and MongoDB, designed for high-performance video delivery and seamless user experience.

## System Architecture 🏗️

### High-Level Architecture
```mermaid
graph TB
    subgraph Client["Client Layer (React)"]
        A1[React UI Components]
        A2[State Management]
        A3[Video Player]
        A4[Route Management]
    end

    subgraph API["API Layer"]
        B1[Node.js REST API]
        B2[Flask Upload Service]
        B3[Authentication]
        B4[Rate Limiting]
    end

    subgraph Data["Data Layer"]
        C1[(MongoDB)]
        C2[File System]
        C3[Cache]
    end

    subgraph Services["External Services"]
        D1[Video Processing]
        D2[CDN]
        D3[Authentication]
    end

    Client -->|HTTP/HTTPS| API
    API -->|CRUD Operations| Data
    API -->|Integration| Services
```

### Component Flow
```mermaid
sequenceDiagram
    participant U as User
    participant R as React Frontend
    participant N as Node.js Server
    participant F as Flask Server
    participant M as MongoDB
    participant S as Storage

    U->>R: Upload Video
    R->>F: Send Video File
    F->>S: Store Video
    F->>N: Send Metadata
    N->>M: Save Video Info
    U->>R: Request Video
    R->>N: Get Video Data
    N->>M: Fetch Metadata
    N->>S: Stream Video
    S->>R: Video Stream
    R->>U: Display Video
```

## Features 🌟

- 🎥 Video streaming with adaptive bitrate
- 📤 Secure file uploads
- 🔐 User authentication and authorization
- 💾 Efficient video storage and caching
- 🎮 Interactive video player controls
- 📱 Responsive design for all devices
- 🔍 Advanced search functionality
- 📊 Analytics and monitoring

## Technology Stack 🛠️

### Frontend
- **React.js** (v18.2.0)
  - `react-router-dom` (v7.8.2) for routing
  - `axios` (v1.4.0) for HTTP requests
  - Modern JavaScript (ES6+)
  - CSS3 with Flexbox/Grid
  - Responsive Design principles

### Backend
- **Node.js Server**
  - Express.js (v4.18.2)
  - CORS support (v2.8.5)
  - Node Cache (v5.1.2)
  - Environment configuration with dotenv (v16.1.4)

- **Flask Server** (Python)
  - Flask CORS
  - Python (v3.x)
  - File handling middleware
  - Streaming capabilities

### Database & Storage
- **MongoDB** (v6.1.0)
  - MongoDB Node.js Driver
  - Aggregation pipeline
  - Indexing for performance
  - Connection pooling

### Development & Build Tools
- **Development**
  - Nodemon (v3.1.10) for hot-reloading
  - Concurrently (v7.6.0) for running multiple services
  - ESLint for code quality
  - Prettier for code formatting

- **Build & Deployment**
  - React Scripts (v5.0.1)
  - Webpack bundling
  - Babel transpilation
  - Docker support

## Prerequisites 📋

### Required Software
- Node.js (>= 16.0.0)
- Python (>= 3.8)
- MongoDB (>= 6.0)
- Git (>= 2.30)

### System Requirements
- RAM: Minimum 4GB (8GB recommended)
- Storage: 1GB free space
- CPU: Dual-core processor (quad-core recommended)
- OS: 
  - Windows 10/11
  - macOS 10.15 or later
  - Ubuntu 20.04 or later
  - Other Linux distributions with similar capabilities

### Development Environment
- VS Code (recommended extensions):
  - ESLint
  - Prettier
  - Python
  - MongoDB for VS Code
  - Docker
  - Git Lens
- Modern web browser with developer tools
- Terminal with bash/zsh support

## Required Libraries 📚

### Node.js Dependencies
```json
{
  "axios": "^1.4.0",
  "cors": "^2.8.5",
  "dotenv": "^16.1.4",
  "express": "^4.18.2",
  "mongodb": "^6.1.0",
  "node-cache": "^5.1.2",
  "react": "^18.2.0",
  "react-dom": "^18.2.0",
  "react-router-dom": "^7.8.2"
}
```

### Python Dependencies
```
flask
python-dotenv
```

## Installation and Setup 🚀

### 1. Clone and Prepare Repository
```bash
# Clone the repository
git clone https://github.com/your-username/maze-cinema.git
cd maze-cinema

# Create necessary directories
mkdir -p temp_uploads
mkdir -p logs
```

### 2. Install Dependencies

#### Node.js Dependencies
```bash
# Install npm dependencies
npm install

# Optional: Install global tools
npm install -g nodemon concurrently
```

#### Python Dependencies
```bash
# Create and activate virtual environment (recommended)
python -m venv venv
source venv/bin/activate  # On Windows: .\venv\Scripts\activate

# Install requirements
pip install -r src/requirements.txt
```

### 3. Environment Configuration

Create a `.env` file in the root directory:

```env
# MongoDB Configuration
MONGODB_URI=mongodb://localhost:27017/maze-cinema
MONGODB_DB_NAME=maze-cinema

# Node.js Server
NODE_ENV=development
PORT=3001
CORS_ORIGIN=http://localhost:3000

# Flask Upload Server
FLASK_APP=src/upload.py
FLASK_ENV=development
FLASK_DEBUG=1
UPLOAD_FOLDER=./temp_uploads
MAX_CONTENT_LENGTH=1073741824  # 1GB

# Authentication (if using)
JWT_SECRET=your-secret-key
TOKEN_EXPIRY=24h

# Optional: External Services
CDN_URL=your-cdn-url
VIDEO_PROCESSING_API=your-api-url
```

### 4. Database Setup

```bash
# Start MongoDB (if installed locally)
mongod --dbpath /path/to/data/db

# Create indexes (using MongoDB shell)
mongosh
use maze-cinema
db.videos.createIndex({ title: "text", description: "text" })
db.videos.createIndex({ uploadDate: -1 })
```

## Development Guide 🏃‍♂️

### Local Development

1. **Start All Services Concurrently**
```bash
npm run dev-all
```

2. **Start Services Individually**

Start Upload Server:
```bash
npm run dev:upload
# Server will start on http://localhost:5000
```

Start Node.js Server:
```bash
npm run dev:server
# Server will start on http://localhost:3001
```

Start React Development Server:
```bash
npm run dev:web
# Development server will start on http://localhost:3000
```

### Production Deployment

1. **Build the Application**
```bash
# Build React application
npm run build

# Optional: Build Docker image
docker build -t maze-cinema .
```

2. **Production Environment Setup**
```bash
# Set production environment variables
export NODE_ENV=production
export MONGODB_URI=your-production-mongodb-uri

# Start the application
npm start
```

3. **Docker Deployment**
```bash
# Run with Docker
docker run -p 3000:3000 -p 3001:3001 -p 5000:5000 maze-cinema

# Or with Docker Compose
docker-compose up -d
```

### Monitoring and Maintenance

1. **Check Service Status**
```bash
# Check running processes
npm run ps

# View logs
npm run logs
```

2. **Clean Up**
```bash
# Clean temporary files and ports
npm run clean

# Kill specific ports if needed
npm run kill-ports
```

### Testing

```bash
# Run all tests
npm test

# Run specific test suite
npm test -- --grep "Video Upload"

# Run with coverage
npm test -- --coverage
```

## Project Structure 📁

```plaintext
maze-cinema/
├── .github/                    # GitHub Actions and workflows
├── .vscode/                    # VS Code configuration
├── docs/                       # Documentation files
├── public/                    # Static files
│   ├── index.html
│   ├── favicon.ico
│   └── assets/
├── src/
│   ├── client/                # React frontend
│   │   ├── components/        # Reusable React components
│   │   ├── pages/            # Page components
│   │   ├── hooks/            # Custom React hooks
│   │   ├── utils/            # Utility functions
│   │   ├── styles/           # CSS/SCSS files
│   │   ├── App.js            # Main React component
│   │   └── index.js          # React entry point
│   │
│   ├── server/               # Node.js backend
│   │   ├── controllers/      # Route controllers
│   │   ├── models/          # Database models
│   │   ├── routes/          # API routes
│   │   ├── middleware/      # Custom middleware
│   │   ├── utils/           # Utility functions
│   │   └── server.js        # Express server setup
│   │
│   ├── upload/              # Flask upload service
│   │   ├── __init__.py     # Flask app initialization
│   │   ├── routes.py       # Upload routes
│   │   ├── utils.py        # Utility functions
│   │   └── upload.py       # Main upload handler
│   │
│   └── config.js           # Configuration settings
│
├── tests/                   # Test files
│   ├── client/             # Frontend tests
│   ├── server/             # Backend tests
│   └── upload/             # Upload service tests
│
├── scripts/                # Build and deployment scripts
├── temp_uploads/           # Temporary storage for uploads
├── logs/                   # Application logs
├── .env                    # Environment variables
├── .gitignore             # Git ignore rules
├── docker-compose.yml      # Docker composition
├── Dockerfile             # Docker configuration
├── package.json           # Node.js dependencies
├── requirements.txt       # Python dependencies
└── README.md             # Project documentation
```

### Key Directories and Files

- **client/**: React frontend application
  - Components follow atomic design principles
  - State management using React hooks and Context
  - Responsive styling with CSS modules

- **server/**: Node.js/Express backend
  - RESTful API architecture
  - MVC pattern implementation
  - Authentication middleware
  - Database interactions

- **upload/**: Flask upload service
  - File handling and validation
  - Chunk upload support
  - Progress tracking
  - Error handling

- **tests/**: Comprehensive test suites
  - Unit tests
  - Integration tests
  - End-to-end tests

- **scripts/**: Automation scripts
  - Build scripts
  - Deployment automation
  - Database migrations
  - Maintenance tasks

## Available Scripts 📜

- `npm run dev-all`: Start all services concurrently
- `npm run dev:upload`: Start Flask upload server
- `npm run dev:server`: Start Node.js server with nodemon
- `npm run dev:web`: Start React development server
- `npm run build`: Build React application for production
- `npm run clean`: Clean installation and kill ports
- `npm run kill-ports`: Kill all running service ports

## Port Configuration 🔌

- React Frontend: http://localhost:3000
- Node.js Server: http://localhost:3001
- Flask Upload Server: http://localhost:5000

## Troubleshooting 🔧

### Common Issues and Solutions

1. **MongoDB Connection Issues**
```bash
# Check MongoDB service
sudo systemctl status mongodb

# Verify connection string
mongo "your-connection-string" --eval "db.serverStatus()"
```

2. **Port Conflicts**
```bash
# Check ports in use
sudo lsof -i :3000
sudo lsof -i :3001
sudo lsof -i :5000

# Kill processes
npm run kill-ports
```

3. **Upload Issues**
- Check temp_uploads directory permissions
- Verify UPLOAD_FOLDER path in .env
- Check MAX_CONTENT_LENGTH setting

4. **Build Failures**
- Clear npm cache: `npm cache clean --force`
- Delete node_modules: `rm -rf node_modules package-lock.json`
- Reinstall: `npm install`

### Performance Optimization

1. **Frontend**
- Enable React.lazy() for code splitting
- Implement service workers for caching
- Use WebP image format
- Optimize bundle size

2. **Backend**
- Enable GZIP compression
- Implement proper caching headers
- Use connection pooling for MongoDB
- Implement rate limiting

3. **Database**
- Create proper indexes
- Implement query optimization
- Regular maintenance and cleanup

## Contributing 🤝

### Development Workflow

1. Fork the repository
2. Create feature branch:
```bash
git checkout -b feature/your-feature-name
```

3. Development Guidelines:
- Follow existing code style
- Write tests for new features
- Update documentation
- Keep commits atomic

4. Before Submitting:
```bash
# Run tests
npm test

# Check code style
npm run lint

# Build project
npm run build
```

5. Submit Changes:
```bash
git add .
git commit -m "feat: describe your feature"
git push origin feature/your-feature-name
```

6. Create Pull Request:
- Use the PR template
- Reference related issues
- Provide clear description
- Add screenshots if applicable

### Code Style Guide

- Use ESLint configuration
- Follow Airbnb Style Guide
- Use TypeScript for type safety
- Write meaningful commit messages (Conventional Commits)

## API Documentation 📚

### REST API Endpoints

#### Authentication
```
POST   /api/auth/register     # Register new user
POST   /api/auth/login        # Login user
POST   /api/auth/logout       # Logout user
GET    /api/auth/profile      # Get user profile
```

#### Videos
```
GET    /api/videos           # List all videos
POST   /api/videos           # Upload new video
GET    /api/videos/:id       # Get video details
PUT    /api/videos/:id       # Update video
DELETE /api/videos/:id       # Delete video
```

#### Upload Service
```
POST   /upload/init          # Initialize upload
POST   /upload/chunk        # Upload video chunk
POST   /upload/complete     # Complete upload
GET    /upload/status/:id   # Get upload status
```

### WebSocket Events

```javascript
// Real-time events
socket.on('upload-progress', (data) => {
  console.log(`Upload progress: ${data.progress}%`);
});

socket.on('video-processed', (data) => {
  console.log('Video processing complete:', data.videoId);
});
```

## Security �

### Implementation
- JWT based authentication
- CORS protection
- Rate limiting
- Input validation
- XSS protection
- CSRF protection
- Secure file upload validation

### Best Practices
- Regular dependency updates
- Security headers implementation
- Environment variable protection
- Error handling sanitization
- Regular security audits

## License �📄

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support 💬

- Documentation: [docs/](docs/)
- Issues: [GitHub Issues](https://github.com/your-username/maze-cinema/issues)
- Discussions: [GitHub Discussions](https://github.com/your-username/maze-cinema/discussions)
- Email: support@maze-cinema.com

## Author ✨

Maze Cinema Team

## Version History 📝

- v1.0.0 - Initial Release
  - Basic video upload and streaming
  - User authentication
  - React frontend

- v1.1.0 - Performance Update
  - Improved video processing
  - Added caching layer
  - Enhanced error handling

- v1.2.0 - Feature Update
  - Added WebSocket support
  - Enhanced security
  - Improved documentation

## Acknowledgments 🙏

- React.js Team
- Node.js Community
- Flask Community
- MongoDB Team
- All contributors
