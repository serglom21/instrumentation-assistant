#!/bin/bash

# Sentry Custom Instrumentation Tool - Start Script

echo "🚀 Starting Sentry Custom Instrumentation Tool"
echo "=============================================="

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node --version | cut -d'v' -f2)
REQUIRED_VERSION="18.0.0"

if [ "$(printf '%s\n' "$REQUIRED_VERSION" "$NODE_VERSION" | sort -V | head -n1)" != "$REQUIRED_VERSION" ]; then
    echo "⚠️  Warning: Node.js version $NODE_VERSION detected. Recommended: 18.0.0 or higher"
fi

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp env.example .env
    echo "✅ Created .env file. You can edit it to customize your configuration."
fi

# Install dependencies if needed
if [ ! -d "node_modules" ] || [ ! -d "frontend/node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm run install-all
fi

echo ""
echo "🎯 Sentry Custom Instrumentation Tool Features:"
echo "   • AI-powered code analysis (in-house, no external APIs)"
echo "   • Multi-language support (JS, TS, Python, Java, Swift, Go)"
echo "   • Custom span and attribute generation"
echo "   • Interactive examples and best practices"
echo ""
echo "🌐 Starting servers..."
echo "   • Backend API: http://localhost:5000"
echo "   • Frontend App: http://localhost:3000"
echo ""
echo "Press Ctrl+C to stop both servers"
echo ""

# Start both development servers
npm run dev